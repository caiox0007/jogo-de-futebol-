"use strict";

/* =========================================================
   CHUTE PROGRAMADO — lógica do jogo
   Contrato: vrgame:ready no load / vrgame:finish no final
   ========================================================= */

const TOTAL_COBRANCAS = 8;
const TEMPO_PARTIDA = 180;   // segundos
const REF_ALTURA = 390;      // altura de referência do estádio (px, desktop)

/* Converte px da referência em % — assim o chute fica proporcional
   em qualquer altura de estádio (390px no desktop, 340px no celular). */
const pct = (px) => `${((px / REF_ALTURA) * 100).toFixed(2)}%`;

const CHAVE_TEMA = "chute-programado:tema";
const CHAVE_RECORDE = "chute-programado:recorde";

/* ---------- Elementos ---------- */
const el = (id) => document.getElementById(id);

const telaInicio = el("tela-inicio");
const telaJogo = el("tela-jogo");
const telaFim = el("tela-fim");

const textoRodada = el("texto-rodada");
const textoPontos = el("texto-pontos");
const textoTempo = el("texto-tempo");
const dicaRapida = el("dica-rapida");

const goleiroEl = el("goleiro");
const cobradorEl = el("cobrador");
const bolaEl = el("bola");
const sombraBolaEl = el("sombra-bola");
const miraEl = el("mira-alvo");
const redeEl = el("rede");

const barraForcaNivel = el("barra-forca-nivel");
const ponteiroForca = el("ponteiro-forca");
const forcaValorEl = el("forca-valor");
const barraForca = el("barra-forca");

const caixaFeedback = el("caixa-feedback");
const tituloFeedback = el("titulo-feedback");
const textoFeedback = el("texto-feedback");

const btnIniciar = el("btn-iniciar");
const btnChutar = el("btn-chutar");
const btnProxima = el("btn-proxima");
const btnReiniciar = el("btn-reiniciar");
const btnTema = el("btn-tema");

/* ---------- Estado ---------- */
const jogo = {
  rodada: 0,
  pontos: 0,
  fase: "inativa",        // inativa | mira | forca | animando | resultado
  finalizado: false,
  posMira: 50,
  dirMira: 1,
  forca: 0,
  fimEm: 0,               // timestamp (performance.now) do fim do tempo
  restanteAoPausar: 0,
  pausado: false,
  finalizarDepois: null,  // se o tempo acabar no meio da animação
  timeouts: [],
};

let cronometroId = null;
let rafId = null;
let ultimoTs = 0;

/* =========================================================
   UTILITÁRIOS
   ========================================================= */

/* setTimeout rastreável: garante que nada dispara depois do fim do jogo. */
function agendar(fn, ms) {
  const id = setTimeout(() => {
    jogo.timeouts = jogo.timeouts.filter((t) => t !== id);
    fn();
  }, ms);
  jogo.timeouts.push(id);
  return id;
}

function limparTimeouts() {
  jogo.timeouts.forEach(clearTimeout);
  jogo.timeouts = [];
}

function formatarTempo(segundos) {
  const s = Math.max(0, segundos);
  const min = Math.floor(s / 60);
  const seg = s % 60;
  return `${String(min).padStart(2, "0")}:${String(seg).padStart(2, "0")}`;
}

/* Avisa o portal da altura real — debounced, para não forçar layout a cada evento. */
let alturaPendente = false;
function notificarAlturaPortal() {
  if (alturaPendente) return;
  alturaPendente = true;
  requestAnimationFrame(() => {
    alturaPendente = false;
    window.parent.postMessage(
      { type: "vrgame:resize", height: document.documentElement.scrollHeight },
      "*"
    );
  });
}

/* =========================================================
   TEMA
   ========================================================= */

function aplicarTema(tema) {
  const claro = tema === "light" || tema === "claro";
  document.body.classList.toggle("tema-claro", claro);
  btnTema.setAttribute("aria-pressed", String(claro));
  notificarAlturaPortal();
}

btnTema.addEventListener("click", () => {
  const claro = !document.body.classList.contains("tema-claro");
  aplicarTema(claro ? "claro" : "escuro");
  try {
    localStorage.setItem(CHAVE_TEMA, claro ? "claro" : "escuro");
  } catch (_) {}
});

/* =========================================================
   LOOP PRINCIPAL — baseado em delta time
   (antes, mira e força andavam por frame: em tela de 144Hz
    o jogo ficava 2,4x mais rápido que em 60Hz)
   ========================================================= */

