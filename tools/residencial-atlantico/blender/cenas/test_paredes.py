"""Testes de paredes.py: vergas nos vãos internos e vãos ao longo das linhas de fachada.
Uso: python -m unittest tools/residencial-atlantico/blender/cenas/test_paredes.py"""
import os, sys, unittest
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from paredes import vergas_mascara, vaos_ao_longo, poligonos, poligonos_com_furos


def dois_quartos():
    """200 x 120 px: caixa com paredes de 8 px, uma parede interna em x = 100 com vão de 40 px (y 40..80)."""
    m = np.zeros((120, 200), bool)
    m[:8, :] = m[-8:, :] = True
    m[:, :8] = m[:, -8:] = True
    m[:, 96:104] = True
    m[40:80, 96:104] = False
    return m


class TestVergas(unittest.TestCase):
    def test_um_vao_interno_vira_uma_verga_no_lugar(self):
        v = vergas_mascara(dois_quartos(), k=55, fina=18)
        polys = poligonos(v, area_min=40)
        self.assertEqual(len(polys), 1)
        xs = [p[0] for p in polys[0]]; ys = [p[1] for p in polys[0]]
        self.assertAlmostEqual((min(xs) + max(xs)) / 2, 100, delta=3)
        self.assertAlmostEqual((min(ys) + max(ys)) / 2, 60, delta=3)

    def test_quarto_inteiro_nao_vira_verga(self):
        v = vergas_mascara(dois_quartos(), k=55, fina=18)
        self.assertLess(v.sum(), 40 * 8 * 1.5)


class TestFuros(unittest.TestCase):
    def test_anel_de_paredes_tem_os_quartos_como_furos(self):
        aneis = poligonos_com_furos(dois_quartos())
        self.assertEqual(len(aneis), 1)
        self.assertEqual(len(aneis[0]), 2)   # contorno + um furo (os dois quartos se ligam pelo vão)


class TestVaos(unittest.TestCase):
    def test_vao_na_parede_de_fora(self):
        m = np.zeros((120, 200), bool)
        m[10:18, :] = True
        m[10:18, 70:130] = False  # vão de 60 px
        vaos = vaos_ao_longo(m, [(0, 14), (199, 14)], tol=6, minimo=10)
        self.assertEqual(len(vaos), 1)
        (x0, y0), (x1, y1) = vaos[0]
        self.assertAlmostEqual(x0, 70, delta=3)
        self.assertAlmostEqual(x1, 129, delta=3)

    def test_parede_cheia_nao_tem_vao(self):
        m = np.zeros((120, 200), bool)
        m[10:18, :] = True
        self.assertEqual(vaos_ao_longo(m, [(0, 14), (199, 14)], tol=6, minimo=10), [])


if __name__ == '__main__':
    unittest.main()
