# Lumina OS X — estrutura do projeto

Extensão Chrome que simula um sistema operacional de celular dentro de uma aba.
Versão 6.0.0 — backup/restauração JSON, assistente local por comandos e evolução da base 5.5.0.

## Estrutura

```
lumina-os-x/
├── manifest.json          Manifest da extensão (MV3)
├── background.js          Service worker: abre o os.html ao clicar no ícone
├── os.html                Estrutura da interface e ordem de carregamento dos scripts
├── os.css                 Estilos
├── themes.css             Temas de cores (data-theme no #device) e ocultação de Atalhos, Arquivos e botão Remover
├── core.js                Núcleo compartilhado: armazenamento, estado, áudio, eventos, timers
├── os.js                  Orquestração: inicializa módulos, telas e apps restantes
├── modulos/               Partes extraídas do os.js (inclui v6.js, camera.js e migracoes.js)
├── apps/                  Apps próprios (calculadora, notas, mapas etc.), carregados pelo os.html
├── tests/                 Testes: unitários (node), estáticos (check_static.py) e de navegador (run_tests.py)
├── tools/build.py         Build: sintaxe, referências, testes, ESLint e zip
├── eslint.config.mjs      Regras do ESLint (npm install; npx eslint .)
└── package.json           Scripts: lint, test, e2e, build
```

## Ordem de carregamento (definida em os.html)

1. `core.js` — expõe `window.LuminaOS`
2. `modulos/*.js` — expõem `window.LuminaOSModulos.<nome>`
3. `os.js` — inicializa os módulos com `init(ctx)` e liga as telas e aplicativos definidos no HTML

Como o `os.js` roda por último, ele pode usar qualquer módulo já carregado.

## Módulos (`modulos/`)

| Arquivo | Responsabilidade | Recebe por `init` |
|---|---|---|
| `desbloqueio.js` | Tela de bloqueio: Face ID simulado, código PBKDF2, arrasto. Exporta `desbloquear`, `pinSeguro`, `gerarPinSeguro` | — |
| `notificacoes.js` | Notificações da tela de bloqueio (calendário, lembretes, avisos) | `abrirApp`, `desbloquear` |
| `widgets.js` | Widgets de saúde e sistema na tela inicial | `ilhaTemporaria` |
| `pastas.js` | Pastas de apps na tela inicial | `abrirApp`, `ilhaTemporaria` |
| `whatsapp-instagram.js` | Conversas do WhatsApp, stories e feed do Instagram | — |
| `multitarefa.js` | Alternador de apps (Central de Controle) e carrossel de multitarefa | `abrirApp`, `getAppWindows` |
| `lancador.js` | Abertura e fechamento de apps. Expõe `abrirApp` como despachante substituível | `desbloquear`, `ilhaTemporaria`, câmera, cronômetro, etc. |
| `aparencia.js` | Papel de parede dinâmico, presets visuais, opacidade e busca em Ajustes | `ilhaTemporaria` |
| `temas.js` | Seletor de temas em Ajustes > Aparência. Guarda `state.colorTheme` e aplica `data-theme` no `#device` | — (autocontido) |
| `central.js` | Central de Controle, barra de status (rádios, modo avião), tema, brilho, lanterna e ilha dinâmica. Exporta `renderRadios`, `applyTheme`, `applyBrightness`, `ilhaTemporaria` | — (autocontido) |
| `v6.js` | Backup/restauração JSON (sem o código de acesso, com validação por esquema) e comandos locais da Siri | `abrirApp`, `applyBrightness`, `renderRadios` |
| `live-activities.js` | Ilha Dinâmica: fila de prioridade (alarme > chamada > timer > música > aviso), barra de progresso, contador, painel expandido e Timer rápido. A `ilhaTemporaria` do `central.js` entra nessa fila | `abrirApp` |
| `camera.js` | Câmera: viewfinder, foto, alternar câmera e zoom. Exporta `iniciarCamera`, `pararCamera` | — (autocontido) |
| `migracoes.js` | Migrações de dados por `schemaVersion` (hoje v2: localização e código de acesso antigos). Roda no início, antes de ler o estado | — |

### Padrão de dependências

