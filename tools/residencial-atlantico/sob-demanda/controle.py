"""Manage the single Atlântico GPU from an independent, always-on process."""

import logging
import sqlite3
import threading
import time


class Controle:
    def __init__(self, nuvem, arquivo, clock=time.time):
        self.nuvem = nuvem
        self.clock = clock
        self.lock = threading.Lock()
        self.db = sqlite3.connect(arquivo, check_same_thread=False)
        self.db.row_factory = sqlite3.Row
        self.db.execute("""
            CREATE TABLE IF NOT EXISTS ciclo (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                fase TEXT NOT NULL DEFAULT 'livre',
                inicio REAL, acao REAL, vazio REAL, entrada REAL, fila REAL
            )
        """)
        self.db.execute("INSERT OR IGNORE INTO ciclo (id) VALUES (1)")
        self.db.commit()
        self.status = "unavailable"
        self.ultima_consulta = float("-inf")

    def close(self):
        with self.lock:
            self.db.close()

    def salvar(self, **valores):
        # All column names come from this state machine.
        campos = ", ".join(f"{nome} = ?" for nome in valores)
        with self.db:
            self.db.execute(f"UPDATE ciclo SET {campos} WHERE id = 1", tuple(valores.values()))

    def estado(self):
        with self.lock:
            return self.status

    def entrar(self):
        with self.lock:
            agora = self.clock()
            if (agora - self.ultima_consulta >= 5 or self.status == "stopped"):
                self._atualizar(agora, entrando=True)
            elif self.status == "ready":
                self.salvar(entrada=agora)
            elif self.status == "stopping":
                self.salvar(fila=agora)
            return self.status

    def atualizar(self):
        with self.lock:
            self._atualizar(self.clock(), entrando=False)

    def _atualizar(self, agora, entrando):
        self.ultima_consulta = agora
        ciclo = self.db.execute("SELECT * FROM ciclo WHERE id = 1").fetchone()
        try:
            vm = self.nuvem.state()
        except Exception:
            logging.exception("Falha ao consultar o estado da GPU")
            self.status = "unavailable"
            return

        if vm == "STOPPED":
            # OCI can still report STOPPED immediately after accepting START.
            if ciclo["fase"] == "iniciando" and agora - ciclo["inicio"] < 600:
                self.status = "starting"
                if agora - ciclo["acao"] >= 60:
                    self._acao("start", agora)
                return
            na_fila = ciclo["fila"] is not None and agora - ciclo["fila"] <= 180
            if entrando or na_fila:
                self.salvar(fase="iniciando", inicio=agora, acao=agora, entrada=agora, vazio=None, fila=None)
                self.status = "starting"
                self._acao("start", agora)
            else:
                if ciclo["fase"] != "livre" or ciclo["fila"] is not None:
                    self.salvar(fase="livre", inicio=None, acao=None, entrada=None, vazio=None, fila=None)
                self.status = "stopped"
            return

        if vm == "STOPPING" or (ciclo["fase"] == "parando" and vm == "RUNNING"):
            self.status = "stopping"
            if entrando:
                self.salvar(fila=agora)
            if vm == "RUNNING" and agora - ciclo["acao"] >= 60:
                self._acao("stop", agora)
            return

        if vm != "RUNNING":
            self.status = "starting" if vm in {"STARTING", "PROVISIONING"} else "unavailable"
            return

        try:
            sessao = self.nuvem.snapshot()
        except Exception:
            logging.exception("Falha ao consultar o player")
            sessao = None

        if sessao is None:
            if ciclo["fase"] == "iniciando":
                if agora - ciclo["inicio"] >= 600:
                    self._parar(agora)
                else:
                    self.status = "starting"
            else:
                # Missing telemetry cannot prove the last visitor has left.
                if ciclo["vazio"] is not None:
                    self.salvar(vazio=None)
                self.status = "unavailable"
            return

        pronta, espectadores = sessao
        self.status = "busy" if espectadores else ("ready" if pronta else "unavailable")
        if ciclo["fase"] == "livre":
            return  # Never stop a session started manually outside this service.
        if ciclo["fase"] == "iniciando" and not pronta and not espectadores:
            if agora - ciclo["inicio"] >= 600:
                self._parar(agora)
            else:
                self.status = "starting"
            return
        if ciclo["fase"] == "iniciando":
            self.salvar(fase="ativa")
        if espectadores:
            if ciclo["vazio"] is not None:
                self.salvar(vazio=None)
            return

        if entrando:
            self.salvar(entrada=agora)
        if ciclo["vazio"] is None:
            self.salvar(vazio=agora)
            return
        fim_espera = ciclo["vazio"] + 180
        if ciclo["entrada"] is not None:
            fim_espera = max(fim_espera, ciclo["entrada"] + 30)
        if not entrando and agora >= fim_espera:
            self._parar(agora)

    def _parar(self, agora):
        self.status = "stopping"
        self.salvar(fase="parando", acao=agora)
        self._acao("stop", agora)

    def _acao(self, nome, agora):
        # Persist the intent before sending it. An API timeout can mean the
        # action was accepted; later polls reconcile it against the actual VM.
        self.salvar(acao=agora)
        try:
            getattr(self.nuvem, nome)()
        except Exception:
            logging.exception("Falha na ação %s da GPU", nome)
            self.status = "unavailable"
