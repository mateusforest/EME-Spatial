"""HTTPS terminates at the reverse proxy. Run one service per dedicated GPU."""

import json
import logging
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from controle import Controle


PAGINA = Path(__file__).with_name("index.html").read_bytes()


def criar_handler(controle, origem, player):
    class Visita(BaseHTTPRequestHandler):
        def enviar(self, status, tipo, corpo):
            self.send_response(status)
            self.send_header("Content-Type", tipo)
            self.send_header("Content-Length", str(len(corpo)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("X-Frame-Options", "DENY")
            self.send_header("Referrer-Policy", "no-referrer")
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(corpo)

        def visita(self, estado):
            dados = {"state": estado}
            if estado == "ready":
                dados["url"] = player
            self.enviar(503 if estado == "unavailable" else 200, "application/json", json.dumps(dados).encode())

        def do_GET(self):
            rota = urlsplit(self.path).path
            if rota == "/":
                self.enviar(200, "text/html; charset=utf-8", PAGINA)
            elif rota == "/api/visita":
                self.visita(controle.estado())
            else:
                self.send_error(404)

        do_HEAD = do_GET

        def do_POST(self):
            if self.path != "/api/visita":
                self.send_error(404)
            elif self.headers.get("Origin") != origem:
                self.send_error(403)
            elif self.headers.get("Transfer-Encoding") or self.headers.get("Content-Length", "0") != "0":
                self.send_error(400)
            else:
                self.visita(controle.entrar())

    return Visita


def https(nome):
    valor = os.environ[nome]
    url = urlsplit(valor)
    if url.scheme != "https" or not url.hostname or url.username or url.password or url.fragment:
        raise ValueError(f"{nome} precisa ser um endereço HTTPS válido")
    return valor


def main():
    from infra import Infra

    origem = https("ATLANTICO_ORIGEM").rstrip("/")
    if urlsplit(origem).path or urlsplit(origem).query:
        raise ValueError("ATLANTICO_ORIGEM deve conter apenas a origem HTTPS do controlador")
    player = https("ATLANTICO_PLAYER_URL")
    if urlsplit(player).netloc == urlsplit(origem).netloc:
        raise ValueError("O player e o controlador precisam de endereços distintos")
    controle = Controle(Infra(), os.environ["ATLANTICO_ESTADO_DB"])
    porta = int(os.environ.get("ATLANTICO_PORTA", "8620"))
    servidor = ThreadingHTTPServer(("127.0.0.1", porta), criar_handler(controle, origem, player))
    parar = threading.Event()

    def vigiar():
        while not parar.is_set():
            try:
                controle.atualizar()
            except Exception:
                logging.exception("Falha ao reconciliar a visita")
            parar.wait(5)

    tarefa = threading.Thread(target=vigiar, name="visitas")
    tarefa.start()
    try:
        servidor.serve_forever()
    finally:
        parar.set()
        servidor.server_close()
        tarefa.join()
        controle.close()


if __name__ == "__main__":
    main()
