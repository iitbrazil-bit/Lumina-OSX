# Checklist UX — Acessibilidade e presets (Lumina OS X 7.0.0)

Auditoria somente leitura da base `C:/Users/Zakira/OpenBot/Shared/Lumina-7.0.0-work`.
Legenda: **Aprovado** = comportamento correto no código; **Pendente** = correção sugerida.
Referências: `os.html`, `os.js`, `core.js`, `modulos/desbloqueio.js`, `modulos/aparencia.js`, `modulos/temas.js`.

## 1. Fluxo Tab/Enter/Esc no PIN

| Status | Item | Onde verificar |
|---|---|---|
| Aprovado | Teclas do PIN são `<button>` nativos: Tab alcança, Enter/Space acionam | `modulos/desbloqueio.js:103-106`; desbloquear com PIN e dar Tab no teclado |
| Pendente | **Esc não fecha o teclado PIN**: o handler global de Escape não chama `fecharTeclado`/`passcodeCancel` | `os.js:1408-1429`; abrir o teclado do PIN e pressionar Esc |
| Pendente | **Foco não move para o teclado ao abrir**: `mostrarTeclado()` não chama `.focus()`; primeira tecla Tab pode cair em outro lugar | `modulos/desbloqueio.js:81-87`; acionar o PIN e Tab deve parar na tecla "1" |
| Pendente | **Dígito do teclado físico não conta**: não há `keydown` numérico no módulo de desbloqueio | `modulos/desbloqueio.js` (sem keydown); digitar "1234" com o teclado físico |

## 2. Leitura por leitor de tela do status

| Status | Item | Onde verificar |
|---|---|---|
| Aprovado | Status do PIN em região viva: "Digite o código", "Código incorreto", "Aguarde Ns" são anunciados (`aria-live="polite"`) | `os.html:86`; `modulos/desbloqueio.js:86,111,138`; NVDA/VoiceOver no desbloqueio |
| Aprovado | Status de salvar/remover PIN em Ajustes com `role="status"` | `os.html:1078`; `os.js:470-487` |
| Aprovado | Padrão do projeto existe (`role="status"` em status de busca) | `os.html:587` (`#wBuscaStatus`) |
| Pendente | **Bolhas do PIN sem acesso semântico**: `#passcodeDots` não tem `aria-label`/`role` — o leitor não anuncia quantos dígitos foram digitados | `os.html:136`; digitar dígitos com leitor ativo |
| Pendente | **Status do preset não é anunciado**: `#v41PresetStatus` é `<small>` sem `role`/`aria-live` | `modulos/aparencia.js:216`; trocar preset com leitor ativo |

## 3. Feedback de erro

| Status | Item | Onde verificar |
|---|---|---|
| Aprovado | Erro de PIN: texto no aria-live + sacudida das bolhas (classe `.erro`) | `modulos/desbloqueio.js:135-139`; errar o PIN |
| Aprovado | Trava progressiva com mensagem de espera visível e anunciada | `modulos/desbloqueio.js:111,133-138`; 5 tentativas erradas |
| Aplicado | Erro de PIN com cor própria (`#ff453a`) além do texto e anunciado por `aria-live` | `modulos/desbloqueio.js`; errar o PIN |
| Aplicado | Pills de preset visual com `aria-pressed` (além da classe `ativo`) | `modulos/aparencia.js`; leitor nos pills "Vidro Vibrante" etc. |

## 4. Fluxo de troca de preset em Ajustes

**Onde aparece**
- "✨ Presets Visuais" vai para `#setPresetsAncora` e "🌌 Galeria de Papéis" para `#setGaleriaAncora` (dentro do cartão Papel de Parede/Tela e Brilho), injetados ~400 ms após abrir (`modulos/aparencia.js`). O "Wallpaper Dinâmico" vai para `#setWpDinAncora`.
- Grade "Temas de cores" (`#themePresetsGrid`) entra em `#setTemasAncora`, dentro do cartão **Tela e Brilho** (`modulos/temas.js`); os Temas Dinâmicos (v49) vão para a mesma âncora.

**Como persiste**
- Preset visual: `persist('presetVisual')` grava no storage na hora (`modulos/aparencia.js:155`; `core.js:236-242`), é restaurado no boot (`os.js:503-506`) e reaplicado ao montar os controles (`modulos/aparencia.js:246`).
- Tema de cor: `persist('colorTheme')` (`modulos/temas.js:37-38`), reaplicado no boot (`os.js:529`).

**Como voltar ao padrão**
- Pill "Padrão" dentro de Presets Visuais (`modulos/aparencia.js:223`).
- Botão "↺ Padrão Visual" no topo de Ajustes (`os.js:1335-1344`).
- Tema de cor: "Clássico" remove `data-theme` (`modulos/temas.js:25`).

| Status | Item | Onde verificar |
|---|---|---|
| Aprovado | Preset, tema, papel e opacidade persistem entre sessões (storage + restauração no boot) | `core.js:236-242`; `os.js:503-506,529`; trocar, recarregar a extensão |
| Aprovado | Voltar ao padrão existe em 3 pontos (pill "Padrão", "↺ Padrão Visual", tema "Clássico") | `modulos/aparencia.js:223`; `os.js:1335-1344`; `modulos/temas.js:25` |
| Pendente | **"↺ Padrão Visual" reseta mais do que o rótulo promete**: além do preset, apaga papel extra e volta a opacidade para 34% | `os.js:1339-1344`; escolher preset + Aurora + opacidade 60% → clicar no botão |
| Pendente | **Foco sobrescreve o preset sem aviso**: escolher um Foco com perfil troca o preset/papel de Ajustes e o status em Ajustes passa a mostrar outro valor | `os.js:1381-1396`; escolher "Vibrante" e ativar Foco "Trabalho" |

## O que foi desenvolvendo (contexto)
Auditoria UX das 4 telas (Tela Inicial, Central de Controle, Bloqueio, Ajustes) já enviada em resposta anterior; este checklist cobre o recorte de acessibilidade/presets pedido. Nenhum arquivo da base foi editado; nenhuma suíte foi rodada.
