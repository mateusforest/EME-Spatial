# Benetton: Primum Residencial

**Objetivo:** levar a Benetton a fechar o lançamento completo do Primum (página, 3D, Sofia, decorado 360°, renders e filmes).

## Links
- Demonstração (pode ir a compradores, sem preço): `/visitar/primum-residencial`
- Com `noindex`. Fonte: https://benettonempreendimentos.com.br/primum-residencial/

## Orçamento
O usuário cuida do orçamento. A página não mostra preço.

## Abordagem
Mensagem curta com o link da demonstração primeiro. Na reunião: demo no celular deles → Sofia no Atlântico → 3D e 360° do Prime Eldorado → orçamento (com o usuário).

## Suposições a confirmar
- Duas torres (vistas nos renders); número de pavimentos e unidades não está publicado. 8 aptos/andar e 144 vagas são do site.
- WhatsApp da página = telefone de atendimento publicado, (48) 99217-1157. Confirmar se é o de vendas (constante `WHATS`).
- Tipo 3 (PCD) tem 1 dormitório pela planta publicada, embora o site fale em "2 dormitórios" no geral.
- Simulador: parcela de até 30% do teto de cada faixa de renda do formulário da Benetton. Ilustrativo, sem juros nem subsídio.
- Renders são do site da Benetton (sem marca d'água). Pedir os originais em alta.

## Material da Benetton (14/12/2026)
Os renders originais (plantas humanizadas, perspectivas externas e internas, foto inserção) ficam em `tools/primum/originais/`, fora do git (273 MB). A página usa cópias em webp em `public/visitar/primum-residencial/img/`.

## Filme de abertura
`python tools/primum/gerar-filme.py` gera `tools/primum/filme` (1920x1080) e `tools/primum/filme-vertical` (1080x1920). Render com HyperFrames em cada pasta, usando o ffmpeg completo do winget (`HYPERFRAMES_FFMPEG_PATH`); depois comprimir para `public/visitar/primum-residencial/video/` (crf 25/26).

## Visita 3D
`node tools/primum/build.mjs` monta `tools/primum/3d` em `public/visitar/primum-residencial/3d`. Link direto para uma unidade: `3d/?bloco=B&andar=5&final=2`.
Suposições da maquete: térreo em pilotis + 9 andares (contados nas perspectivas; 9 x 8 x 2 = 144, igual ao número de vagas do site); finais 2, 3, 6, 7 nos cantos (Tipo 2, com suíte) e 1, 4, 5, 8 no meio, frente oeste→leste 2-1-4-3, fundos 7-8-5-6. Confirmar com a Benetton.