- Funções e constantes compartilhadas (`$`, `el`, `state`, `persist`, `som`) vêm de `core.js`.
- O nome do app e o prefixo do `localStorage` ficam em `APP_ID`/`PREFIXO` (`core.js`). Para renomear o produto, mude só essas constantes.
- Para montar HTML com dados do usuário use `el(tag, classe, ...filhos)`, nunca `innerHTML`.
- `persist(chave, valor)` devolve uma Promise<boolean> (true se gravou). Para sliders e outras escritas em sequência use `persistAdiado(chave, valor)`: a tela atualiza na hora e só o último valor é gravado (ao pausar, ocultar ou fechar a aba).
- `setManagedInterval(fn, ms, { somenteVisivel: true })` pausa tarefas só de tela com a aba oculta e as roda uma vez ao voltar. Alarmes e temporizador não usam a opção; o temporizador conta pelo relógio (`Date.now`), não por ticks.
- O papel de parede enviado é reduzido a no máximo 1600 px e guardado como JPEG; arquivo que não decodifica como imagem é recusado.
- Dependências que ainda vivem no `os.js` são passadas com `init(ctx)` ou como getters (`getAppWindows`, `getSwRodando`), para evitar problemas de inicialização.
- `abrirApp` é um despachante: quem precisa estender o comportamento usa `LM.lancador.substituirAbrirApp(fn)`, e não reatribui o nome.

## Pendências

- **Widgets da tela inicial:** Tempo, Agenda, Música, Saúde (passos, copos de água e botão +1) e Sistema (Foco e versão). A previsão de 5 dias do Tempo vem do Open-Meteo.
- **Testes de navegador:** `python3 tests/run_tests.py` passa por inteiro (106 verificações). Para bloquear o build por eles, rode `python3 tools/build.py --e2e`.
- **Controles do aparelho:** botões laterais (Silencioso, volume +/−, bloquear/StandBy) usam o estado real; tocar na Ilha Dinâmica abre o painel com música, Timer, Gravador, Carteira e o Foco atual; o botão ❐ (canto inferior esquerdo) mostra os apps recentes; Ctrl+K abre a Central de Controle; a tela de bloqueio lista eventos e lembretes; Ajustes tem a localização do Tempo.
- **Carteira e Mapas:** na primeira abertura ganham exemplos (3 itens na Carteira e 3 locais de São Paulo nos Mapas); apagados, não voltam. Mapas tem "Abrir no OpenStreetMap" (coordenadas reais nos exemplos; nos locais criados por você a busca é pelo nome, sem coordenadas inventadas).
- **Design (liquid glass):** tokens de vidro, 3 presets novos (Escuro, Contraste Máximo, Leve), tamanho da fonte de Ajustes (Normal/Grande), app que encolhe ao fechar (220 ms) e tela de bloqueio que sobe ao desbloquear. Respeita `prefers-reduced-motion`.
- **Widgets editáveis:** no modo de edição (botão direito em um widget) dá para mover (arrastar ou tocar em dois), apagar (−), mudar o tamanho (⤢: pequeno, médio, grande; no grande a Agenda lista os 3 próximos eventos o Tempo, 3 dias de previsão; a Saúde, barras de passos e água; a Música, as 2 próximas faixas). O widget de Música tem ⏮ ⏯ ⏭ direto na tela inicial e restaurar. A **Pilha inteligente** (Ajustes) é um widget extra que troca de assunto por horário: Tempo 5h–11h, Agenda 11h–17h, Saúde 17h–21h e Música à noite; os pontinhos trocam na hora.
- **Modo de edição da tela inicial:** abre com botão direito (ou toque longo) em um ícone; arraste ou toque em dois ícones para mover; o botão − oculta o ícone e "Restaurar apagados" o traz de volta; Esc ou Concluir sai.
- **Ainda não feito:** migrar para ES Modules (exige servir os testes por HTTP, pois módulos não carregam de `file://`) e tipos por JSDoc (`// @ts-check`).
- **Ícones** `icon16.png`, `icon48.png` e `icon128.png` referenciados no `manifest.json`. Sem eles, o Chrome avisa ao carregar a extensão.
- **Ainda no `os.js`** (candidatos às próximas etapas): relógio (alarmes, temporizador e cronômetro, que compartilham variáveis com o laço de 1 s), modo jiggle e grade de apps, economia de bateria e widgets da tela de bloqueio.

## Build e testes

```
npm install                       # uma vez: instala o ESLint
npm test                          # unitários + checagens estáticas
python3 tools/build.py 6.0.0      # sintaxe, testes, ESLint e zip
python3 tools/build.py 6.0.0 --e2e   # inclui os testes de navegador (Playwright)
```

O build só gera o zip se a sintaxe, as checagens estáticas, os testes e o ESLint passarem. Sem `npm install`, ele usa uma checagem simples por regex no lugar do ESLint.

## Como testar

1. `chrome://extensions`, ativar o modo desenvolvedor e carregar a pasta.
2. Abrir o ícone da extensão, ou o `os.html`, com F12 aberto.
3. Conferir o console: erros vermelhos indicam a linha exata do problema.

Checklist rápido: desbloquear a tela, abrir apps pela tela inicial, usar a multitarefa, buscar em Ajustes, trocar o papel de parede e iniciar o cronômetro.