function loop(ts) {
  rafId = requestAnimationFrame(loop);
  if (!ultimoTs) ultimoTs = ts;
  const dt = Math.min((ts - ultimoTs) / 1000, 0.05); // trava em 50ms
  ultimoTs = ts;

  if (jogo.pausado) return;

  if (jogo.fase === "mira") atualizarMira(dt);
  else if (jogo.fase === "forca") atualizarForca(dt);
}

/* ---------- Mira horizontal ---------- */
function atualizarMira(dt) {
  const velocidade = 69 + jogo.rodada * 6; // % por segundo
  jogo.posMira += jogo.dirMira * velocidade * dt;

  if (jogo.posMira >= 92) {
    jogo.posMira = 92;
    jogo.dirMira = -1;
  } else if (jogo.posMira <= 8) {
    jogo.posMira = 8;
    jogo.dirMira = 1;
  }

  miraEl.style.left = `${jogo.posMira}%`;
}

function iniciarMira() {
  jogo.posMira = 50;
  jogo.dirMira = Math.random() > 0.5 ? 1 : -1;
  jogo.fase = "mira";
  miraEl.style.left = "50%";
  miraEl.classList.remove("oculto", "travada");
}

/* ---------- Força ---------- */
function atualizarVisualForca() {
  const valor = Math.round(jogo.forca);
  barraForcaNivel.style.height = `${valor}%`;
  ponteiroForca.style.bottom = `${valor}%`;
  forcaValorEl.textContent = `${valor}%`;
  if (barraForca) {
    barraForca.setAttribute("aria-valuenow", String(valor));
    barraForca.setAttribute("aria-valuetext", `${valor} por cento`);
  }
}

function atualizarForca(dt) {
  const velocidade = 111 + jogo.rodada * 7; // % por segundo
  jogo.forca = Math.min(100, jogo.forca + velocidade * dt);
  atualizarVisualForca();

  if (jogo.forca >= 100) soltarEDispararChute();
}

function comecarCarregarForca() {
  if (jogo.fase !== "mira") return;

  miraEl.classList.add("travada");
  jogo.forca = 5;
  jogo.fase = "forca";
  atualizarVisualForca();

  cobradorEl.style.left = "39%";
  cobradorEl.style.bottom = "14px";

  dicaRapida.innerHTML =
    "Carregando força... <strong>SOLTE <kbd>ESPAÇO</kbd> PARA CHUTAR!</strong>";
  btnChutar.textContent = "⚡ SOLTE PARA CHUTAR!";
  btnChutar.classList.add("btn-forca-estilo");
}

/* =========================================================
   CENÁRIO
   ========================================================= */

function resetarCenario() {
  bolaEl.style.bottom = pct(34);
  bolaEl.style.left = "50%";
  bolaEl.style.transform = "translateX(-50%) scale(1) rotate(0deg)";

  sombraBolaEl.style.bottom = pct(31);
  sombraBolaEl.style.left = "50%";
  sombraBolaEl.style.transform = "translateX(-50%) scale(1)";

  cobradorEl.style.left = "34%";
  cobradorEl.style.bottom = "10px";
  cobradorEl.classList.remove("chutando");

  goleiroEl.style.left = "50%";
  goleiroEl.style.bottom = "2px";
  goleiroEl.classList.remove("pulando-esq", "pulando-dir", "pulando-meio");

  redeEl.classList.remove("balanco");

  jogo.forca = 0;
  atualizarVisualForca();
}

function carregarRodada() {
  textoRodada.textContent = `${jogo.rodada + 1}/${TOTAL_COBRANCAS}`;
  textoPontos.textContent = jogo.pontos;
  dicaRapida.innerHTML =
    "Segure <kbd>ESPAÇO</kbd> na direção certa para carregar a força e solte para chutar!";

  caixaFeedback.classList.add("oculto");
  caixaFeedback.classList.remove("acerto", "erro");

  btnChutar.disabled = false;
  btnChutar.textContent = "⚽ SEGURE ESPAÇO PARA CHUTAR";
  btnChutar.classList.remove("oculto", "btn-forca-estilo");
  btnProxima.classList.add("oculto");

  resetarCenario();
  iniciarMira();
  notificarAlturaPortal();
}

/* =========================================================
   REGRA DO CHUTE
   ========================================================= */

