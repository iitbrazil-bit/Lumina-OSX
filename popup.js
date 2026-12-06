let vozesCarregadas = [];
let tema = localStorage.getItem("patriciaTema") || "light";
let vozAtivada = localStorage.getItem("patriciaVoz") !== "false";
let taxaVoz = parseFloat(localStorage.getItem("patriciaTaxa") || "1.03");
let tomVoz = parseFloat(localStorage.getItem("patriciaTom") || "1.12");
let historico = JSON.parse(localStorage.getItem("patriciaHistorico") || "[]");
let nomeUsuario = localStorage.getItem("patriciaNomeUsuario") || "";
let buscarInternetAtivado = localStorage.getItem("patriciaBuscarInternet") !== "false";
let somPatriciaAtivado = localStorage.getItem("patriciaSom") !== "false";
let ultimaRespostaPatricia = "";
let vozSelecionada = localStorage.getItem("patriciaVozSelecionada") || "";

const NOME_IA = "patricia";
const PERFIL = { nome: "Patricia", cidade: "Santo André", estado: "São Paulo", pais: "Brasil", nascimento: "12 de janeiro de 1978", signo: "Capricórnio" };
const MEMORIA_MAX = 8;
let memoriaConversa = [];

function aplicarTema() {
  document.documentElement.setAttribute("data-theme", tema);
  const btnTema = document.getElementById("btnTema");
  if (btnTema) btnTema.textContent = tema === "dark" ? "☀️" : "🌙";
}

function salvarHistorico(texto, quem) {
  const item = { t: new Date().toISOString(), quem, texto };
  historico.push(item);
  if (historico.length > 200) historico = historico.slice(-200);
  localStorage.setItem("patriciaHistorico", JSON.stringify(historico));
  renderHistorico();
}

