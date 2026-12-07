/**
 * Lumina OS X — núcleo compartilhado (core.js)
 * Inclui armazenamento, estado, áudio, eventos (Pub/Sub) e gestor de timers.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const slug = (nome) => nome.toLowerCase().trim().replace(/\s+/g, '-');

  const listeners = new Map();
  function on(evento, fn) {
    if (!listeners.has(evento)) listeners.set(evento, new Set());
    listeners.get(evento).add(fn);
    return () => off(evento, fn);
  }
  function off(evento, fn) {
    const set = listeners.get(evento);
    if (set) set.delete(fn);
  }
  function emit(evento, payload) {
    const set = listeners.get(evento);
    if (!set) return;
    set.forEach((fn) => {
      try { fn(payload); } catch (e) { console.error('[Lumina OS X] Erro em evento', evento, e); }
    });
  }

  const timers = new Set();
  function setManagedTimeout(fn, ms) {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  }
  // somenteVisivel: tarefas só de tela (widgets, ícones) não rodam com a aba oculta e
  // são executadas uma vez ao voltar. Alarmes e temporizador NÃO devem usar a opção.
  const intervalosVisiveis = new Map();
  function setManagedInterval(fn, ms, { somenteVisivel = false } = {}) {
    const id = setInterval(somenteVisivel ? () => { if (!document.hidden) fn(); } : fn, ms);
    timers.add(id);
    if (somenteVisivel) intervalosVisiveis.set(id, fn);
    return id;
  }
  function retomarVisiveis() {
    intervalosVisiveis.forEach((fn) => {
      try { fn(); } catch (e) { console.error('[Lumina OS X] Erro ao retomar tarefa', e); }
    });
  }
  function clearManagedTimer(id) {
    if (id !== null && id !== undefined) {
      clearTimeout(id);
      clearInterval(id);
      timers.delete(id);
      intervalosVisiveis.delete(id);
    }
  }

  // Nome do app e prefixo das chaves no localStorage definidos em um único lugar:
  // trocar o nome do produto é mudar só estas linhas (e não um find/replace pelo código).
  const APP_ID = 'Lumina OS X';
  const PREFIXO = APP_ID + ':';
  const PREFIXOS_LEGADOS = ['ios27:'];

  // Só no modo localStorage (sem chrome.storage): traz para o prefixo atual as chaves
  // gravadas por versões antigas, sem sobrescrever o que já existe.
  function migrarPrefixoLegado() {
    try {
      const antigas = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && PREFIXOS_LEGADOS.some((p) => k.startsWith(p))) antigas.push(k);
      }
      antigas.forEach((k) => {
        const base = k.slice(k.indexOf(':') + 1);
        if (localStorage.getItem(PREFIXO + base) === null) localStorage.setItem(PREFIXO + base, localStorage.getItem(k));
        localStorage.removeItem(k);
      });
      return antigas.length;
    } catch (e) { return 0; }
  }
  if (!(typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local)) migrarPrefixoLegado();

  // chrome.storage.local com callback (vale para MV2 e MV3): uma Promise por chamada, com lastError tratado.
  function chamarChrome(metodo, argumento, mensagemErro) {
    return new Promise((resolve, reject) => {
      try {
        chrome.storage.local[metodo](argumento, (resultado) => {
          const erro = chrome.runtime && chrome.runtime.lastError;
          if (erro) reject(new Error(erro.message || mensagemErro));
          else resolve(resultado && typeof resultado === 'object' ? resultado : {});
        });
      } catch (erro) { reject(erro); }
    });
  }
  const semResultado = () => undefined;

  const storage = {
    temChrome: typeof chrome !== 'undefined' && !!(chrome.storage && chrome.storage.local),

    get(keys) {
      const lista = Array.isArray(keys) ? keys : [keys];
      if (this.temChrome) return chamarChrome('get', lista, 'Falha ao ler armazenamento');
      const out = {};
      lista.forEach((k) => {
        try {
          const v = localStorage.getItem(PREFIXO + k);
          if (v !== null) out[k] = JSON.parse(v);
        } catch (e) { console.warn('[Lumina OS X] Dado local inválido:', k, e); }
      });
      return Promise.resolve(out);
    },

    getAll() {
      if (this.temChrome) return chamarChrome('get', null, 'Falha ao ler armazenamento');
      const out = {};
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k || !k.startsWith(PREFIXO)) continue;
          try { out[k.slice(PREFIXO.length)] = JSON.parse(localStorage.getItem(k)); }
          catch (e) { console.warn('[Lumina OS X] Dado local inválido:', k, e); }
        }
      } catch (erro) { return Promise.reject(erro); }
      return Promise.resolve(out);
    },

    set(key, value) {
      if (this.temChrome) return chamarChrome('set', { [key]: value }, 'Falha ao salvar').then(semResultado);
      try { localStorage.setItem(PREFIXO + key, JSON.stringify(value)); return Promise.resolve(); }
      catch (erro) { return Promise.reject(erro); }
    },

    remove(key) {
      if (this.temChrome) return chamarChrome('remove', key, 'Falha ao remover').then(semResultado);
      try { localStorage.removeItem(PREFIXO + key); return Promise.resolve(); }
      catch (erro) { return Promise.reject(erro); }
    },

    setMany(obj) {
      if (this.temChrome) return chamarChrome('set', obj, 'Falha ao salvar dados').then(semResultado);
      try {
        Object.entries(obj).forEach(([k, v]) => localStorage.setItem(PREFIXO + k, JSON.stringify(v)));
        return Promise.resolve();
      } catch (erro) { return Promise.reject(erro); }
    },
  };

  // Data local (AAAA-MM-DD) a N dias de hoje: usada nos eventos de exemplo, que não podem ficar vencidos.
  function diaRelativo(dias) {
    const d = new Date();
    d.setDate(d.getDate() + dias);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  const DEFAULTS = {
    widgetsOcultos: [], // chaves dos widgets da tela inicial apagados (data-widget)
    ordemWidgets: [],   // ordem escolhida dos widgets; vazio = ordem padrão
    tamanhosWidgets: {}, // tamanho por widget: 'm' (médio), 'g' (grande) ou 'xg' (extra-grande); ausente = pequeno
    pilhaInteligente: false, // mostra o widget Pilha, que troca de assunto conforme a hora
    carteiraIniciada: false, // a Carteira recebe cartões de exemplo só na primeira abertura
    mapasIniciado: false,    // idem para os locais de exemplo dos Mapas
    imessageConversa: [], // mensagens enviadas e recebidas no app iMessage (últimas 100)
    wallpaper: 'spatial',
    colorTheme: 'classic',
    customWallpaperDataUrl: '',
    dark: true,
    modoFoco: 'Nenhum',
    opacidadeAjustes: 0.34,
    periodoWallpaper: 'off',
    periodoTema: 'auto', // melhoria 49: tema dinâmico por período ('auto' | 'manha' | 'tarde' | 'noite')
    presetVisual: 'padrao',
    tamanhoFonte: 'normal',
    saudeResumo: {},
    wallpaperDinamico: false,
    sounds: true,
    island: true,
    airplane: false,
    cellular: true,
    wifi: true,
    bluetooth: true,
    volume: 85,
    brightness: 100,
    silent: false,
    installed: [],
    nota: '',
    waMensagens: {},
    waNaoLidas: {},
    igCurtidas: {},
    chromeHist: [],
    ordemApps: [],
    pagina1Apps: null,
    pagina2Apps: null,
    appsOcultos: [],
    igComentarios: {},
    alarmes: [],
    fonteFina: false,
    notas: [],
    pastas: ['Pessoal', 'Trabalho'],
    calcHistorico: [],
    ocultos: [],
    dockApps: null,
    janelaChrome: false,
    locCidade: '',
    locLat: null,
    locLon: null,
    fotosCapturadas: [],
    eventosCalendario: [
      { id: 'ev-1', titulo: 'Revisão do Projeto Lumina OS X', data: diaRelativo(0), hora: '21:30' },
      { id: 'ev-2', titulo: 'Caminhada no parque', data: diaRelativo(2), hora: '09:00' }
    ],
    perfisFoco: {},
    lembretes: [
      { id: 'lr-1', texto: 'Testar Modo Jiggle e reordenar ícones', concluido: false },
      { id: 'lr-2', texto: 'Revisar fotos salvas na galeria', concluido: false }
    ],
    // Melhorias 41-44: continuidade simulada (AirDrop, Handoff, clipboard universal, espelhamento).
    // null = módulo cria o estado base em garantirEstado(); valor salvo é carregado no boot.
    continuidade: null,
    // Sincronização: por preferência, instante (ms) da última mudança (conflito por timestamp).
    'sync:tempos': {},
  };

  // Chaves gravadas pelos apps que não têm valor em DEFAULTS: precisam ser lidas no boot e zeradas no reset.
  const PERSISTIDAS_EXTRAS = ['locaisSalvos', 'arquivosVirtuais', 'carteiraItens', 'gravacoesVoz', 'atalhosAutomacao', 'historicoChamadas', 'fotosGaleria'];

  const state = { ...DEFAULTS, installed: [], fotosCapturadas: [], locaisSalvos: [], arquivosVirtuais: [], carteiraItens: [], gravacoesVoz: [], atalhosAutomacao: [], historicoChamadas: [], saudeResumo: {}, pastasHome: [], perfisFoco: {}, fotosGaleria: [], notificacoesLock: [], unlocked: false, torch: false, playing: false };

  // Escritas adiadas (ex.: arrastar um slider): a tela atualiza na hora e o armazenamento
  // recebe só o último valor, depois de uma pausa ou quando a aba é ocultada/fechada.
  const pendentes = new Map();
  function cancelarPendente(key) {
    const p = pendentes.get(key);
    if (p) { clearTimeout(p.timer); pendentes.delete(key); }
  }
  function gravar(key, value) {
    return storage.set(key, value).then(
      () => true,
      (erro) => { console.error('[Lumina OS X] Falha ao persistir', key, erro); return false; }
    );
  }
  // Devolve uma Promise<boolean>: true se o armazenamento aceitou o valor.
  function persist(key, value) {
    cancelarPendente(key);
    state[key] = value;
    const gravado = gravar(key, value);
    emit('state:changed', { key, value });
    return gravado;
  }
  function persistAdiado(key, value, ms = 300) {
    cancelarPendente(key);
    state[key] = value;
    emit('state:changed', { key, value });
    pendentes.set(key, { timer: setTimeout(() => { pendentes.delete(key); gravar(key, value); }, ms) });
  }
  function persistirPendentes() {
    const lote = {};
    pendentes.forEach((p, key) => { clearTimeout(p.timer); lote[key] = state[key]; });
    pendentes.clear();
    if (!Object.keys(lote).length) return Promise.resolve();
    return storage.setMany(lote).catch((erro) => console.error('[Lumina OS X] Falha ao gravar pendências', erro));
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) persistirPendentes();
      else retomarVisiveis();
    });
  }
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('pagehide', persistirPendentes);

  const CONFIG = {
    usuario: 'Zakira',
    cidade: 'São Paulo',
    latitude: -23.5505,
    longitude: -46.6333,
    contatoPadrao: 'Tim Cook',
    cacheMinutos: 30,
  };

  let audioCtx = null;
  let master = null;

  function getCtx() {
    if (!audioCtx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      audioCtx = new C();
      master = audioCtx.createGain();
      master.gain.value = state.volume / 100;
      master.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function tone({ type = 'sine', freq, freqEnd, start = 0, dur = 0.1, gain = 0.2 }) {
    const ctx = getCtx();
    if (!ctx) return;
    const t = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  const SONS = {
    click: () => tone({ type: 'triangle', freq: 140, freqEnd: 30, dur: 0.03, gain: 0.2 }),
    unlock: () => {
      tone({ freq: 800, dur: 0.04, gain: 0.25 });
      tone({ freq: 1200, start: 0.04, dur: 0.1, gain: 0.25 });
    },
    lock: () => tone({ freq: 500, dur: 0.05, gain: 0.25 }),
    camera: () => tone({ type: 'sawtooth', freq: 300, freqEnd: 120, dur: 0.12, gain: 0.3 }),
    'imessage-send': () => tone({ freq: 450, freqEnd: 900, dur: 0.15, gain: 0.2 }),
    'imessage-recv': () => [523.25, 659.25, 783.99].forEach((f, i) =>
      tone({ freq: f, start: i * 0.08, dur: 0.18, gain: 0.18 })),
  };

  const DTMF = {
    '1': [697, 1209], '2': [697, 1336], '3': [697, 1477],
    '4': [770, 1209], '5': [770, 1336], '6': [770, 1477],
    '7': [852, 1209], '8': [852, 1336], '9': [852, 1477],
    '*': [941, 1209], '0': [941, 1336], '#': [941, 1477],
  };

  function vibrar(ms) {
    if (!state.sounds || !navigator.vibrate) return;
    try { navigator.vibrate(ms); } catch (e) { /* ignora */ }
  }

  function som(tipo, extra) {
    if (!state.sounds) return;
    try {
      if (tipo === 'dtmf') {
        (DTMF[extra] || [800, 1200]).forEach((f) => tone({ freq: f, dur: 0.12, gain: 0.12 }));
        return;
      }
      const fn = SONS[tipo];
      if (fn) fn();
    } catch (e) { /* áudio indisponível */ }
  }

  function setVolume(v) {
    state.volume = v;
    if (master) master.gain.value = v / 100;
  }

  function formatar(n) {
    if (!isFinite(n)) return 'Erro';
    return String(Number(n.toPrecision(12)));
  }

  const CODIGOS_CLIMA = {
    0: ['Céu limpo', '☀️'], 1: ['Predominantemente limpo', '🌤️'],
    2: ['Parcialmente nublado', '⛅'], 3: ['Nublado', '☁️'],
    45: ['Neblina', '🌫️'], 48: ['Neblina', '🌫️'],
    51: ['Garoa', '🌦️'], 53: ['Garoa', '🌦️'], 55: ['Garoa', '🌧️'],
    61: ['Chuva', '🌧️'], 63: ['Chuva', '🌧️'], 65: ['Chuva forte', '🌧️'],
    71: ['Neve', '🌨️'], 80: ['Pancadas de chuva', '🌦️'],
    81: ['Pancadas de chuva', '🌧️'], 82: ['Pancadas fortes', '⛈️'],
    95: ['Tempestade', '⛈️'], 96: ['Tempestade', '⛈️'], 99: ['Tempestade', '⛈️'],
  };
  const infoClima = (code) => CODIGOS_CLIMA[code] || ['Variável', '🌡️'];
  const arred = (n) => Math.round(n);

  class ErroRede extends Error {}
  class ErroServico extends Error {}

  async function fetchJson(url, ms = 10000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      let res;
      try {
        res = await fetch(url, { signal: ctrl.signal });
      } catch (e) {
        throw new ErroRede(e.name === 'AbortError' ? 'Tempo esgotado' : 'Sem conexão');
      }
      if (!res.ok) throw new ErroServico(`Servidor respondeu ${res.status}`);
      try {
        return await res.json();
      } catch (e) {
        throw new ErroServico('Resposta inválida do servidor');
      }
    } finally {
      clearTimeout(timer);
    }
  }

  const fmtTempo = (seg) => `${String(Math.floor(seg / 60)).padStart(2, '0')}:${String(seg % 60).padStart(2, '0')}`;

  // Cria um elemento sem innerHTML: filhos em texto viram texto puro (nunca HTML).
  function el(tag, classe, ...filhos) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    filhos.flat().forEach((f) => {
      if (f === null || f === undefined || f === false) return;
      e.append(typeof f === 'object' ? f : String(f));
    });
    return e;
  }

  // Para o raro caso de montar HTML em texto: escapa tags, aspas e trata null/undefined como ''.
  function escapeHtml(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  window.LuminaOS = {
    $, $$, el, escapeHtml, slug,
    on, off, emit,
    setManagedTimeout, setManagedInterval, clearManagedTimer,
    APP_ID, PREFIXO, storage, DEFAULTS, PERSISTIDAS_EXTRAS, state, persist, persistAdiado, persistirPendentes, CONFIG,
    getCtx, tone, SONS, DTMF, vibrar, som, setVolume, formatar,
    infoClima, arred,
    ErroRede, ErroServico, fetchJson, fmtTempo,
  };
  window.LuminaOSApps = window.LuminaOSApps || {};
})();