function avaliarChute(posicaoX, forca) {
  const foraDaLateral = posicaoX < 15 || posicaoX > 85;
  const isolouPorCima = forca > 78;
  const chuteFraco = forca < 30;

  let cantoChute = "meio";
  if (posicaoX < 42) cantoChute = "esquerda";
  else if (posicaoX > 58) cantoChute = "direita";

  const cantos = ["esquerda", "meio", "direita"];
  const cantoGoleiro = cantos[Math.floor(Math.random() * cantos.length)];

  if (foraDaLateral) return { status: "fora-lado", cantoChute, cantoGoleiro };
  if (isolouPorCima) return { status: "fora-cima", cantoChute, cantoGoleiro };
  if (chuteFraco) return { status: "defesa-fraca", cantoChute, cantoGoleiro: cantoChute };

  /* Acertar o canto extremo vence o goleiro mesmo se ele adivinhar o lado:
     é isso que faz a mira precisa valer a pena. */
  const noCanto = posicaoX < 26 || posicaoX > 74;
  const goleiroChegou = cantoChute === cantoGoleiro && !(noCanto && cantoChute !== "meio");

  if (goleiroChegou) return { status: "defesa", cantoChute, cantoGoleiro };
  return { status: "gol", cantoChute, cantoGoleiro };
}

/* =========================================================
   ANIMAÇÃO DO CHUTE
   ========================================================= */

function animarChute(resultado, posicaoX, forca, aoTerminar) {
  jogo.fase = "animando";
  cobradorEl.style.left = "43%";
  cobradorEl.style.bottom = "18px";

  agendar(() => {
    cobradorEl.classList.add("chutando");

    if (resultado.cantoGoleiro === "esquerda") {
      goleiroEl.style.left = "18%";
      goleiroEl.classList.add("pulando-esq");
    } else if (resultado.cantoGoleiro === "direita") {
      goleiroEl.style.left = "82%";
      goleiroEl.classList.add("pulando-dir");
    } else {
      goleiroEl.style.left = "50%";
      goleiroEl.classList.add("pulando-meio");
    }

    bolaEl.style.left = `${posicaoX}%`;
    sombraBolaEl.style.left = `${posicaoX}%`;

    const alturaNoGol = 278 + Math.round((forca / 100) * 32);

    if (resultado.status === "fora-cima") {
      bolaEl.style.bottom = pct(378);
      bolaEl.style.transform = "translateX(-50%) scale(0.38) rotate(540deg)";
      sombraBolaEl.style.bottom = pct(350);
      sombraBolaEl.style.transform = "translateX(-50%) scale(0.35)";
    } else if (resultado.status === "fora-lado") {
      bolaEl.style.bottom = pct(355);
      bolaEl.style.transform = "translateX(-50%) scale(0.42) rotate(360deg)";
      sombraBolaEl.style.bottom = pct(345);
      sombraBolaEl.style.transform = "translateX(-50%) scale(0.4)";
    } else if (resultado.status === "defesa" || resultado.status === "defesa-fraca") {
      bolaEl.style.bottom = pct(274);
      bolaEl.style.transform = "translateX(-50%) scale(0.56) rotate(240deg)";
      sombraBolaEl.style.bottom = pct(264);
      sombraBolaEl.style.transform = "translateX(-50%) scale(0.5)";
    } else {
      bolaEl.style.bottom = pct(alturaNoGol);
      bolaEl.style.transform = "translateX(-50%) scale(0.52) rotate(360deg)";
      sombraBolaEl.style.bottom = pct(286);
      sombraBolaEl.style.transform = "translateX(-50%) scale(0.5)";
      agendar(() => redeEl.classList.add("balanco"), 320);
    }

    agendar(aoTerminar, 560);
  }, 180);
}