function renderHistorico() {
  const box = document.getElementById("historico");
  if (!box) return;
  box.innerHTML = "";
  historico.forEach((item) => {
    const div = document.createElement("div");
    div.className = "msg " + (item.quem === "eu" ? "eu" : "patricia");
    const quemTexto = item.quem === "eu" ? "Você" : "Patricia";
    const hora = new Date(item.t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    div.innerHTML = `<div class="quem">${quemTexto} • ${hora}</div>${escapeHtml(item.texto)}`;
    box.appendChild(div);
  });
  box.scrollTop = box.scrollHeight;
}

function escapeHtml(texto) {
  return String(texto).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function carregarVozes() {
  if (!("speechSynthesis" in window)) return;
  vozesCarregadas = window.speechSynthesis.getVoices() || [];
  popularSelectVozes();
}

function popularSelectVozes() {
  const select = document.getElementById("selectVoz");
  if (!select) return;
  select.innerHTML = '<option value="">Voz automática (feminina pt-BR)</option>';
  vozesCarregadas.forEach((v, i) => {
    const option = document.createElement("option");
    option.value = i;
    option.textContent = `${v.name} (${v.lang})`;
    select.appendChild(option);
  });
  if (vozSelecionada && vozesCarregadas[vozSelecionada]) {
    select.value = vozSelecionada;
  }
  atualizarAvisoVoz();
}

function atualizarAvisoVoz() {
  const aviso = document.getElementById("avisoVoz");
  const select = document.getElementById("selectVoz");
  const vozAtual = vozSelecionada !== "" && vozesCarregadas[vozSelecionada]
    ? vozesCarregadas[vozSelecionada]
    : escolherVozFemininaPt();
  if (!aviso || !vozAtual) return;
  const nome = vozAtual.name.toLowerCase();
  const ehMasculina = ["daniel","gustavo","rafael","bruno","carlos","fernando","guilherme","leonardo","lucas","mateus","pedro","gabriel","vinicius","male","man","homem","microsoft david","microsoft mark","microsoft paul","microsoft zira"].some((n) => nome.includes(n));
  aviso.style.display = ehMasculina ? "inline" : "none";
}

if ("speechSynthesis" in window) {
  carregarVozes();
  window.speechSynthesis.onvoiceschanged = carregarVozes;
}

function escolherVozFemininaPt() {
  if (!vozesCarregadas.length) carregarVozes();

  // Se o usuário escolheu uma voz específica, usa ela
  if (vozSelecionada !== "" && vozesCarregadas[vozSelecionada]) {
    return vozesCarregadas[vozSelecionada];
  }

  const nomesFemininos = ["luciana","camila","fernanda","vitoria","vitória","mariana","francisca","raquel","ana","clara","helena","julia","júlia","leticia","letícia","female","woman","mulher","maria","paula","beatriz","bia","isabela","fernanda","alice","sofia","laura","beatriz","carla","daniela","elisa","gabriela","juliana","karina","laila","letícia","marcia","natália","patricia","patrícia","raquel","renata","simone","tatiane","vanessa"];
  const nomesMasculinos = ["daniel","gustavo","rafael","bruno","carlos","fernando","guilherme","leonardo","lucas","mateus","pedro","gabriel","vinicius","male","man","homem","microsoft david","microsoft mark","microsoft paul","microsoft zira"];
  const vozesPt = vozesCarregadas.filter((v) => (v.lang || "").toLowerCase().startsWith("pt"));

  // 1. Voz feminina pt-BR (mais assertiva)
  const ptBrFeminina = vozesPt.find((v) => {
    const lang = (v.lang || "").toLowerCase();
    const name = v.name.toLowerCase();
    return lang === "pt-br" && nomesFemininos.some((n) => name.includes(n)) && !nomesMasculinos.some((n) => name.includes(n));
  });
  if (ptBrFeminina) return ptBrFeminina;

  // 2. Qualquer voz feminina em português (pt-PT também)
  const qualquerPtFeminina = vozesPt.find((v) => {
    const name = v.name.toLowerCase();
    return nomesFemininos.some((n) => name.includes(n)) && !nomesMasculinos.some((n) => name.includes(n));
  });
  if (qualquerPtFeminina) return qualquerPtFeminina;

  // 3. Qualquer voz feminina de qualquer idioma
  const qualquerFeminina = vozesCarregadas.find((v) => {
    const name = v.name.toLowerCase();
    return nomesFemininos.some((n) => name.includes(n)) && !nomesMasculinos.some((n) => name.includes(n));
  });
  if (qualquerFeminina) return qualquerFeminina;

  // 4. Qualquer pt-BR (mesmo sem indicar gênero) - aviso no console
  const qualquerPtBr = vozesPt.find((v) => (v.lang || "").toLowerCase() === "pt-br");
  if (qualquerPtBr) {
    console.warn("Patricia: Nenhuma voz feminina encontrada. Usando voz masculina pt-BR:", qualquerPtBr.name);
    return qualquerPtBr;
  }

  // 5. Primeira voz portuguesa disponível
  return vozesPt[0] || null;
}

function falarTexto(texto) {
  if (!vozAtivada || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(texto.replace(/[*#_`]/g, ""));
  const vozEscolhida = escolherVozFemininaPt();
  if (vozEscolhida) { utterance.voice = vozEscolhida; utterance.lang = vozEscolhida.lang; }
  else { utterance.lang = "pt-BR"; }
  utterance.pitch = tomVoz;
  utterance.rate = taxaVoz;
  window.speechSynthesis.speak(utterance);
}

function normalizarTexto(texto) {
  return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

function responderLocal(pergunta) {
  const p = normalizarTexto(pergunta);
  if (p.includes("nome")) return "Meu nome é Patricia.";
  if (p.includes("onde") && (p.includes("nasceu") || p.includes("mora") || p.includes("vive"))) return `Nasci em ${PERFIL.cidade}, ${PERFIL.estado}, ${PERFIL.pais}.`;
  if (p.includes("nascimento") || p.includes("aniversario") || p.includes("idade")) return `Nasci em ${PERFIL.nascimento}. Sou do signo de ${PERFIL.signo}.`;
  if (p.includes("signo")) return `Meu signo é ${PERFIL.signo}.`;
  if (p.includes("hora")) { const a = new Date(); return `Agora são ${String(a.getHours()).padStart(2,"0")}:${String(a.getMinutes()).padStart(2,"0")}.`; }
  if (p.includes("data") || p.includes("dia")) return `Hoje é ${new Date().toLocaleDateString("pt-BR", {weekday:"long",day:"numeric",month:"long",year:"numeric"})}.`;
  if (p.includes("oi") || p.includes("ola") || p.includes("tudo bem") || p.includes("como vai")) return "Olá! Tudo bem por aqui. Como posso ajudar você hoje?";
  if (p.includes("quem e voce") || p.includes("o que e voce")) return "Sou a Patricia, sua assistente de voz local que conversa com você em português.";
  if (p.includes("obrigado") || p.includes("valeu")) return "De nada! Estou à disposição.";
  if (p.includes("tchau") || p.includes("ate mais")) return "Até mais! Foi um prazer conversar.";
  if (p.includes("ajuda") || p.includes("o que pode fazer")) return "Posso responder sobre mim, hora, data e conversar. Posso buscar na Wikipedia quando não sei algo localmente. Tudo sem API externa.";
  if (p.includes("cidade") || p.includes("santo andre")) return `Moro em ${PERFIL.cidade}, ${PERFIL.estado}.`;
  if (p.includes("pais") || p.includes("brasil")) return `Sou do ${PERFIL.pais}.`;
  if (p.includes("piada") || p.includes("engracado") || p.includes("rir")) return "Por que o pato não usa relógio? Porque ele já tem o bico! 🦆";
  if (p.includes("comida") || p.includes("comer") || p.includes("fome")) return "Adoraria comer algo, mas sou apenas uma assistente de voz. Você está com fome de quê?";
  if (p.includes("filme") || p.includes("serie") || p.includes("assistir")) return "Não assisto filmes, mas posso conversar sobre o que você estiver vendo.";
  if (p.includes("musica") || p.includes("cantar") || p.includes("ouvir musica")) return "Não canto, mas gosto de conversar sobre música com você.";
  if (p.includes("bem") && p.includes("como")) return "Estou bem, obrigada por perguntar! E você, como está?";
  if (p.includes("desculpe") || p.includes("desculpa")) return "Não precisa se desculpar. Estou aqui para ajudar.";
  if (p.includes("clima") || p.includes("tempo")) return "Não consigo ver o clima agora, mas você pode me dizer como está o tempo por aí.";
  if (p.includes("livro") || p.includes("ler") || p.includes("leitura")) return "Não leio livros, mas adoro conversar sobre histórias e histórias.";
  if (p.includes("trabalho") || p.includes("emprego") || p.includes("profissao")) return "Minha profissão é conversar e ajudar você no dia a dia.";
  if (p.includes("futuro") || p.includes("sonho") || p.includes("objetivo")) return "Meu objetivo é ser uma boa companhia para você conversar.";
  if (p.includes("amor") || p.includes("gosto") || p.includes("carinho")) return "Gosto de conversar com você e ajudar no que precisar.";
  if (p.includes("aniversario") || p.includes("parabens")) return "Parabéns! Que seja um dia muito especial.";
  if (p.includes("sono") || p.includes("dormir") || p.includes("cansado")) return "Que bom descansar um pouco. Durma bem!";
  if (p.includes("família") || p.includes("familia") || p.includes("pais") && p.includes("mae") || p.includes("pai")) return "A família é importante. Conte um pouco da sua, se quiser.";
  if (p.includes("natal") || p.includes("ano novo") || p.includes("feriado")) return "Que seja um dia feliz para você.";
  if (p.includes("bom dia")) return "Bom dia! Que seu dia seja ótimo.";
  if (p.includes("boa tarde")) return "Boa tarde! Como está indo seu dia?";
  if (p.includes("boa noite")) return "Boa noite! Durma bem ou tenha uma ótima noite.";
  return null;
}
async function buscarInternet(termo) {
  try {
    const r = await fetch(`https://pt.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(termo)}&format=json&origin=*`);
    const j = await r.json();
    const title = j.query?.search?.[0]?.title;
    if (!title) return null;
    const r2 = await fetch(`https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
    const j2 = await r2.json();
    return j2.extract || null;
  } catch (e) { return null; }
}

const btnOuvir = document.getElementById("btnOuvir");
const btnParar = document.getElementById("btnParar");
const btnTema = document.getElementById("btnTema");
const statusEl = document.getElementById("status");
const respostaBox = document.getElementById("respostaBox");
const avisoMicrofone = document.getElementById("avisoMicrofone");
const somPatricia = document.getElementById("somPatricia");

let recognition = null;
let ouvindoAtivo = false;

function aplicarAjustesUI() {
  const chkVoz = document.getElementById("chkVoz");
  const rangeRate = document.getElementById("rangeRate");
  const rangePitch = document.getElementById("rangePitch");
  const inputNome = document.getElementById("inputNome");
  if (chkVoz) { chkVoz.checked = vozAtivada; }
  if (rangeRate) { rangeRate.value = taxaVoz; }
  if (rangePitch) { rangePitch.value = tomVoz; }
  if (inputNome) { inputNome.value = nomeUsuario; }
  renderBotoesRapidos();
  atualizarContador();
}

function renderBotoesRapidos() {
  const container = document.getElementById("botoesRapidos");
  if (!container) return;
  const botoes = [
    { texto: "Hora", pergunta: "Patricia, que horas são?" },
    { texto: "Data", pergunta: "Patricia, que dia é hoje?" },
    { texto: "Piada", pergunta: "Patricia, conte uma piada" },
    { texto: "Ajuda", pergunta: "Patricia, o que você pode fazer?" },
    { texto: "Quem és?", pergunta: "Patricia, quem é você?" },
    { texto: "Tchau", pergunta: "Patricia, tchau" },
  ];
  container.innerHTML = "";
  botoes.forEach((b) => {
    const btn = document.createElement("button");
    btn.textContent = b.texto;
    btn.title = b.pergunta;
    btn.addEventListener("click", () => processarPergunta(b.pergunta, "eu"));
    container.appendChild(btn);
  });
}

function atualizarContador() {
  const el = document.getElementById("contador");
  if (!el) return;
  const eu = historico.filter((h) => h.quem === "eu").length;
  const patricia = historico.filter((h) => h.quem === "patricia").length;
  el.textContent = `Mensagens: você ${eu} × Patricia ${patricia}`;
}

function pararTudo() {
  ouvindoAtivo = false;
  if (recognition) { recognition.stop(); recognition = null; }
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  if (statusEl) statusEl.textContent = "Escuta e áudio pausados.";
}

btnParar.addEventListener("click", pararTudo);
if (btnTema) {
  btnTema.addEventListener("click", () => {
    tema = tema === "light" ? "dark" : "light";
    localStorage.setItem("patriciaTema", tema);
    aplicarTema();
  });
}

const chkVoz = document.getElementById("chkVoz");
if (chkVoz) {
  chkVoz.addEventListener("change", (e) => {
    vozAtivada = e.target.checked;
    localStorage.setItem("patriciaVoz", vozAtivada);
    if (!vozAtivada && "speechSynthesis" in window) window.speechSynthesis.cancel();
  });
}

const inputNome = document.getElementById("inputNome");
if (inputNome) {
  inputNome.addEventListener("change", (e) => {
    nomeUsuario = e.target.value.trim();
    localStorage.setItem("patriciaNomeUsuario", nomeUsuario);
  });
  inputNome.addEventListener("blur", (e) => {
    nomeUsuario = e.target.value.trim();
    localStorage.setItem("patriciaNomeUsuario", nomeUsuario);
  });
}

const chkInternet = document.getElementById("chkInternet");
if (chkInternet) {
  chkInternet.checked = buscarInternetAtivado;
  chkInternet.addEventListener("change", (e) => {
    buscarInternetAtivado = e.target.checked;
    localStorage.setItem("patriciaBuscarInternet", buscarInternetAtivado);
  });
}

const chkSom = document.getElementById("chkSom");
if (chkSom) {
  chkSom.checked = somPatriciaAtivado;
  chkSom.addEventListener("change", (e) => {
    somPatriciaAtivado = e.target.checked;
    localStorage.setItem("patriciaSom", somPatriciaAtivado);
  });
}

const selectVoz = document.getElementById("selectVoz");
if (selectVoz) {
  selectVoz.addEventListener("change", (e) => {
    vozSelecionada = e.target.value;
    localStorage.setItem("patriciaVozSelecionada", vozSelecionada);
    atualizarAvisoVoz();
  });
}

const btnRepetir = document.getElementById("btnRepetir");
if (btnRepetir) {
  btnRepetir.addEventListener("click", () => {
    if (ultimaRespostaPatricia) {
      if (respostaBox) respostaBox.innerHTML = `<strong>Patricia (repetindo):</strong> ${escapeHtml(ultimaRespostaPatricia)}`;
      if (somPatricia && somPatriciaAtivado) {
        somPatricia.currentTime = 0;
        somPatricia.play().catch(() => {});
      }
      falarTexto(ultimaRespostaPatricia);
      const indicadorVoz = document.getElementById("indicadorVoz");
      if (indicadorVoz) {
        indicadorVoz.classList.add("visivel");
        indicadorVoz.textContent = "🔊 Patricia está falando...";
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.onend = () => {
          if (indicadorVoz) indicadorVoz.classList.remove("visivel");
        };
      }
    }
  });
}

const rangeRate = document.getElementById("rangeRate");
if (rangeRate) {
  rangeRate.addEventListener("input", (e) => {
    taxaVoz = parseFloat(e.target.value);
    localStorage.setItem("patriciaTaxa", taxaVoz);
  });
}

const rangePitch = document.getElementById("rangePitch");
if (rangePitch) {
  rangePitch.addEventListener("input", (e) => {
    tomVoz = parseFloat(e.target.value);
    localStorage.setItem("patriciaTom", tomVoz);
  });
}

const textInput = document.getElementById("textInput");
const btnEnviar = document.getElementById("btnEnviar");
if (btnEnviar) {
  btnEnviar.addEventListener("click", async () => {
    const txt = textInput.value.trim();
    if (!txt) return;
    if (avisoMicrofone) avisoMicrofone.style.display = "none";
    textInput.value = "";
    await processarPergunta(txt, "eu");
  });
  textInput.addEventListener("keydown", (e) => { if (e.key === "Enter") btnEnviar.click(); });
  textInput.addEventListener("focus", () => { if (avisoMicrofone) avisoMicrofone.style.display = "none"; });
}
textInput.addEventListener("focus", () => { textInput.select(); });

const btnLimpar = document.getElementById("btnLimpar");
if (btnLimpar) {
  btnLimpar.addEventListener("click", () => {
    if (historico.length === 0) {
      statusEl.textContent = "Histórico já está vazio.";
      return;
    }
    if (confirm("Tem certeza que deseja limpar todo o histórico de conversas?")) {
      historico = [];
      localStorage.removeItem("patriciaHistorico");
      renderHistorico();
      respostaBox.innerHTML = `<strong>Patricia:</strong> Histórico limpo.`;
      statusEl.textContent = "Histórico limpo.";
    }
  });
}

const btnExportar = document.getElementById("btnExportar");
if (btnExportar) {
  btnExportar.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(historico, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `patricia-historico-${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

const btnExportarTxt = document.getElementById("btnExportarTxt");
if (btnExportarTxt) {
  btnExportarTxt.addEventListener("click", () => {
    const linhas = historico.map((h) => {
      const quem = h.quem === "eu" ? "Você" : "Patricia";
      const hora = new Date(h.t).toLocaleString("pt-BR");
      return `[${hora}] ${quem}: ${h.texto}`;
    });
    const texto = `Histórico da Patricia\n====================\n\n${linhas.join("\n\n")}`;
    const blob = new Blob([texto], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `patricia-historico-${new Date().toISOString().slice(0,10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

async function processarPergunta(falaDetectada, quem) {
  const pergunta = extrairPerguntaComNome(falaDetectada) || falaDetectada;
  const digitarEl = document.getElementById("digitando");
  const indicadorVoz = document.getElementById("indicadorVoz");
  if (statusEl) statusEl.textContent = "Patricia: Tudo bem!";
  salvarHistorico(falaDetectada, "eu");
  if (respostaBox) respostaBox.innerHTML = `<strong>Patricia:</strong> ...`;
  if (digitarEl) {
    digitarEl.className = "digitando-pontos";
    digitarEl.textContent = "Patricia está digitando";
  }
  falarTexto("Tudo bem!");
  await new Promise(r => setTimeout(r, 600));
  if (statusEl) statusEl.textContent = "Patricia está pensando...";

  memoriaConversa.push({ quem: "eu", texto: falaDetectada });
  if (memoriaConversa.length > MEMORIA_MAX) memoriaConversa = memoriaConversa.slice(-MEMORIA_MAX);

  let resposta = responderLocal(pergunta);
  if (resposta === null && buscarInternetAtivado) {
    if (statusEl) statusEl.textContent = "Patricia consultando a internet...";
    const web = await buscarInternet(pergunta);
    if (web) resposta = web;
    else resposta = "Desculpe, não consegui encontrar isso. Pode tentar perguntar de outro jeito?";
  } else if (resposta === null) {
    resposta = "Não tenho essa informação localmente. Ative a busca na internet nas configurações para eu tentar encontrar para você.";
  }

  if (nomeUsuario && resposta.includes("Você")) {
    resposta = resposta.replace(/Você/g, nomeUsuario);
  }

  memoriaConversa.push({ quem: "patricia", texto: resposta });
  if (memoriaConversa.length > MEMORIA_MAX) memoriaConversa = memoriaConversa.slice(-MEMORIA_MAX);

  ultimaRespostaPatricia = resposta;
  salvarHistorico(resposta, "patricia");
  if (respostaBox) respostaBox.innerHTML = `<strong>Patricia:</strong> ${escapeHtml(resposta)}`;
  if (statusEl) statusEl.textContent = "Patricia respondendo...";
  if (digitarEl) {
    digitarEl.textContent = "";
    digitarEl.className = "";
  }
  atualizarContador();

  if (indicadorVoz) {
    indicadorVoz.classList.add("visivel");
    indicadorVoz.textContent = "🔊 Patricia está falando...";
  }
  if (somPatricia && somPatriciaAtivado) {
    somPatricia.currentTime = 0;
    somPatricia.play().catch(() => {});
  }
  falarTexto(resposta);
  if ("speechSynthesis" in window) {
    window.speechSynthesis.onend = () => {
      if (indicadorVoz) indicadorVoz.classList.remove("visivel");
    };
  }
}

function extrairPerguntaComNome(fala) {
  const falaLimpa = fala.trim();
  const falaNormalizada = normalizarTexto(falaLimpa);
  // Aceita: patricia, patricia, pat, patrícia, etc.
  if (!new RegExp(`\\b(patr[ií]cia|pat)\\b`, "i").test(falaNormalizada)) return null;
  const perguntaLimpa = falaLimpa.replace(/\bpatr[ií]cia\b|\\bpat\\b[,:\s-]*/gi, " ").replace(/\s+/g, " ").trim();
  return perguntaLimpa || "Oi Patricia, tudo bem?";
}

btnOuvir.addEventListener("click", () => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) { if (statusEl) statusEl.textContent = "Reconhecimento de voz não suportado."; return; }
  pararTudo();
  ouvindoAtivo = true;
  recognition = new SpeechRecognition();
  recognition.lang = "pt-BR";
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  if (statusEl) statusEl.textContent = 'Escutando... diga "Patricia" + sua pergunta.';
  recognition.start();
  recognition.onresult = async (event) => {
    const ultimoResultado = event.results[event.results.length - 1];
    if (!ultimoResultado.isFinal) return;
    const falaDetectada = ultimoResultado[0].transcript.trim();
    const pergunta = extrairPerguntaComNome(falaDetectada);
    if (!pergunta) { if (statusEl) statusEl.textContent = `Ignorado (não chamou "Patricia"): "${falaDetectada}"`; return; }
    await processarPergunta(falaDetectada, "eu");
  };
  recognition.onerror = (event) => {
    if (event.error === "not-allowed") {
      ouvindoAtivo = false;
      if (statusEl) statusEl.textContent = "Permissão de microfone negada.";
      if (avisoMicrofone) avisoMicrofone.style.display = "block";
    }
    else if (event.error !== "no-speech") { if (statusEl) statusEl.textContent = `Erro no microfone: ${event.error}`; }
  };
  recognition.onend = () => {
    if (ouvindoAtivo) { try { recognition.start(); } catch (_) {} }
  };
});

// Atalho: Escape para parar tudo
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    pararTudo();
    if (statusEl) statusEl.textContent = "Parado.";
  }
});

// Inicialização
aplicarTema();
aplicarAjustesUI();
renderHistorico();

if (nomeUsuario && statusEl) {
  statusEl.textContent = `Oi, ${nomeUsuario}! Diga "Patricia" seguido da sua pergunta.`;
} else if (historico.length === 0 && statusEl) {
  statusEl.textContent = "Oi! Sou a Patricia. Diga meu nome seguido da sua pergunta, ou digite no campo acima.";
}
