import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier

from controle import Controle


class Relogio:
    def __init__(self):
        self.agora = 1_800_000_000.0

    def __call__(self):
        return self.agora

    def avancar(self, segundos):
        self.agora += segundos


class NuvemSimulada:
    def __init__(self):
        self.fase = "STOPPED"
        self.publico = None
        self.video = True
        self.partidas = 0
        self.paradas = 0

    def state(self):
        return self.fase

    def snapshot(self):
        return (self.video, self.publico) if self.publico is not None else None

    def start(self):
        # A consulta da Oracle pode ainda mostrar STOPPED depois de aceitar START.
        self.partidas += 1

    def stop(self):
        self.paradas += 1
        self.fase = "STOPPING"


class TestControle(unittest.TestCase):
    def setUp(self):
        pasta = TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        self.arquivo = Path(pasta.name) / "estado.sqlite"
        self.relogio = Relogio()
        self.nuvem = NuvemSimulada()
        self.abrir_controle()

    def abrir_controle(self):
        self.controle = Controle(self.nuvem, self.arquivo, clock=self.relogio)

    def tearDown(self):
        self.controle.close()

    def ronda(self, segundos=0):
        self.relogio.avancar(segundos)
        self.controle.atualizar()

    def conectar(self):
        self.controle.entrar()
        self.nuvem.fase = "RUNNING"
        self.nuvem.publico = 1
        self.ronda(10)

    def test_consultar_o_link_nao_liga_a_maquina(self):
        self.assertIsInstance(self.controle.estado(), str)
        self.ronda(700)
        self.assertEqual(self.nuvem.partidas, 0)
        self.assertEqual(self.nuvem.paradas, 0)

    def test_entradas_simultaneas_e_repetidas_pedem_uma_so_partida(self):
        total = 8
        chegada = Barrier(total)

        def entrar():
            chegada.wait(timeout=5)
            return self.controle.entrar()

        with ThreadPoolExecutor(max_workers=total) as clientes:
            respostas = [clientes.submit(entrar) for _ in range(total)]
            for resposta in respostas:
                self.assertIsInstance(resposta.result(), str)
        self.controle.entrar()
        self.assertEqual(self.nuvem.partidas, 1)

    def test_consultas_nao_adiam_a_parada_apos_a_ultima_saida(self):
        self.conectar()
        self.nuvem.publico = 0
        self.ronda()
        self.ronda(179)
        self.assertEqual(self.nuvem.paradas, 0)
        self.controle.estado()
        self.ronda(2)
        self.ronda(60)
        self.assertEqual(self.nuvem.paradas, 1)

    def test_reconexao_dentro_da_tolerancia_reinicia_a_espera(self):
        self.conectar()
        self.nuvem.publico = 0
        self.ronda()
        self.ronda(175)
        self.nuvem.publico = 1
        self.ronda()
        self.ronda(180)
        self.nuvem.publico = 0
        self.ronda()
        self.ronda(179)
        self.assertEqual(self.nuvem.paradas, 0)
        self.ronda(2)
        self.assertEqual(self.nuvem.paradas, 1)

    def test_entrada_recente_da_tempo_para_conectar_ao_player(self):
        self.conectar()
        self.nuvem.publico = 0
        self.ronda()
        self.ronda(175)
        self.controle.entrar()
        self.ronda(10)
        self.assertEqual(self.nuvem.paradas, 0)
        self.nuvem.publico = 1
        self.ronda(5)
        self.ronda(200)
        self.assertEqual(self.nuvem.paradas, 0)

    def test_boot_sem_player_tem_prazo_mesmo_com_consultas_de_status(self):
        self.controle.entrar()
        self.nuvem.fase = "RUNNING"
        self.ronda(599)
        self.controle.estado()
        self.assertEqual(self.nuvem.paradas, 0)
        self.ronda(2)
        self.assertEqual(self.nuvem.paradas, 1)

    def test_controle_reaberto_recupera_a_maquina_sob_sua_gestao(self):
        self.conectar()
        self.nuvem.publico = 0
        self.ronda()
        self.ronda(90)
        self.controle.close()
        self.abrir_controle()
        self.ronda(91)
        self.assertEqual(self.nuvem.partidas, 1)
        self.assertEqual(self.nuvem.paradas, 1)

    def test_maquina_ligada_por_fora_nao_e_parada_pela_visita(self):
        self.nuvem.fase = "RUNNING"
        self.nuvem.publico = 0
        self.controle.entrar()
        self.ronda()
        self.ronda(700)
        self.assertEqual(self.nuvem.partidas, 0)
        self.assertEqual(self.nuvem.paradas, 0)

    def test_perder_um_sinal_do_player_nao_despacha_parada_de_sessao_ativa(self):
        self.conectar()
        self.ronda(190)
        self.nuvem.publico = None
        self.ronda(15)
        self.nuvem.publico = 1
        self.ronda(10)
        self.assertEqual(self.nuvem.paradas, 0)

    def test_sala_vazia_para_mesmo_quando_o_produtor_de_video_cai(self):
        self.conectar()
        self.nuvem.video = False
        self.ronda(181)
        self.assertEqual(self.nuvem.paradas, 0)
        self.nuvem.publico = 0
        self.ronda()
        self.ronda(181)
        self.assertEqual(self.nuvem.paradas, 1)

    def test_novo_visitante_durante_a_parada_inicia_outra_sessao(self):
        self.conectar()
        self.nuvem.publico = 0
        self.ronda()
        self.ronda(181)
        self.assertEqual(self.controle.entrar(), "stopping")
        self.nuvem.fase = "STOPPED"
        self.ronda(20)
        self.assertEqual(self.nuvem.partidas, 2)


if __name__ == "__main__":
    unittest.main()