function soltarEDispararChute() {
  if (jogo.fase !== "forca") return;

  jogo.fase = "animando";
  btnChutar.disabled = true;

  const resultado = avaliarChute(jogo.posMira, jogo.forca);
  const forcaFinal = jogo.forca;

  animarChute(resultado, jogo.posMira, forcaFinal, () => {
    jogo.fase = "resultado";
    btnChutar.classList.add("oculto");
    miraEl.classList.add("oculto");

    caixaFeedback.classList.remove("acerto", "erro");

    if (resultado.status === "gol") {
      jogo.pontos++;
      textoPontos.textContent = jogo.pontos;
      caixaFeedback.classList.add("acerto");
      tituloFeedback.textContent = "⚽ GOOOOOL!";
      textoFeedback.textContent = `Chute perfeito com ${Math.round(forcaFinal)}% de força! No fundo da rede!`;
    } else if (resultado.status === "defesa-fraca") {
      caixaFeedback.classList.add("erro");
      tituloFeedback.textContent = "🧤 CHUTE FRACO!";
      textoFeedback.textContent = `Só ${Math.round(forcaFinal)}% de força — a bola foi devagar e o goleiro encaixou!`;
    } else if (resultado.status === "defesa") {
      caixaFeedback.classList.add("erro");
      tituloFeedback.textContent = "🧤 DEFENDEU!";
      textoFeedback.textContent = "O goleiro acertou o canto e fez uma grande defesa!";
    } else if (resultado.status === "fora-cima") {
      caixaFeedback.classList.add("erro");
      tituloFeedback.textContent = "🚀 ISOLOU POR CIMA!";
      textoFeedback.textContent = `Força no máximo (${Math.round(forcaFinal)}%)! A bola subiu demais e passou por cima do travessão!`;
    } else {
      caixaFeedback.classList.add("erro");
      tituloFeedback.textContent = "❌ PRA FORA!";
      textoFeedback.textContent = "A mira ficou fora da trave e a bola passou raspando!";
    }

    caixaFeedback.classList.remove("oculto");

    /* O tempo pode ter acabado durante a animação: encerra agora,
       sem deixar o jogador preso no botão "próxima". */
    if (jogo.finalizarDepois) {
      finalizarJogo(jogo.finalizarDepois);
      return;
    }

    dicaRapida.innerHTML = "Aperte <kbd>ESPAÇO</kbd> ou clique abaixo para continuar:";
    btnProxima.textContent =
      jogo.rodada < TOTAL_COBRANCAS - 1
        ? "PRÓXIMA COBRANÇA (ESPAÇO) ➡️"
        : "VER RESULTADO (ESPAÇO) 🏆";
    btnProxima.classList.remove("oculto");
    notificarAlturaPortal();
  });
}

function avancarRodada() {
  if (jogo.fase !== "resultado") return;

  if (jogo.rodada < TOTAL_COBRANCAS - 1) {
    jogo.rodada++;
    carregarRodada();
  } else {
    finalizarJogo("fim");
  }
}

/* =========================================================
   TEMPO
   ========================================================= */

function atualizarTempo() {
  if (jogo.finalizado || jogo.pausado) return;

  const restante = Math.max(0, Math.ceil((jogo.fimEm - performance.now()) / 1000));
  textoTempo.textContent = formatarTempo(restante);

  if (restante <= 0) finalizarJogo("tempo");
}

function iniciarCronometro() {
  clearInterval(cronometroId);
  jogo.fimEm = performance.now() + TEMPO_PARTIDA * 1000;
  textoTempo.textContent = formatarTempo(TEMPO_PARTIDA);
  cronometroId = setInterval(atualizarTempo, 200);
}

function pausarJogo() {
  if (jogo.pausado || jogo.finalizado) return;
  jogo.pausado = true;
  jogo.restanteAoPausar = jogo.fimEm - performance.now();
}

function retomarJogo() {
  if (!jogo.pausado) return;
  jogo.pausado = false;
  jogo.fimEm = performance.now() + jogo.restanteAoPausar;
  ultimoTs = 0; // evita um dt gigante no próximo frame
}

/* =========================================================
   PARTIDA
   ========================================================= */

function comecarPartida() {
  limparTimeouts();
  clearInterval(cronometroId);

  jogo.rodada = 0;
  jogo.pontos = 0;
  jogo.finalizado = false;
  jogo.finalizarDepois = null;
  jogo.pausado = false;
  jogo.fase = "inativa";

  telaInicio.classList.add("oculto");
  telaFim.classList.add("oculto");
  telaJogo.classList.remove("oculto");

  iniciarCronometro();
  carregarRodada();
  notificarAlturaPortal();
}

