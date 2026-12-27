# Como os seis filmes da visita com a Sofia foram montados

Os filmes prontos estão em pedaços em `tools/atlantico-final/N.mp4.K`; o `montar.mjs` os junta no build.
Esta pasta guarda o que os gerou, para refazer um trecho sem recomeçar.

Precisa de: os 15 brutos (nomes em `arquivos.json`; pasta em `SOFIA_BRUTOS`, por padrão `~/Downloads`),
ffmpeg completo (libx264), Python com OpenCV, numpy, scipy e soundfile. `PASTA` é uma pasta de trabalho
com `arquivos.json`, `corte/`, `vfx/`, `voz/` (copie esta) e `a48/X.wav` (áudio de cada bruto em 48 kHz estéreo).

Ordem:

1. `voz/consertar.py PASTA`, `voz/emendar.py PASTA`, `voz/reforcar.py PASTA`: falas com as palavras consertadas.
2. `vfx/garagem.py PASTA` e `vfx/espelhar.py PASTA`: quadros com "SONEGO" na camisa e abertura espelhada do final 01.
3. `corte/montar_filmes.py PASTA FFMPEG [filmes]`: os filmes em `corte/final/` e os tempos em `corte/edl.json`. O corte está na tabela `FILMES`.
4. `corte/transcrever.py PASTA/corte/tr` e `corte/legendas.py PASTA`: legendas com tempo em `corte/synced.json`.
5. `corte/imagens.py PASTA public/atlantico/sofia-final`: pôsteres e miniaturas.
6. `corte/pagina.py PASTA public/atlantico/sofia.html`: aplica tudo na página (parte da versão anterior da página).
