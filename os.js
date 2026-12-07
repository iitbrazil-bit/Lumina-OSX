document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  const { $, $$, slug, setManagedInterval, storage, DEFAULTS, PERSISTIDAS_EXTRAS, state, persist,
    som, setVolume, vibrar } = window.LuminaOS;

  // Etapa 1 de modularização: módulos em modulos/ (carregados antes deste arquivo)
  const LM = window.LuminaOSModulos;
  const { desbloquear, bloquear, pinSeguro, gerarPinSeguro } = LM.desbloqueio;
  const { applyBrightness, applyTheme, ilhaTemporaria, renderRadios } = LM.central;
  const { waResetar, renderInstagram, fecharVisualizador } = LM.redesSociais;
  const { iniciarCamera, pararCamera } = LM.camera;
  LM.lancador.init({
    desbloquear, ilhaTemporaria, pararCamera, iniciarCamera, fecharVisualizador,
    waResetar, renderInstagram, swTickIniciar,
    getAppWindows: () => appWindows,
    getSwRodando: () => swRodando,
    pararCronometro: () => { if (swInterval) { clearInterval(swInterval); swInterval = null; } },
  });
  const { abrirApp, fecharTodosApps } = LM.lancador;
  LM.multitarefa.init({ abrirApp, fecharTodosApps, getAppWindows: () => appWindows });
  LM.aparencia.init({ ilhaTemporaria });
  LM.temasDinamicos?.iniciar?.();
  const { aplicarOpacidadeAjustes, aplicarPapelExtra, aplicarPresetVisual, aplicarTamanhoFonte } = LM.aparencia;
  const ctxModulos = {
    abrirApp, desbloquear, ilhaTemporaria,
    // edição dos widgets da tela inicial (modulos/widgets.js) usa o modo de edição dos ícones
    ativarEdicao: (v) => ativarModoJiggle(v),
    edicaoAtiva: () => estadoGrade.modoJiggle,
    atualizarRestaurar: () => atualizarBotaoRestaurarOcultos(),
  };
  LM.notificacoes.init(ctxModulos);
  LM.widgets.init(ctxModulos);
  LM.v6?.init({ abrirApp, applyBrightness, renderRadios });
  LM.sync?.init?.();
  LM.pastas.init(ctxModulos);
  LM.continuidade?.init({ abrirApp });
  LM.devmode?.init({ abrirApp, fecharTodosApps, getAppWindows: () => appWindows });
  const { renderLockNotifications, renderNotificacoesLock } = LM.notificacoes;
  const { atualizarWidgetsHomeV50 } = LM.widgets;
  const { renderPastasNaHome } = LM.pastas;

  const EMOJI_FALLBACK = {
    calculator: '🧮', notes: '📝', weather: '⛅', music: '🎵', safari: '🧭', camera: '📷',
    photos: '🖼️', clock: '⏰', whatsapp: '💬', instagram: '📸', settings: '⚙️',
    messages: '💬', phone: '📞',
  };
  function tratarImagemQuebrada(img) {
    if (!(img instanceof HTMLImageElement) || img.dataset.fallback) return;
    const nome = (img.getAttribute('src') || '').replace(/^ic_/, '').replace(/\.png$/, '');
    const span = document.createElement('span');
    span.className = 'icone-fallback';
    span.textContent = EMOJI_FALLBACK[nome] || '◻️';
    span.setAttribute('aria-label', img.alt || nome);
    span.dataset.fallback = '1';
    img.replaceWith(span);
  }
  document.addEventListener('error', (e) => tratarImagemQuebrada(e.target), true);
  $$('img').forEach((img) => { if (img.complete && img.naturalWidth === 0) tratarImagemQuebrada(img); });

  const device = $('device');
  const homeScreen = $('homeScreen');
  const controlCenter = $('controlCenter');
  const statusClock = $('statusClock');
  const lockClock = $('lockClock');
  const lockDate = $('lockDate');
  const wallpaper = $('wallpaper');
  const islandMiniIcon = $('islandMiniIcon');
  const homeBar = $('homeBar');
  const appsGrid = $('appsGrid');
  const appsGrid2 = $('appsGrid2');
  const homePages = $('homePages');
  const CAPACIDADE_PAGINA = 16;

  let swInterval = null;
  let timerRest = 0;
  let timerRodando = false;
  let timerFim = 0; // instante (ms) em que o temporizador zera: imune a ticks atrasados com a aba oculta
  let alarmes = [];
  let alarmeDisparado = null;

  const appWindows = {
    calculator: $('appCalculator'),
    notes: $('appNotes'),
    weather: $('appWeather'),
    music: $('appMusic'),
    siri: $('appSiri'),
    safari: $('appSafari'),
    camera: $('appCamera'),
    phone: $('appPhone'),
    messages: $('appMessages'),
    appstore: $('appAppstore'),
    clock: $('appClock'),
    settings: $('appSettings'),
    whatsapp: $('appWhatsapp'),
    chrome: $('appChrome'),
    instagram: $('appInstagram'),
    calendar: $('appCalendar'),
    photos: $('appPhotosGallery'),
    health: $('appHealth'),
    wallet: $('appWallet'),
    voice: $('appVoice'),
    shortcuts: $('appShortcuts'),
    maps: $('appMaps'),
    files: $('appFiles'),
    continuidade: $('appContinuidade'),
  };

  function atualizarNotificacaoLock(app, titulo, texto, hora = 'Agora') {
    if ($('notifApp')) $('notifApp').textContent = app;
    if ($('notifTitle')) $('notifTitle').textContent = titulo;
    if ($('notifBody')) $('notifBody').textContent = texto;
    if ($('notifTime')) $('notifTime').textContent = hora;
  }

  function atualizarRelogio() {
    const agora = new Date();
    const hora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
    statusClock.textContent = hora;
    lockClock.textContent = hora;
    lockDate.textContent = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    if ($('standbyClock')) $('standbyClock').textContent = hora;
    if ($('standbyDate')) $('standbyDate').textContent = lockDate.textContent;
  }

  function dispararAviso(icone, titulo, detalhe) {
    ilhaTemporaria(icone, titulo, detalhe, 4000);
    atualizarNotificacaoLock(`${icone} ${titulo.toUpperCase()}`, titulo, detalhe);
    vibrar(200);
    som('imessage-recv');
  }

  function checarAlarmes() {
    const agora = new Date();
    const hhmm = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
    alarmes.forEach((a) => {
      const chave = `${a.id}@${hhmm}`;
      if (a.ativo && a.hora === hhmm && alarmeDisparado !== chave) {
        alarmeDisparado = chave;
        dispararAviso('⏰', 'Alarme', a.hora);
      }
    });
  }

  function tickTemporizador() {
    if (!timerRodando) return;
    timerRest = Math.max(0, Math.ceil((timerFim - Date.now()) / 1000));
    if ($('timerDisplay')) $('timerDisplay').textContent = window.LuminaOS.fmtTempo(timerRest);
    if (timerRest === 0) {
      timerRodando = false;
      if ($('btnTimerStart')) $('btnTimerStart').textContent = 'Iniciar';
      dispararAviso('⏲️', 'Temporizador', 'Tempo esgotado');
    }
  }

  setManagedInterval(() => {
    atualizarRelogio();
    checarAlarmes();
  }, 1000);
  // O temporizador confere o relógio a cada 250 ms para zerar no instante certo (com a aba
  // oculta o navegador espaça os ticks, mas o cálculo continua correto por usar Date.now).
  setManagedInterval(tickTemporizador, 250);
  atualizarRelogio();


  let reachabilityAtivo = false;
  homeBar.addEventListener('click', () => {
    if (!$('appSwitcher').hidden) { $('appSwitcher').hidden = true; return; }
    fecharTodosApps();
    controlCenter.classList.remove('active');
    som('click');
  });
  homeBar.addEventListener('dblclick', () => {
    reachabilityAtivo = !reachabilityAtivo;
    homeScreen.style.transform = reachabilityAtivo ? 'translateY(38%)' : '';
    som('click');
  });


  const homeViewport = $('homeViewport');
  let swipeInicioX = null;
  homeViewport?.addEventListener('pointerdown', (e) => {
    if (device.classList.contains('modo-edicao') || e.target.closest('.app-item')) return;
    swipeInicioX = e.clientX;
  });
  homeViewport?.addEventListener('pointerup', (e) => {
    if (swipeInicioX === null) return;
    const dx = e.clientX - swipeInicioX;
    swipeInicioX = null;
    if (dx < -45) mostrarPagina(1);
    else if (dx > 45) mostrarPagina(0);
  });

  device.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-app]')) { fecharTodosApps(); som('click'); return; }
    const alvo = e.target.closest('[data-app], [data-open-app]');
    if (alvo && device.contains(alvo) && !device.classList.contains('modo-edicao')) {
      abrirApp(alvo.dataset.app || alvo.dataset.openApp);
    }
  });

  $('physicalActionBtn')?.addEventListener('click', () => {
    persist('silent', !state.silent);
    som('click');
    ilhaTemporaria(state.silent ? '🔕' : '🔔', state.silent ? 'Modo Silencioso' : 'Modo Toque', state.silent ? 'Ativado' : 'Desativado');
  });

  function mostrarAbaRelogio(aba) {
    $$('.clock-tab').forEach((t) => t.classList.toggle('active', t.dataset.clockTab === aba));
    $('clockPaneAlarme').hidden = aba !== 'alarme';
    $('clockPaneTimer').hidden = aba !== 'timer';
    $('clockPaneCrono').hidden = aba !== 'crono';
  }
  $$('.clock-tab').forEach((t) => t.addEventListener('click', () => { mostrarAbaRelogio(t.dataset.clockTab); som('click'); }));

  function renderAlarmes() {
    const lista = $('alarmeLista');
    if (!lista) return;
    lista.textContent = '';
    if (!alarmes.length) {
      const vazio = document.createElement('div');
      vazio.className = 'alarm-vazio';
      vazio.textContent = 'Nenhum alarme configurado.';
      lista.appendChild(vazio);
      return;
    }
    alarmes.forEach((a) => {
      const row = document.createElement('div');
      row.className = 'alarm-row';
      const hora = document.createElement('span');
      hora.className = 'alarm-hora';
      hora.textContent = a.hora;
      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = a.ativo;
      chk.addEventListener('change', () => { a.ativo = chk.checked; persist('alarmes', alarmes); });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'alarm-del';
      del.textContent = 'Apagar';
      del.addEventListener('click', () => {
        alarmes = alarmes.filter((x) => x.id !== a.id);
        persist('alarmes', alarmes);
        renderAlarmes();
      });
      row.append(hora, chk, del);
      lista.appendChild(row);
    });
  }

  $('btnAlarmeAdd')?.addEventListener('click', () => {
    const hora = $('alarmeHora')?.value;
    if (!hora || alarmes.some((x) => x.hora === hora)) return;
    alarmes.push({ id: 'a' + Date.now().toString(36), hora, ativo: true });
    alarmes.sort((x, y) => x.hora.localeCompare(y.hora));
    persist('alarmes', alarmes);
    renderAlarmes();
    som('click');
  });

  function lerEntradaTimer() {
    const m = Math.max(0, +$('timerMin')?.value || 0);
    const s = Math.max(0, Math.min(59, +$('timerSeg')?.value || 0));
    return Math.min(5999, m * 60 + s);
  }
  // Editar minutos/segundos com o temporizador parado atualiza o tempo a contar
  // (antes o Iniciar usava o valor lido no boot e ignorava o que foi digitado).
  ['timerMin', 'timerSeg'].forEach((id) => $(id)?.addEventListener('input', () => {
    if (timerRodando) return;
    timerRest = lerEntradaTimer();
    if ($('timerDisplay')) $('timerDisplay').textContent = window.LuminaOS.fmtTempo(timerRest);
  }));
  $('btnTimerStart')?.addEventListener('click', () => {
    som('click');
    if (timerRodando) {
      timerRest = Math.max(0, Math.ceil((timerFim - Date.now()) / 1000));
      timerRodando = false;
    } else {
      if (timerRest === 0) timerRest = lerEntradaTimer();
      if (timerRest === 0) return;
      timerFim = Date.now() + timerRest * 1000;
      timerRodando = true;
    }
    $('btnTimerStart').textContent = timerRodando ? 'Pausar' : 'Iniciar';
  });
  $('btnTimerReset')?.addEventListener('click', () => {
    timerRodando = false;
    timerRest = lerEntradaTimer();
    $('btnTimerStart').textContent = 'Iniciar';
    $('timerDisplay').textContent = window.LuminaOS.fmtTempo(timerRest);
  });

  let swInicio = 0, swDecorrido = 0, swRodando = false, contadorVoltas = 1;
  window.LuminaOSApps.musica?.definirCronometroRodando?.(() => swRodando);
  function formatarCronometro(ms) {
    const totalSec = Math.floor(ms / 1000);
    return `${String(Math.floor(totalSec / 60)).padStart(2, '0')}:${String(totalSec % 60).padStart(2, '0')}.${String(Math.floor((ms % 1000) / 10)).padStart(2, '0')}`;
  }
  function swTickIniciar() {
    if (swInterval) clearInterval(swInterval);
    swInterval = setManagedInterval(() => {
      swDecorrido = Date.now() - swInicio;
      if ($('stopwatchDisplay')) $('stopwatchDisplay').textContent = formatarCronometro(swDecorrido);
    }, 50, { somenteVisivel: true });
  }
  $('btnSwStart')?.addEventListener('click', () => {
    som('click');
    if (!swRodando) {
      swRodando = true;
      swInicio = Date.now() - swDecorrido;
      $('btnSwStart').textContent = 'Parar';
      $('btnSwStart').classList.add('running');
      $('btnSwLap').textContent = 'Volta';
      islandMiniIcon.textContent = '⏱️';
      swTickIniciar();
    } else {
      swRodando = false;
      clearInterval(swInterval);
      $('btnSwStart').textContent = 'Iniciar';
      $('btnSwStart').classList.remove('running');
      $('btnSwLap').textContent = 'Zerar';
      window.LuminaOSApps.musica?.render?.();
    }
  });
  $('btnSwLap')?.addEventListener('click', () => {
    som('click');
    if (swRodando) {
      contadorVoltas++;
      const row = document.createElement('div');
      row.className = 'lap-row';
      const a = document.createElement('span'); a.textContent = `Volta ${contadorVoltas}`;
      const b = document.createElement('span'); b.textContent = formatarCronometro(swDecorrido);
      row.append(a, b);
      $('stopwatchLaps')?.prepend(row);
    } else {
      swDecorrido = 0; contadorVoltas = 1;
      if ($('stopwatchDisplay')) $('stopwatchDisplay').textContent = '00:00.00';
      if ($('stopwatchLaps')) $('stopwatchLaps').textContent = '';
    }
  });

  function marcarInstalado(btn) {
    btn.textContent = 'ABRIR';
    btn.style.background = '#34c759';
    btn.style.color = '#fff';
  }
  function registrarAppNaTela(app) {
    if (!appsGrid || device.querySelector(`.app-item[data-app="${app.key}"]`)) return;
    const item = document.createElement('div');
    item.className = 'app-item';
    item.dataset.app = app.key;
    item.setAttribute('aria-label', app.nome);
    const ic = document.createElement('div');
    ic.className = 'app-icon';
    ic.style.background = '#222';
    ic.textContent = app.icone || '✨';
    const lbl = document.createElement('span');
    lbl.className = 'app-label';
    lbl.textContent = app.nome;
    item.append(ic, lbl);
    (appsGrid.children.length < CAPACIDADE_PAGINA ? appsGrid : appsGrid2).appendChild(item);
  }
  $$('.btn-as-get').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nome = btn.dataset.install;
      const key = slug(nome);
      if (state.installed.some((a) => a.key === key)) { abrirApp(key); return; }
      if (btn.dataset.busy) return;
      btn.dataset.busy = '1';
      btn.textContent = '...';
      som('click');
      setTimeout(() => {
        delete btn.dataset.busy;
        const icone = btn.closest('.as-row')?.querySelector('.as-icon')?.textContent.trim() || '✨';
        const app = { key, nome, icone };
        persist('installed', [...state.installed, app]);
        registrarAppNaTela(app);
        marcarInstalado(btn);
        som('imessage-recv');
      }, 700);
    });
  });

  const WP = {
    spatial: 'wp-spatial', neon: 'wp-neon', sunset: 'wp-sunset', titanium: 'wp-titanium',
    aurora: 'wp-aurora', cosmic: 'wp-cosmic', glacier: 'wp-glacier', bloom: 'wp-bloom', photo: 'wp-photo',
    dawn: 'wp-gradient-dawn', midnight: 'wp-gradient-midnight', meadow: 'wp-gradient-soft-green',
    ember: 'wp-ember', lagoon: 'wp-lagoon', dunas: 'wp-dunas', oceano: 'wp-oceano', cyber: 'wp-cyber',
  };
  function aplicarPapel(key) {
    const k = WP[key] ? key : 'spatial';
    wallpaper.className = `wallpaper ${WP[k]}`;
    wallpaper.style.backgroundImage = '';
    device.classList.remove('wp-foto');
    if (k === 'photo' && /^data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/i.test(String(state.customWallpaperDataUrl || ''))) {
      // só data URL de imagem válido entra em url(...) — bloqueia quebra de CSS vindo do storage (CSS-01)
      wallpaper.style.backgroundImage = `url("${state.customWallpaperDataUrl}")`;
      device.classList.add('wp-foto');
    }
    $$('.wp-btn').forEach((b) => b.classList.toggle('active', b.dataset.wp === k));
  }
  $$('.wp-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      persist('wallpaper', btn.dataset.wp);
      aplicarPapel(state.wallpaper);
      som('click');
    });
  });
  // Reduz a imagem escolhida antes de guardar: um papel de parede de celular não precisa de mais
  // de ~1600 px, e a foto original (vários MB em base64) estourava a cota do armazenamento.
  async function reduzirImagem(file, ladoMax = 1600) {
    const bmp = await createImageBitmap(file);
    const escala = Math.min(1, ladoMax / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(bmp.width * escala));
    cv.height = Math.max(1, Math.round(bmp.height * escala));
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    let qualidade = 0.85;
    let url = cv.toDataURL('image/jpeg', qualidade);
    while (url.length > 1500000 && (qualidade > 0.45 || cv.width > 1 || cv.height > 1)) {
      if (qualidade > 0.45) {
        qualidade -= 0.1;
      } else {
        cv.width = Math.max(1, Math.round(cv.width * 0.75));
        cv.height = Math.max(1, Math.round(cv.height * 0.75));
        cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
        qualidade = 0.8;
      }
      url = cv.toDataURL('image/jpeg', qualidade);
    }
    if (bmp.close) bmp.close();
    return url;
  }
  $('inputWpUpload')?.addEventListener('change', async (e) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const url = await reduzirImagem(file);
      const anterior = state.customWallpaperDataUrl;
      if (!(await persist('customWallpaperDataUrl', url))) {
        state.customWallpaperDataUrl = anterior;
        ilhaTemporaria('⚠️', 'Papel de parede', 'Não coube no armazenamento');
        return;
      }
      if (!(await persist('wallpaper', 'photo'))) return;
      aplicarPapel('photo');
      som('click');
    } catch (erro) {
      ilhaTemporaria('⚠️', 'Papel de parede', 'Não foi possível usar esta imagem');
    } finally {
      input.value = ''; // permite escolher o mesmo arquivo de novo
    }
  });


  function mostrarPagina(i) {
    homePages.classList.toggle('pagina-2', i === 1);
    homePages.dataset.page = String(i); // motion: atenua a página fora de foco
    $$('.page-dots .dot').forEach((d, idx) => d.classList.toggle('active', idx === i));
  }
  $$('.page-dots .dot').forEach((d) => d.addEventListener('click', () => { mostrarPagina(+d.dataset.page); som('click'); }));

  const setSecoes = $$('#appSettings .settings-section');
  const setCabecalhos = $$('#appSettings .set-block-header');

  // Atalhos (chips) das seções de Ajustes: pulam direto para a seção escolhida.
  // Reconstruídos ao abrir Ajustes porque módulos injetam seções depois (temas, presets...).
  function montarAtalhosAjustes() {
    const alvo = $('setAtalhos');
    if (!alvo) return;
    alvo.textContent = '';
    $$('#appSettings .settings-section').forEach((sec) => {
      const nome = sec.querySelector('label')?.textContent.trim() || sec.querySelector('.set-icon-label')?.textContent.trim();
      if (!nome) return;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'set-chip';
      chip.textContent = nome;
      chip.addEventListener('click', () => sec.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      alvo.appendChild(chip);
    });
  }
  // Etapa 2: cabeçalho de bloco some quando nenhuma seção dele sobrevive à busca.
  const atualizarCabecalhos = () => setCabecalhos.forEach((cab) => {
    let visivel = false;
    for (let n = cab.nextElementSibling; n && !n.classList.contains('set-block-header'); n = n.nextElementSibling) {
      if (n.classList.contains('settings-section') && !n.hidden) { visivel = true; break; }
    }
    cab.hidden = !visivel;
  });
  $('setBusca')?.addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    setSecoes.forEach((sec) => { sec.hidden = !!q && !sec.textContent.toLowerCase().includes(q); });
    atualizarCabecalhos();
  });

  // v7.0.0: Seção "Organizar" — mostra a estrutura atual da tela inicial em Ajustes
  const NOMES_WG_ORG = { weather: 'Tempo', agenda: 'Agenda', music: 'Música', saude: 'Saúde', pilha: 'Pilha', sistema: 'Sistema' };
  function nomeDoItem(el) {
    return (el.getAttribute('aria-label') || el.querySelector('.app-label')?.textContent
      || el.getAttribute('title') || el.dataset.app || '').trim();
  }
  function renderizarOrganizar() {
    const alvo = $('setOrganizar');
    if (!alvo) return;
    const ocultosApps = new Set(getAppsOcultos());
    const paginas = [
      { titulo: 'Página 1', sel: '#appsGrid .app-item[data-app]' },
      { titulo: 'Página 2', sel: '#appsGrid2 .app-item[data-app]' },
    ];
    const dock = $$('#dockContainer .dock-item[data-app]');
    const widgets = $$('.home-widgets > .card-widget[data-widget]');
    const wgOcultos = new Set(Array.isArray(state.widgetsOcultos) ? state.widgetsOcultos : []);

    const grupos = paginas.map((p) => {
      const itens = $$(p.sel);
      return {
        titulo: `${p.titulo} (${itens.length})`,
        itens: itens.map((el) => ({ nome: nomeDoItem(el), oculto: ocultosApps.has(el.dataset.app) })),
      };
    });
    grupos.push({ titulo: `Dock (${dock.length})`, itens: dock.map((el) => ({ nome: nomeDoItem(el), oculto: false })) });
    grupos.push({
      titulo: `Widgets ativos (${widgets.filter((c) => !wgOcultos.has(c.dataset.widget)).length})`,
      itens: widgets.filter((c) => !wgOcultos.has(c.dataset.widget))
        .map((c) => ({ nome: NOMES_WG_ORG[c.dataset.widget] || c.dataset.widget, oculto: false })),
    });
    const apagados = [
      ...[...ocultosApps].map((k) => k),
      ...[...wgOcultos].map((k) => `wg:${k}`),
    ];
    grupos.push({
      titulo: `Apagados (${apagados.length})`,
      itens: apagados.map((k) => ({
        nome: k.startsWith('wg:') ? (NOMES_WG_ORG[k.slice(3)] || k.slice(3)) : k,
        oculto: true,
      })),
    });

    alvo.textContent = '';
    const resumo = document.createElement('p');
    resumo.className = 'org-resumo';
    const totalVisiveis = grupos.slice(0, 5).reduce((n, g) => n + g.itens.filter((i) => !i.oculto).length, 0);
    resumo.textContent = `${totalVisiveis} itens na tela inicial · ${apagados.length} apagados · organize arrastando os ícones (modo edição).`;
    alvo.appendChild(resumo);

    grupos.forEach((g) => {
      const bloco = document.createElement('div');
      bloco.className = 'org-grupo';
      const tit = document.createElement('strong');
      tit.textContent = g.titulo;
      const linha = document.createElement('div');
      linha.className = 'org-itens';
      if (!g.itens.length) {
        const vazio = document.createElement('span');
        vazio.className = 'org-vazio';
        vazio.textContent = 'vazio';
        linha.appendChild(vazio);
      }
      g.itens.forEach((it) => {
        const chip = document.createElement('span');
        chip.className = 'org-chip';
        chip.textContent = it.nome;
        if (it.oculto) chip.style.opacity = '0.5';
        linha.appendChild(chip);
      });
      bloco.append(tit, linha);
      alvo.appendChild(bloco);
    });
  }
  window.LuminaOS.on('app:opened', ({ key }) => { if (key === 'settings') renderizarOrganizar(); });
  // v7.0.0 (UI Designer + Motion): indicador de app aberto no Dock + motion do Dock
  function marcarDockAberto(key) {
    $$('#dockContainer .dock-item[data-app]').forEach((el) => el.classList.toggle('aberto', el.dataset.app === key));
  }
  window.LuminaOS.on('app:opened', ({ key }) => marcarDockAberto(key));
  device.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-app]')) $$('#dockContainer .dock-item.aberto').forEach((el) => el.classList.remove('aberto'));
  }, true);
  const dockEl = $('dockContainer');
  if (dockEl) {
    // favoritos: itens fixos do Dock
    $$('#dockContainer .dock-item[data-app]').forEach((el) => el.classList.add('is-favorite'));
    // pressão/toque
    dockEl.addEventListener('pointerdown', (e) => {
      const item = e.target.closest('.dock-item[data-app]');
      if (item) item.classList.add('is-pressed');
    }, { passive: true });
    const soltarPressao = () => $$('#dockContainer .dock-item.is-pressed').forEach((el) => el.classList.remove('is-pressed'));
    dockEl.addEventListener('pointerup', soltarPressao, { passive: true });
    dockEl.addEventListener('pointerleave', soltarPressao, { passive: true });
    dockEl.addEventListener('pointercancel', soltarPressao, { passive: true });
    // bounce ao abrir pelo Dock
    dockEl.addEventListener('click', (e) => {
      const item = e.target.closest('.dock-item[data-app]');
      if (!item || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      item.classList.remove('dock-bounce');
      void item.offsetWidth;
      item.classList.add('dock-bounce');
      setTimeout(() => item.classList.remove('dock-bounce'), 560);
    });
  }
  window.LuminaOS.on('state:changed', ({ key }) => {
    if (['appsOcultos', 'widgetsOcultos', 'ordemApps', 'ordemWidgets', 'installed', 'dockApps'].includes(key)
      && $('setOrganizar')) renderizarOrganizar();
  });

  // Etapa 2: "Código de acesso" virou linha de navegação + subpágina (iOS: Face ID e Código).
  function atualizarValorPin() {
    const valor = $('setPinValor');
    if (valor) valor.textContent = pinSeguro.hash ? 'Definido ›' : 'Desligado ›';
  }
  function alternarSubpaginaPin() {
    const linha = $('setPinLinha');
    const sub = $('pinSubpage');
    if (!linha || !sub) return;
    const abrir = sub.hidden;
    sub.hidden = !abrir;
    linha.setAttribute('aria-expanded', String(abrir));
    if (abrir) $('pinNovo')?.focus();
  }
  $('setPinLinha')?.addEventListener('click', () => { som('click'); alternarSubpaginaPin(); });
  $('setPinLinha')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); som('click'); alternarSubpaginaPin(); }
  });
  atualizarValorPin();

  $('btnPinSalvar')?.addEventListener('click', async () => {
    const pin = ($('pinNovo')?.value || '').trim();
    if (!/^\d{4,6}$/.test(pin)) { $('pinStatus').textContent = 'Use de 4 a 6 números.'; return; }
    try {
      const seguro = await gerarPinSeguro(pin);
      await storage.set('codigoSeguro', seguro);
      Object.assign(pinSeguro, seguro);
      $('pinNovo').value = '';
      $('pinStatus').textContent = 'Código salvo com proteção criptográfica.';
      atualizarValorPin();
    } catch (erro) {
      $('pinStatus').textContent = 'Não foi possível salvar o código com segurança.';
      console.error('[Lumina OS X] Falha ao gerar/salvar PIN:', erro);
    }
  });
  $('btnPinRemover')?.addEventListener('click', () => {
    pinSeguro.hash = ''; pinSeguro.salt = ''; pinSeguro.tamanho = 0;
    storage.remove('codigoSeguro').catch((erro) => console.error('[Lumina OS X] Falha ao remover PIN', erro));
    $('pinStatus').textContent = 'Código removido.';
    atualizarValorPin();
  });

  $('btnResetDados')?.addEventListener('click', async () => {
    const chaves = ['notas', 'pastas', 'nota', 'alarmes', 'calcHistorico', 'chromeHist', 'waMensagens', 'waNaoLidas', 'igCurtidas', 'igComentarios', 'installed', 'ordemApps', 'ocultos', 'dockApps', 'continuidade'];
    const obj = {};
    chaves.forEach((k) => { obj[k] = JSON.parse(JSON.stringify(DEFAULTS[k])); });
    PERSISTIDAS_EXTRAS.forEach((k) => { obj[k] = []; });
    try { await storage.setMany(obj); location.reload(); }
    catch (erro) { console.error('[Lumina OS X] Falha ao limpar dados', erro); alert('Não foi possível limpar os dados. Tente novamente.'); }
  });

  async function carregarTudo() {
    try { await LM.migracoes.migrar(storage, gerarPinSeguro); }
    catch (erro) { console.error('[Lumina OS X] Falha na migração de dados (seguindo com os dados atuais)', erro); }
    let salvo = {};
    try { salvo = await storage.get([...Object.keys(DEFAULTS), ...PERSISTIDAS_EXTRAS]); }
    catch (erro) { console.error('[Lumina OS X] Falha ao carregar preferências; usando padrões.', erro); }
    const dadosValidos = salvo && typeof salvo === 'object' && !Array.isArray(salvo) ? salvo : {};
    Object.assign(state, DEFAULTS, dadosValidos);
    PERSISTIDAS_EXTRAS.forEach((k) => { if (!Array.isArray(state[k])) state[k] = []; });
    state.volume = Math.min(100, Math.max(0, Number(state.volume) || 0));
    state.brightness = Math.min(100, Math.max(0, Number(state.brightness) || 0));
    state.opacidadeAjustes = Math.min(0.8, Math.max(0.15, Number(state.opacidadeAjustes) || 0.34));
    if (!state.saudeResumo || typeof state.saudeResumo !== 'object' || Array.isArray(state.saudeResumo)) state.saudeResumo = {};
    if (!state.perfisFoco || typeof state.perfisFoco !== 'object' || Array.isArray(state.perfisFoco)) state.perfisFoco = {};
    if (!Array.isArray(state.alarmes)) state.alarmes = [];
    if (!Array.isArray(state.installed)) state.installed = [];
    if (!Array.isArray(state.ordemApps)) state.ordemApps = [];
    if (!['off', 'auto', 'manha', 'tarde', 'noite'].includes(state.periodoWallpaper)) state.periodoWallpaper = state.wallpaperDinamico ? 'auto' : 'off';
    if (typeof state.wallpaperDinamico !== 'boolean') state.wallpaperDinamico = false;
    state.installed = Array.isArray(salvo.installed) ? salvo.installed : [];
    alarmes = Array.isArray(state.alarmes) ? [...state.alarmes] : [];

    try {
      const pinDados = await storage.get(['codigoSeguro']);
      const pin = pinDados.codigoSeguro;
      if (pin && typeof pin.hash === 'string' && typeof pin.salt === 'string' && Number.isInteger(pin.tamanho) && pin.tamanho >= 4 && pin.tamanho <= 6) {
        // piso do KDF: valor baixo vindo do storage (bug/migração/tampering) rebaixaria o custo (PIN-03)
        const iteracoes = Number.isInteger(pin.iteracoes) && pin.iteracoes >= 150000 ? pin.iteracoes : 150000;
        Object.assign(pinSeguro, { ...pin, iteracoes });
      }
    } catch (erro) { console.error('[Lumina OS X] Não foi possível carregar o PIN salvo.', erro); }
    atualizarValorPin();

    aplicarPapel(state.wallpaper);
    applyTheme();
    LM.temas.aplicar(state.colorTheme);
    LM.widgets.aplicarWidgets(); // ordem e widgets apagados salvos
    if ($('chkPilhaInteligente')) $('chkPilhaInteligente').checked = !!state.pilhaInteligente;
    LM.widgets.atualizarPilha();
    aplicarOpacidadeAjustes(state.opacidadeAjustes ?? 0.34, false); // tema já aplicado: o vidro acerta a cor
    device.classList.toggle('fonte-fina', !!state.fonteFina);
    if ($('checkFonteFina')) $('checkFonteFina').checked = !!state.fonteFina;
    if ($('checkJanelaChrome')) $('checkJanelaChrome').checked = !!state.janelaChrome;
    if ($('checkSounds')) $('checkSounds').checked = !!state.sounds;
    if ($('checkDynamicIsland')) $('checkDynamicIsland').checked = !!state.island;
    if ($('sliderVolume')) $('sliderVolume').value = state.volume;
    setVolume(state.volume);
    if ($('sliderBrightness')) $('sliderBrightness').value = state.brightness;
    applyBrightness(state.brightness);
    renderRadios();
    renderAlarmes();
    timerRest = lerEntradaTimer();
    if ($('timerDisplay')) $('timerDisplay').textContent = window.LuminaOS.fmtTempo(timerRest);
    mostrarAbaRelogio('alarme');

    state.installed.forEach(registrarAppNaTela);
    $$('[data-install]').forEach((btn) => {
      if (state.installed.some((a) => a.key === slug(btn.dataset.install))) marcarInstalado(btn);
    });

    window.LuminaOSApps.notas?.carregar?.();
    window.LuminaOSApps.calculadora?.carregar?.();
    window.LuminaOSApps.musica?.aplicarEstado?.();
    window.LuminaOSApps.navegador?.render?.();
    await window.LuminaOSApps.tempo?.iniciar?.();
    // Melhorias 41-44: normaliza continuidade após o boot (espelhamento salvo não reativa overlay)
    LM.continuidade?.normalizarBoot?.();
    // Melhoria 49: reaplica o tema dinâmico com as preferências já carregadas
    LM.temasDinamicos?.aplicarTemaDinamico?.();
    // Sincronização: carrega os timestamps das preferências depois do boot
    LM.sync?.garantirTempos?.();
  }

  carregarTudo().catch((e) => console.error('[Lumina OS X] Falha ao iniciar:', e));

  const estadoGrade = {
    modoJiggle: false,
    itemArrastadoApp: null,
    trocaPaginaDragTimer: null,
    selecionadoTapJiggle: null,
  };

  function irParaPaginaHome(pageIdx) {
    const pages = $('homePages');
    const dots = $$('.page-dots .dot');
    const idx = Math.max(0, Math.min(1, Number(pageIdx) || 0));
    if (pages) {
      pages.style.transform = `translateX(-${idx * 50}%)`;
    }
    dots.forEach((d, i) => d.classList.toggle('active', i === idx));
  }

  function salvarLayoutPaginas() {
    const g1 = $('appsGrid');
    const g2 = $('appsGrid2');
    if (!g1 || !g2) return;
    const p1 = $$('.app-item[data-app]', g1).map((el) => el.dataset.app);
    const p2 = $$('.app-item[data-app]', g2).map((el) => el.dataset.app);
    persist('pagina1Apps', p1);
    persist('pagina2Apps', p2);
    persist('ordemApps', [...p1, ...p2]);
  }

  function restaurarLayoutPaginas() {
    const g1 = $('appsGrid');
    const g2 = $('appsGrid2');
    if (!g1 || !g2) return;

    const p1Salva = Array.isArray(state.pagina1Apps) ? state.pagina1Apps : null;
    const p2Salva = Array.isArray(state.pagina2Apps) ? state.pagina2Apps : null;
    if (!p1Salva && !p2Salva) return;

    const mapaNos = new Map();
    $$('.app-item[data-app]', g1).forEach((el) => mapaNos.set(el.dataset.app, el));
    $$('.app-item[data-app]', g2).forEach((el) => mapaNos.set(el.dataset.app, el));

    const usados = new Set();
    (p1Salva || []).forEach((appId) => {
      const no = mapaNos.get(appId);
      if (no && !usados.has(appId)) {
        g1.appendChild(no);
        usados.add(appId);
      }
    });
    (p2Salva || []).forEach((appId) => {
      const no = mapaNos.get(appId);
      if (no && !usados.has(appId)) {
        g2.appendChild(no);
        usados.add(appId);
      }
    });
    // Garantir que qualquer app novo não salvo ainda fique visível na página 1
    mapaNos.forEach((no, appId) => {
      if (!usados.has(appId)) g1.appendChild(no);
    });
  }

  function ganchoBadgeJiggle(ativo) {
    let badge = $('jiggleHintBadge');
    if (ativo) {
      if (!badge && $('homeScreen')) {
        badge = document.createElement('div');
        badge.id = 'jiggleHintBadge';
        badge.className = 'v27-jiggle-badge';
        badge.textContent = 'Arraste ou clique para mover • Solte nos pontos para trocar de tela';
        $('homeScreen').appendChild(badge);
      }
      if (badge) badge.hidden = false;
    } else if (badge) {
      badge.hidden = true;
    }
  }

  function ganchoDragJiggle(ativo) {
    $$('#appsGrid .app-item[data-app], #appsGrid2 .app-item[data-app]').forEach((el) => {
      el.setAttribute('draggable', estadoGrade.modoJiggle ? 'true' : 'false');
      el.querySelectorAll('svg, path, circle, rect, line, ellipse, polygon, img, span').forEach((child) => {
        if (!child.classList.contains('jiggle-remove-btn')) {
          child.setAttribute('draggable', 'false');
        }
      });
    });
    aplicarOcultosNaGrade();
  }

  // Ordem de execução preservada: pré (remover botões) -> base -> badge -> restaurar ocultos -> arrastar/ocultos
  function ativarModoJiggle(ativo) {
    prepararBotoesRemoverJiggle();
    ativarModoJiggleBase(ativo);
    LM.widgets.setModoEdicao(ativo);
    ganchoBadgeJiggle(ativo);
    atualizarBotaoRestaurarOcultos();
    ganchoDragJiggle(ativo);
  }

  function ativarModoJiggleBase(ativo) {
    estadoGrade.modoJiggle = !!ativo;
    const homeEl = $('homeScreen');
    const btnOk = $('btnEdicaoConcluir');
    if (homeEl) {
      homeEl.classList.toggle('jiggle-mode', estadoGrade.modoJiggle);
      // motion: pop de entrada/saída do modo edição (transitório, 180ms)
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        homeEl.classList.remove('jiggle-entering', 'jiggle-leaving');
        void homeEl.offsetWidth;
        homeEl.classList.add(estadoGrade.modoJiggle ? 'jiggle-entering' : 'jiggle-leaving');
        setTimeout(() => homeEl.classList.remove('jiggle-entering', 'jiggle-leaving'), 200);
      }
    }
    if (btnOk) btnOk.hidden = !estadoGrade.modoJiggle;
    $$('#appsGrid .app-item, #appsGrid2 .app-item').forEach((el) => {
      el.setAttribute('draggable', estadoGrade.modoJiggle ? 'true' : 'false');
    });
  }

  function limparDestaquesDrag() {
    $$('#appsGrid .app-item, #appsGrid2 .app-item').forEach((el) => {
      el.classList.remove('dragging-icon', 'drag-over-target');
    });
    $('appsGrid')?.classList.remove('grid-drop-active');
    $('appsGrid2')?.classList.remove('grid-drop-active');
    $$('.page-dots .dot').forEach((d) => d.classList.remove('dot-drop-target'));
    clearTimeout(estadoGrade.trocaPaginaDragTimer);
    estadoGrade.trocaPaginaDragTimer = null;
  }

  function configurarDragAndDropGrid() {
    const grids = [$('appsGrid'), $('appsGrid2')].filter(Boolean);
    if (!grids.length) return;

    grids.forEach((grid) => {
      grid.addEventListener('contextmenu', (e) => {
        const card = e.target.closest('.app-item[data-app]');
        if (!card) return;
        e.preventDefault();
        ativarModoJiggle(!estadoGrade.modoJiggle);
        som('click');
      });

      grid.addEventListener('dragstart', (e) => {
        if (!estadoGrade.modoJiggle) {
          e.preventDefault();
          return;
        }
        const card = e.target.closest('.app-item[data-app]');
        if (!card) return;
        estadoGrade.itemArrastadoApp = card.dataset.app;
        card.classList.add('dragging-icon');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', estadoGrade.itemArrastadoApp);
        }
      }, true);

      grid.addEventListener('dragover', (e) => {
        if (!estadoGrade.modoJiggle) return;
        e.preventDefault();
        grid.classList.add('grid-drop-active');
        const target = e.target.closest('.app-item[data-app]');
        $$('#appsGrid .app-item, #appsGrid2 .app-item').forEach((el) => el.classList.remove('drag-over-target'));
        if (target && target.dataset.app !== estadoGrade.itemArrastadoApp) {
          target.classList.add('drag-over-target');
        }
      });

      grid.addEventListener('dragleave', (e) => {
        if (!grid.contains(e.relatedTarget)) {
          grid.classList.remove('grid-drop-active');
        }
      });

      grid.addEventListener('drop', (e) => {
        if (!estadoGrade.modoJiggle) return;
        e.preventDefault();
        const origem = estadoGrade.itemArrastadoApp || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
        const targetCard = e.target.closest('.app-item[data-app]');
        const destinoApp = targetCard?.dataset?.app;
        estadoGrade.itemArrastadoApp = null;
        limparDestaquesDrag();

        if (!origem) return;
        const noOrigem = document.querySelector(`#appsGrid .app-item[data-app="${origem}"], #appsGrid2 .app-item[data-app="${origem}"]`);
        if (!noOrigem) return;

        if (targetCard && destinoApp && destinoApp !== origem) {
          grid.insertBefore(noOrigem, targetCard);
        } else if (!targetCard) {
          grid.appendChild(noOrigem);
        }

        noOrigem.setAttribute('draggable', estadoGrade.modoJiggle ? 'true' : 'false');
        salvarLayoutPaginas();
        som('click');
      });

      grid.addEventListener('dragend', () => {
        estadoGrade.itemArrastadoApp = null;
        limparDestaquesDrag();
      });
    });

    // Arrastar sobre os pontinhos de página (.dot) ou borda direita/esquerda troca de janela automaticamente
    $$('.page-dots .dot').forEach((dot, pageIdx) => {
      dot.addEventListener('dragover', (e) => {
        if (!estadoGrade.modoJiggle) return;
        e.preventDefault();
        dot.classList.add('dot-drop-target');
        if (!estadoGrade.trocaPaginaDragTimer) {
          estadoGrade.trocaPaginaDragTimer = setTimeout(() => {
            irParaPaginaHome(pageIdx);
            estadoGrade.trocaPaginaDragTimer = null;
          }, 220);
        }
      });
      dot.addEventListener('dragleave', () => {
        dot.classList.remove('dot-drop-target');
        clearTimeout(estadoGrade.trocaPaginaDragTimer);
        estadoGrade.trocaPaginaDragTimer = null;
      });
      dot.addEventListener('drop', (e) => {
        if (!estadoGrade.modoJiggle) return;
        e.preventDefault();
        const origem = estadoGrade.itemArrastadoApp || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
        estadoGrade.itemArrastadoApp = null;
        limparDestaquesDrag();
        const noOrigem = origem && document.querySelector(`#appsGrid .app-item[data-app="${origem}"], #appsGrid2 .app-item[data-app="${origem}"]`);
        const gridDestino = pageIdx === 1 ? $('appsGrid2') : $('appsGrid');
        if (noOrigem && gridDestino) {
          gridDestino.appendChild(noOrigem);
          irParaPaginaHome(pageIdx);
          salvarLayoutPaginas();
          som('click');
        }
      });
    });

    // Auto-troca de página ao encostar o ícone arrastado nas bordas laterais da viewport
    const viewport = $('homeViewport');
    viewport?.addEventListener('dragover', (e) => {
      if (!estadoGrade.modoJiggle || !estadoGrade.itemArrastadoApp) return;
      const rect = viewport.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      if (relX > rect.width - 34) {
        if (!estadoGrade.trocaPaginaDragTimer) {
          estadoGrade.trocaPaginaDragTimer = setTimeout(() => {
            irParaPaginaHome(1);
            estadoGrade.trocaPaginaDragTimer = null;
          }, 320);
        }
      } else if (relX < 34) {
        if (!estadoGrade.trocaPaginaDragTimer) {
          estadoGrade.trocaPaginaDragTimer = setTimeout(() => {
            irParaPaginaHome(0);
            estadoGrade.trocaPaginaDragTimer = null;
          }, 320);
        }
      }
    });

    $('btnEdicaoConcluir')?.addEventListener('click', () => {
      ativarModoJiggle(false);
      salvarLayoutPaginas();
      som('click');
    });

    setTimeout(restaurarLayoutPaginas, 80);
  }

  configurarDragAndDropGrid();



  function atualizarBadgeAgendaDynamicIsland() {
    if (!state.unlocked || !state.island || state.playing) return;
    const eventos = Array.isArray(state.eventosCalendario) ? state.eventosCalendario : [];
    const pendentes = (Array.isArray(state.lembretes) ? state.lembretes : []).filter((l) => !l.concluido).length;
    if (eventos.length || pendentes > 0) {
      if ($('islandMiniIcon') && !$('islandMiniIcon').textContent) {
        $('islandMiniIcon').textContent = pendentes > 0 ? '✅' : '📅';
      }
    }
  }

  function atualizarStandByWidgets() {
    if ($('standbyWeatherTemp')) $('standbyWeatherTemp').textContent = $('wTemp')?.textContent || '--°';
    if ($('standbyWeatherCity')) $('standbyWeatherCity').textContent = $('wCity')?.textContent || 'São Paulo';
    const eventos = Array.isArray(state.eventosCalendario) ? state.eventosCalendario : [];
    const pendentes = (Array.isArray(state.lembretes) ? state.lembretes : []).filter((l) => !l.concluido).length;
    if ($('standbyNextEvent')) {
      $('standbyNextEvent').textContent = eventos[0]?.titulo || 'Sem eventos hoje';
    }
    if ($('standbyRemindersCount')) {
      $('standbyRemindersCount').textContent = `${pendentes} ${pendentes === 1 ? 'lembrete' : 'lembretes'}`;
    }
  }

  $('btnStandbyExit')?.addEventListener('click', () => {
    if ($('standbyScreen')) $('standbyScreen').hidden = true;
    som('click');
  });

  [$('appsGrid'), $('appsGrid2')].filter(Boolean).forEach((grid) => {
    grid.addEventListener('click', (e) => {
      if (!estadoGrade.modoJiggle) return;
      // o botão − tem o próprio clique (ocultar ícone): este handler de mover por toque não pode engoli-lo
      if (e.target.closest('.jiggle-remove-btn')) return;
      const card = e.target.closest('.app-item[data-app]');
      e.preventDefault();
      e.stopPropagation();

      if (!estadoGrade.selecionadoTapJiggle) {
        if (!card) return;
        estadoGrade.selecionadoTapJiggle = card.dataset.app;
        $$('#appsGrid .app-item, #appsGrid2 .app-item').forEach((el) => {
          el.classList.toggle('drag-over-target', el.dataset.app === estadoGrade.selecionadoTapJiggle);
        });
        som('click');
        return;
      }

      const origem = estadoGrade.selecionadoTapJiggle;
      const destinoApp = card?.dataset?.app;
      estadoGrade.selecionadoTapJiggle = null;
      $$('#appsGrid .app-item, #appsGrid2 .app-item').forEach((el) => el.classList.remove('drag-over-target'));

      const noOrigem = document.querySelector(`#appsGrid .app-item[data-app="${origem}"], #appsGrid2 .app-item[data-app="${origem}"]`);
      if (!noOrigem) return;

      if (card && destinoApp && destinoApp !== origem) {
        grid.insertBefore(noOrigem, card);
      } else if (!card) {
        grid.appendChild(noOrigem);
      }
      salvarLayoutPaginas();
      som('click');
    }, true);
  });

  $('btnResetLayout')?.addEventListener('click', () => {
    LM.widgets.resetarLayout();
    persist('pagina1Apps', null);
    persist('pagina2Apps', null);
    persist('ordemApps', []);
    persist('appsOcultos', []);
    aplicarOcultosNaGrade();
    const g1 = $('appsGrid');
    const g2 = $('appsGrid2');
    if (g1 && g2) {
      $$('.app-item[data-app]', g2).forEach((el) => g1.appendChild(el));
    }
    som('click');
    ilhaTemporaria('↺', 'Layout Resetado', 'Ordem padrão restaurada', 2000);
  });

  const spotInput = $('spotlightInput');
  const spotResults = $('spotlightResults');

  function renderSpotlight(termo) {
    if (!spotInput || !spotResults) return;
    const q = (termo || '').trim().toLowerCase();
    if (!q) {
      spotResults.hidden = true;
      spotResults.textContent = '';
      return;
    }

    const itens = [];
    $$('#appsGrid .app-item[data-app], #appsGrid2 .app-item[data-app]').forEach((el) => {
      const id = el.dataset.app;
      const nome = el.querySelector('.app-label')?.textContent || id;
      if (nome.toLowerCase().includes(q) || id.toLowerCase().includes(q)) {
        itens.push({ label: nome, sub: 'App', action: () => abrirApp(id) });
      }
    });

    (state.notas || []).forEach((n) => {
      const txt = n.texto || '';
      if (txt.toLowerCase().includes(q)) {
        itens.push({
          label: txt.split('\n')[0] || 'Nota',
          sub: 'Nota',
          action: () => abrirApp('notes'),
        });
      }
    });

    (state.eventosCalendario || []).forEach((ev) => {
      if ((ev.titulo || '').toLowerCase().includes(q)) {
        itens.push({
          label: ev.titulo,
          sub: `Calendário (${ev.data})`,
          action: () => abrirApp('calendar'),
        });
      }
    });

    (state.lembretes || []).forEach((lr) => {
      if ((lr.texto || '').toLowerCase().includes(q)) {
        itens.push({
          label: lr.texto,
          sub: 'Lembrete',
          action: () => abrirApp('calendar'),
        });
      }
    });

    spotResults.textContent = '';
    if (!itens.length) {
      const vazio = document.createElement('div');
      vazio.className = 'spotlight-item';
      vazio.textContent = 'Nenhum resultado encontrado.';
      spotResults.appendChild(vazio);
    } else {
      itens.slice(0, 8).forEach((it) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'spotlight-item';
        const s1 = document.createElement('span'); s1.textContent = it.label;
        const s2 = document.createElement('small'); s2.textContent = it.sub;
        b.append(s1, s2);
        b.addEventListener('click', () => {
          spotInput.value = '';
          spotResults.hidden = true;
          it.action();
        });
        spotResults.appendChild(b);
      });
    }
    spotResults.hidden = false;
  }

  spotInput?.addEventListener('input', (e) => renderSpotlight(e.target.value));
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.spotlight-bar-wrap') && spotResults) {
      spotResults.hidden = true;
    }
  });

  setManagedInterval(() => {
    atualizarBadgeAgendaDynamicIsland();
    atualizarStandByWidgets();
  }, 2000, { somenteVisivel: true });
  setTimeout(() => {
    atualizarBadgeAgendaDynamicIsland();
    atualizarStandByWidgets();
  }, 400);


  // Melhorias v2.7.0: data/hora e filtro na galeria, previsão estendida no Tempo e barra de edição no Modo Jiggle
  function aprimorarGaleriaETempo() {
    const fotos = Array.isArray(state.fotosCapturadas) ? state.fotosCapturadas : [];
    const galeriaBox = $('photosGalleryGrid');
    if (galeriaBox && fotos.length && !galeriaBox.dataset.v27Enhanced) {
      galeriaBox.dataset.v27Enhanced = '1';
      const metaInfo = document.createElement('div');
      metaInfo.className = 'v27-meta-strip';
      metaInfo.textContent = `${fotos.length} ${fotos.length === 1 ? 'foto salva' : 'fotos salvas'} • Última: ${new Date().toLocaleString('pt-BR')}`;
      galeriaBox.parentElement?.insertBefore(metaInfo, galeriaBox);
    }

  }


  setTimeout(aprimorarGaleriaETempo, 600);


  // Melhorias v2.8.0: Widget de Agenda na Home, Atalhos de Teclado e Filtro na Galeria
  function sincronizarWidgetAgendaHome() {
    const eventos = Array.isArray(state.eventosCalendario) ? state.eventosCalendario : [];
    const pendentes = (Array.isArray(state.lembretes) ? state.lembretes : []).filter((l) => !l.concluido).length;
    if ($('wAgendaCount')) $('wAgendaCount').textContent = `${pendentes} pend.`;
    if ($('wAgendaNext')) $('wAgendaNext').textContent = eventos[0]?.titulo || 'Dia livre';
    if ($('wAgendaSub')) {
      $('wAgendaSub').textContent = eventos[0]
        ? `${eventos[0].data} • ${eventos[0].hora || 'Dia todo'}`
        : `${pendentes} ${pendentes === 1 ? 'lembrete' : 'lembretes'}`;
    }
  }

  // Filtros rápidos da galeria
  $$('#photosFilterBar [data-photo-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      $$('#photosFilterBar [data-photo-filter]').forEach((b) => b.classList.remove('ativo'));
      btn.classList.add('ativo');
      const modo = btn.dataset.photoFilter;
      const grid = document.querySelector('#appPhotos .photos-grid');
      if (!grid) return;
      Array.from(grid.children).forEach((item) => {
        if (modo === 'all') {
          item.hidden = false;
        } else {
          const isCaptured = item.dataset.captured === '1' || !!item.querySelector('img[src^="data:"]');
          item.hidden = !isCaptured;
        }
      });
      som('click');
    });
  });

  // Atalhos de teclado: Ctrl+K / Cmd+K abre Central de Controle + Spotlight
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      $('controlCenter')?.classList.add('active');
      setTimeout(() => $('spotlightInput')?.focus(), 60);
      som('click');
    }
  });

  setManagedInterval(sincronizarWidgetAgendaHome, 2000, { somenteVisivel: true });
  setTimeout(sincronizarWidgetAgendaHome, 350);


  // v3.0.0: Botões físicos laterais e Notificações na Tela de Bloqueio
  // Botões laterais usam o mesmo estado do app: volume e silencioso valem para todo o simulador.
  const mudarVolumeLateral = (delta) => {
    const novo = Math.max(0, Math.min(100, (Number(state.volume) || 0) + delta));
    setVolume(novo);
    persist('volume', novo);
    ['sliderVolume', 'musicVolume'].forEach((id) => { if ($(id)) $(id).value = novo; });
    som('click');
    ilhaTemporaria(novo === 0 ? '🔇' : delta > 0 ? '🔊' : '🔉', `Volume ${novo}%`, 'Ajuste lateral', 1500);
  };

  $('hwBtnMute')?.addEventListener('click', () => {
    persist('silent', !state.silent);
    ilhaTemporaria(state.silent ? '🔕' : '🔔', state.silent ? 'Silencioso' : 'Toque Ativo', 'Modo de alerta', 1700);
    if (!state.silent) som('click');
  });

  $('hwBtnVolUp')?.addEventListener('click', () => mudarVolumeLateral(10));
  $('hwBtnVolDown')?.addEventListener('click', () => mudarVolumeLateral(-10));

  $('hwBtnPower')?.addEventListener('click', () => {
    som('click');
    if (state.unlocked) {
      bloquear();
      document.querySelectorAll('.app-window.open, .app-window.active').forEach((w) => w.classList.remove('open', 'active'));
      renderLockNotifications();
    } else if ($('standbyScreen')) {
      $('standbyScreen').hidden = !$('standbyScreen').hidden;
      atualizarStandByWidgets();
    }
  });


  setManagedInterval(renderLockNotifications, 2500, { somenteVisivel: true });
  setTimeout(renderLockNotifications, 300);


  // v3.1.0: Modos de Foco e Dynamic Island Expansível
  function aplicarModoFoco(modo) {
    const escolhido = modo || state.modoFoco || 'Nenhum';
    persist('modoFoco', escolhido);
    if ($('ccFocusStatus')) $('ccFocusStatus').textContent = escolhido;
    if ($('islandExpFocusBadge')) {
      $('islandExpFocusBadge').textContent = escolhido === 'Nenhum' ? 'Foco: Off' : `Foco: ${escolhido}`;
    }
    $$('#ccFocusPills [data-focus-mode]').forEach((btn) => {
      btn.classList.toggle('ativo', btn.dataset.focusMode === escolhido);
    });
  }

  $$('#ccFocusPills [data-focus-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const modo = btn.dataset.focusMode;
      aplicarModoFoco(modo);
      som('click');
      ilhaTemporaria('🌙', `Foco: ${modo}`, modo === 'Nenhum' ? 'Alertas normais' : 'Notificações filtradas', 1800);
    });
  });

  // Ilha Dinâmica expansível (painel, controles de música, Timer, Gravador, Carteira, Foco): modulos/live-activities.js
  LM.liveActivities.init({ abrirApp });

  setTimeout(() => aplicarModoFoco(state.modoFoco || 'Nenhum'), 250);


  // v3.2.0: Wallpapers Dinâmicos (Manhã, Tarde e Noite)
  function setSubNoIcone(appId, texto, visivel = true) {
    const icon = document.querySelector(`.app-item[data-app="${appId}"] .app-icon`);
    if (!icon) return;
    let sub = icon.querySelector('.icon-live-sub');
    if (!sub) {
      sub = document.createElement('span');
      sub.className = 'icon-live-sub';
      icon.appendChild(sub);
    }
    sub.textContent = texto || '';
    sub.hidden = !visivel || !texto;
  }

  function setBadgeNoIcone(appId, valor) {
    const icon = document.querySelector(`.app-item[data-app="${appId}"] .app-icon`);
    if (!icon) return;
    let badge = icon.querySelector('.icon-live-badge');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'icon-live-badge';
      icon.appendChild(badge);
    }
    const num = Number(valor) || 0;
    badge.textContent = String(num);
    badge.hidden = num <= 0;
  }

  function atualizarFuncoesNosIcones() {
    const pendentes = (Array.isArray(state.lembretes) ? state.lembretes : []).filter((l) => !l.concluido).length;
    const eventos = (Array.isArray(state.eventosCalendario) ? state.eventosCalendario : []).length;
    setBadgeNoIcone('calendar', pendentes + eventos);

    const agora = new Date();
    setSubNoIcone('clock', `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`, true);

    setSubNoIcone('music', state.playing ? '▶ ON' : '', !!state.playing);

    const tempTxt = ($('wTemp')?.textContent || '').trim();
    setSubNoIcone('weather', tempTxt && tempTxt !== '--°' ? tempTxt : '', !!(tempTxt && tempTxt !== '--°'));

    const passos = Number(state.saudeResumo?.passos) || 0;
    setSubNoIcone('health', passos > 0 ? `${(passos / 1000).toFixed(1)}k` : '', passos > 0);

    const gravacoes = Array.isArray(state.gravacoesVoz) ? state.gravacoesVoz.length : 0;
    setBadgeNoIcone('voice', gravacoes);

    const passes = Array.isArray(state.carteiraItens) ? state.carteiraItens.length : 0;
    setSubNoIcone('wallet', passes > 0 ? `${passes}x` : '', passes > 0);

    const atalhos = Array.isArray(state.atalhosAutomacao) ? state.atalhosAutomacao.length : 0;
    setSubNoIcone('shortcuts', atalhos > 0 ? `${atalhos}⚡` : '', atalhos > 0);
  }

  setManagedInterval(atualizarFuncoesNosIcones, 1500, { somenteVisivel: true });
  setTimeout(atualizarFuncoesNosIcones, 350);


  // v3.4.0: Apagar e restaurar ícones no Modo Jiggle (Tempo, Calendário, Spotify e demais apps)
  function getAppsOcultos() {
    return Array.isArray(state.appsOcultos) ? state.appsOcultos.slice() : [];
  }

  function atualizarBotaoRestaurarOcultos() {
    const btn = $('jiggleRestoreHiddenBtn');
    if (!btn) return;
    const total = getAppsOcultos().length + LM.widgets.contarOcultos(); // ícones e widgets apagados
    btn.hidden = !(estadoGrade.modoJiggle && total > 0);
    if (total > 0) {
      btn.textContent = `Restaurar apagados (${total})`;
    }
  }

  function aplicarOcultosNaGrade() {
    const ocultos = new Set(getAppsOcultos());
    $$('#appsGrid .app-item[data-app], #appsGrid2 .app-item[data-app]').forEach((el) => {
      const appId = el.dataset.app;
      el.classList.toggle('app-hidden-jiggle', ocultos.has(appId));
    });
    atualizarBotaoRestaurarOcultos();
  }

  function apagarAppNoJiggle(appId) {
    if (!appId) return;
    const atual = getAppsOcultos();
    if (!atual.includes(appId)) {
      atual.push(appId);
      persist('appsOcultos', atual);
    }
    aplicarOcultosNaGrade();
    salvarLayoutPaginas();
    som('click');
    ilhaTemporaria('🗑', 'Ícone Removido', `${appId} ocultado da tela`, 1600);
  }

  function restaurarTodosAppsOcultos() {
    persist('appsOcultos', []);
    LM.widgets.restaurarOcultos();
    aplicarOcultosNaGrade();
    atualizarBotaoRestaurarOcultos();
    som('click');
    ilhaTemporaria('↺', 'Restaurado', 'Apps e widgets voltaram', 1700);
  }

  function prepararBotoesRemoverJiggle() {
    $$('#appsGrid .app-item[data-app], #appsGrid2 .app-item[data-app]').forEach((el) => {
      if (el.querySelector('.jiggle-remove-btn')) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'jiggle-remove-btn';
      btn.textContent = '−';
      btn.title = 'Apagar ícone';
      btn.setAttribute('aria-label', 'Apagar ícone');
      btn.addEventListener('mousedown', (e) => {
        e.stopPropagation();
      });
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        apagarAppNoJiggle(el.dataset.app);
      });
      el.appendChild(btn);
    });

    if ($('homeScreen') && !$('jiggleRestoreHiddenBtn')) {
      const restoreBtn = document.createElement('button');
      restoreBtn.type = 'button';
      restoreBtn.id = 'jiggleRestoreHiddenBtn';
      restoreBtn.className = 'jiggle-restore-btn';
      restoreBtn.hidden = true;
      restoreBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        restaurarTodosAppsOcultos();
      });
      $('homeScreen').appendChild(restoreBtn);
    }
  }


  setTimeout(() => {
    prepararBotoesRemoverJiggle();
    aplicarOcultosNaGrade();
  }, 200);


  // v3.6.0: Garantir abertura do Calendário e movimento/remoção confiável de Temperatura, Calendário e Spotify

  // Clique direto no ícone Calendário quando fora do Modo Jiggle abre o app Calendário mesmo se desbloquear primeiro
  document.addEventListener('click', (e) => {
    if (estadoGrade.modoJiggle) return;
    if (e.target.closest('.jiggle-remove-btn')) return;
    const calItem = e.target.closest('.app-item[data-app="calendar"]');
    if (!calItem) return;
    e.preventDefault();
    e.stopPropagation();
    abrirApp('calendar');
  }, true);


  // v4.1.0: Novos papéis de parede e presets visuais
  function montarFuncoesAjustesV42() {
    const win = $('appSettings');
    if (!win || $('v42SettingsTools')) return;
    const alvo = $('setCentralAncora') || win.querySelector('.settings-body, .app-body, div') || win;

    const tools = document.createElement('div');
    tools.id = 'v42SettingsTools';
    tools.className = 'v42-settings-tools';

    const opRow = document.createElement('div');
    opRow.className = 'v42-opacity-row';
    const opLabel = document.createElement('span');
    opLabel.textContent = 'Vidro de Ajustes';
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.id = 'v42OpacitySlider';
    slider.min = '0.15';
    slider.max = '0.80';
    slider.step = '0.01';
    slider.value = String(state.opacidadeAjustes ?? 0.34);
    const pct = document.createElement('strong');
    pct.id = 'v42OpacityPct';
    pct.textContent = `${Math.round((Number(state.opacidadeAjustes ?? 0.34)) * 100)}%`;

    slider.addEventListener('input', () => aplicarOpacidadeAjustes(slider.value, false));
    slider.addEventListener('change', () => aplicarOpacidadeAjustes(slider.value, true));
    opRow.append(opLabel, slider, pct);

    const actions = document.createElement('div');
    actions.className = 'v42-quick-actions';

    const btnResetVisual = document.createElement('button');
    btnResetVisual.type = 'button';
    btnResetVisual.className = 'notes-chip';
    btnResetVisual.textContent = '↺ Padrão Visual';
    btnResetVisual.addEventListener('click', () => {
      som('click');
      // ↺ Padrão Visual: só reseta o preset visual. Não toca em papel de parede nem opacidade do vidro (checklist UX).
      aplicarPresetVisual('padrao', true);
    });

    const btnOpenShortcuts = document.createElement('button');
    btnOpenShortcuts.type = 'button';
    btnOpenShortcuts.className = 'notes-chip';
    btnOpenShortcuts.textContent = '⚡ Abrir Atalhos';
    btnOpenShortcuts.addEventListener('click', () => {
      som('click');
      abrirApp('shortcuts');
    });

    actions.append(btnResetVisual, btnOpenShortcuts);
    tools.append(opRow, actions);
    alvo.append(tools);

    aplicarOpacidadeAjustes(state.opacidadeAjustes ?? 0.34, false);
  }

  const prevAbrirAppV42 = LM.lancador.obterAbrirApp();
  LM.lancador.substituirAbrirApp(function (key) {
    prevAbrirAppV42(key);
    if (key === 'settings') {
      montarFuncoesAjustesV42();
      aplicarOpacidadeAjustes(state.opacidadeAjustes ?? 0.34, false);
      montarAtalhosAjustes();
      setTimeout(montarAtalhosAjustes, 500); // inclui seções injetadas pelos módulos
    }
  });

  setTimeout(() => {
    montarFuncoesAjustesV42();
    montarAtalhosAjustes();
  }, 450);


  // v5.0.0: Widgets na Home, Multitarefa, Perfis por Foco e Backup/Restauração JSON



  // Aplicar perfil de Foco quando o usuário escolhe um modo de Foco
  $$('#ccFocusPills [data-focus-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const modo = btn.dataset.focusMode;
      const perfis = state.perfisFoco || {};
      const perfil = perfis[modo];
      if (perfil) {
        if (perfil.preset && typeof aplicarPresetVisual === 'function') {
          aplicarPresetVisual(perfil.preset, true); // a11y: avisa (ilha) que o Foco trocou o preset
        }
        if (perfil.wallpaper && typeof aplicarPapelExtra === 'function') {
          aplicarPapelExtra(perfil.wallpaper, true);
        }
      }
      atualizarWidgetsHomeV50();
    });
  });

  // Backup / Restauração JSON dentro de Ajustes
  setTimeout(() => {
    atualizarWidgetsHomeV50();
  }, 500);



  // v5.2.0: Pastas interativas, Notificações na Lock Screen, Economia de Bateria e Atalhos de Teclado

  // Atalhos de teclado globais
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if ($('v52FolderModal') && !$('v52FolderModal').hidden) {
        $('v52FolderModal').hidden = true;
        return;
      }
      if ($('v50SwitcherOverlay') && !$('v50SwitcherOverlay').hidden) {
        $('v50SwitcherOverlay').hidden = true;
        return;
      }
      if (estadoGrade.modoJiggle) {
        ativarModoJiggle(false);
        salvarLayoutPaginas();
        som('click');
        return;
      }
      fecharTodosApps();
      controlCenter?.classList.remove('active');
      if ($('appSwitcher')) $('appSwitcher').hidden = true;
      document.querySelectorAll('.app-window.open, .app-window.active').forEach((w) => w.classList.remove('open', 'active'));
      return;
    }
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName || '')) return;
    if (state.unlocked && e.key === 'ArrowRight') {
      irParaPaginaHome(1);
    } else if (state.unlocked && e.key === 'ArrowLeft') {
      irParaPaginaHome(0);
    }
  });

  setTimeout(() => {
    renderPastasNaHome();
    renderNotificacoesLock();
  }, 550);

  // Tamanho da fonte: aplica o salvo (persistido em 'Lumina OS X:tamanhoFonte') e conecta os botões de Ajustes
  aplicarTamanhoFonte(state.tamanhoFonte ?? 'normal', false);
  $$('.fonte-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      som('click');
      aplicarTamanhoFonte(btn.dataset.fonteTam, true);
    });
  });

});