function finalizarJogo(motivo) {
  if (jogo.finalizado) return;

  /* Não corta a animação do chute no meio. */
  if (jogo.fase === "animando") {
    jogo.finalizarDepois = motivo;
    return;
  }

  jogo.finalizado = true;
  jogo.fase = "inativa";
  clearInterval(cronometroId);
  limparTimeouts();

  telaJogo.classList.add("oculto");
  telaFim.classList.remove("oculto");

  const tituloFim = el("titulo-fim");
  const resultadoGols = el("resultado-gols");
  const mensagemFinal = el("mensagem-final");
  const trofeuFinal = el("trofeu-final");
  const recordeFinal = el("recorde-final");

  tituloFim.textContent =
    motivo === "tempo" ? "⏰ Tempo esgotado!" : "Fim das 8 cobranças!";
  resultadoGols.textContent = jogo.pontos;

  if (jogo.pontos >= 6) {
    trofeuFinal.textContent = "🏆";
    mensagemFinal.textContent = "Artilheiro da noite! Você calibrou mira e força com perfeição!";
  } else if (jogo.pontos >= 3) {
    trofeuFinal.textContent = "🥈";
    mensagemFinal.textContent = "Bom jogo! Você mandou bem nas cobranças.";
  } else {
    trofeuFinal.textContent = "⚽";
    mensagemFinal.textContent = "Treine segurar e soltar o ESPAÇO no tempo certo para fazer mais gols!";
  }

  /* Recorde local (nada sai do navegador). */
  let recorde = 0;
  try {
    recorde = Number(localStorage.getItem(CHAVE_RECORDE) || 0);
    if (jogo.pontos > recorde) {
      recorde = jogo.pontos;
      localStorage.setItem(CHAVE_RECORDE, String(recorde));
    }
  } catch (_) {}
  if (recordeFinal) {
    recordeFinal.textContent = `Recorde: ${recorde}/${TOTAL_COBRANCAS}`;
  }

  window.parent.postMessage(
    {
      type: "vrgame:finish",
      score: jogo.pontos,
      maxScore: TOTAL_COBRANCAS,
      timeMs: TEMPO_PARTIDA * 1000 - Math.max(0, jogo.fimEm - performance.now()),
      detail: { jogo: "chute-programado" },
    },
    "*"
  );

  notificarAlturaPortal();
}

/* =========================================================
   ENTRADA
   ========================================================= */

function aoPressionarChute() {
  if (jogo.fase === "mira") comecarCarregarForca();
}

function aoSoltarChute() {
  if (jogo.fase === "forca") soltarEDispararChute();
}

btnChutar.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  aoPressionarChute();
});

/* pointerup no window cobre o caso de soltar fora do botão. */
window.addEventListener("pointerup", aoSoltarChute);

/* Se o navegador cancelar o gesto (rolagem, chamada, troca de app),
   o chute é disparado em vez de a barra encher até 100% sozinha. */
window.addEventListener("pointercancel", aoSoltarChute);

/* Alt+Tab / trocar de aba com o espaço pressionado. */
window.addEventListener("blur", aoSoltarChute);

btnProxima.addEventListener("click", avancarRodada);

window.addEventListener("keydown", (event) => {
  const espaco = event.code === "Space" || event.key === " " || event.key === "Enter";
  if (!espaco) return;

  event.preventDefault();
  if (event.repeat) return;

  if (!telaInicio.classList.contains("oculto")) {
    comecarPartida();
  } else if (!telaJogo.classList.contains("oculto")) {
    if (jogo.fase === "mira") comecarCarregarForca();
    else if (jogo.fase === "resultado") avancarRodada();
  } else if (!telaFim.classList.contains("oculto")) {
    comecarPartida();
  }
});

window.addEventListener("keyup", (event) => {
  const espaco = event.code === "Space" || event.key === " ";
  if (!espaco) return;
  event.preventDefault();
  aoSoltarChute();
});

btnIniciar.addEventListener("click", comecarPartida);
btnReiniciar.addEventListener("click", comecarPartida);

document.addEventListener("visibilitychange", () => {
  if (document.hidden) pausarJogo();
  else retomarJogo();
});

window.addEventListener("message", (event) => {
  const dados = event.data;
  if (!dados || typeof dados !== "object") return;

  if (dados.type === "vrgame:theme") aplicarTema(dados.theme);

  if (dados.type === "vrgame:fullscreen") {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  }
});

window.addEventListener("resize", notificarAlturaPortal);

/* =========================================================
   INICIALIZAÇÃO
   ========================================================= */

(function iniciar() {
  let temaSalvo = null;
  try {
    temaSalvo = localStorage.getItem(CHAVE_TEMA);
  } catch (_) {}

  if (temaSalvo) {
    aplicarTema(temaSalvo);
  } else if (window.matchMedia("(prefers-color-scheme: light)").matches) {
    aplicarTema("claro");
  } else {
    btnTema.setAttribute("aria-pressed", "false");
  }

  atualizarVisualForca();
  rafId = requestAnimationFrame(loop);

  window.parent.postMessage({ type: "vrgame:ready" }, "*");
  notificarAlturaPortal();
})();
