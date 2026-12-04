const TOTAL_COBRANCAS = 8;

// Variáveis de estado
let rodadaAtual = 0;
let pontos = 0;
let tempoRestante = 180;
let cronometroId = null;
let tempoInicioPartida = 0;
let jogoFinalizado = false;

// Controle da mira que anda sozinha
let posMira = 50;
let direcaoMira = 1;
let animacaoMiraId = null;
let miraAtiva = false;

// Elementos da tela
const telaInicio = document.getElementById("tela-inicio");
const telaJogo = document.getElementById("tela-jogo");
const telaFim = document.getElementById("tela-fim");

const textoRodada = document.getElementById("texto-rodada");
const textoPontos = document.getElementById("texto-pontos");
const textoTempo = document.getElementById("texto-tempo");
const dicaRapida = document.getElementById("dica-rapida");

const goleiroEl = document.getElementById("goleiro");
const cobradorEl = document.getElementById("cobrador");
const bolaEl = document.getElementById("bola");
const sombraBolaEl = document.getElementById("sombra-bola");
const miraEl = document.getElementById("mira-alvo");
const redeEl = document.getElementById("rede");

const caixaFeedback = document.getElementById("caixa-feedback");
const tituloFeedback = document.getElementById("titulo-feedback");
const textoFeedback = document.getElementById("texto-feedback");

const btnIniciar = document.getElementById("btn-iniciar");
const btnChutar = document.getElementById("btn-chutar");
const btnProxima = document.getElementById("btn-proxima");
const btnReiniciar = document.getElementById("btn-reiniciar");
const btnTema = document.getElementById("btn-tema");

function notificarAlturaPortal() {
  const altura = document.documentElement.scrollHeight;
  window.parent.postMessage({ type: "vrgame:resize", height: altura }, "*");
}

function aplicarTema(tema) {
  if (tema === "light" || tema === "claro") {
    document.body.classList.add("tema-claro");
  } else {
    document.body.classList.remove("tema-claro");
  }
  notificarAlturaPortal();
}

btnTema.addEventListener("click", () => {
  document.body.classList.toggle("tema-claro");
  notificarAlturaPortal();
});

function formatarTempo(segundos) {
  const min = Math.floor(segundos / 60);
  const seg = segundos % 60;
  return `${String(min).padStart(2, "0")}:${String(seg).padStart(2, "0")}`;
}

function iniciarCronometro() {
  clearInterval(cronometroId);
  cronometroId = setInterval(() => {
    tempoRestante--;
    textoTempo.textContent = formatarTempo(tempoRestante);

    if (tempoRestante <= 0) {
      finalizarJogo(true);
    }
  }, 1000);
}

// Faz a mira correr de um lado para o outro na frente do gol
function moverMira() {
  if (!miraAtiva) return;

  const velocidade = 1.15 + rodadaAtual * 0.12;
  posMira += direcaoMira * velocidade;

  if (posMira >= 92) {
    posMira = 92;
    direcaoMira = -1;
  } else if (posMira <= 8) {
    posMira = 8;
    direcaoMira = 1;
  }

  miraEl.style.left = `${posMira}%`;
  animacaoMiraId = requestAnimationFrame(moverMira);
}

function iniciarMira() {
  cancelAnimationFrame(animacaoMiraId);
  posMira = 50;
  direcaoMira = Math.random() > 0.5 ? 1 : -1;
  miraAtiva = true;
  miraEl.classList.remove("oculto");
  moverMira();
}

function pararMira() {
  miraAtiva = false;
  cancelAnimationFrame(animacaoMiraId);
}

function resetarCenario() {
  bolaEl.style.bottom = "34px";
  bolaEl.style.left = "50%";
  bolaEl.style.transform = "translateX(-50%) scale(1)";

  sombraBolaEl.style.bottom = "31px";
  sombraBolaEl.style.left = "50%";
  sombraBolaEl.style.transform = "translateX(-50%) scale(1)";

  cobradorEl.style.left = "34%";
  cobradorEl.style.bottom = "10px";
  cobradorEl.classList.remove("chutando");

  goleiroEl.style.left = "50%";
  goleiroEl.style.bottom = "2px";
  goleiroEl.classList.remove("pulando-esq", "pulando-dir", "pulando-meio");

  redeEl.classList.remove("balanco");
}

function carregarRodada() {
  textoRodada.textContent = `${rodadaAtual + 1}/${TOTAL_COBRANCAS}`;
  textoPontos.textContent = pontos;
  dicaRapida.textContent = "Observe a mira 🎯 e clique em CHUTAR na hora certa!";

  caixaFeedback.classList.add("oculto");
  caixaFeedback.classList.remove("acerto", "erro");

  btnChutar.disabled = false;
  btnChutar.classList.remove("oculto");
  btnProxima.classList.add("oculto");

  resetarCenario();
  iniciarMira();
  notificarAlturaPortal();
}

function avaliarChute(posicaoX) {
  const foiFora = posicaoX < 18 || posicaoX > 82;

  let cantoChute = "meio";
  if (posicaoX < 41) cantoChute = "esquerda";
  else if (posicaoX > 59) cantoChute = "direita";

  const cantos = ["esquerda", "meio", "direita"];
  const cantoGoleiro = cantos[Math.floor(Math.random() * cantos.length)];

  if (foiFora) {
    return { status: "fora", cantoChute, cantoGoleiro };
  }

  if (cantoChute === cantoGoleiro) {
    return { status: "defesa", cantoChute, cantoGoleiro };
  }

  return { status: "gol", cantoChute, cantoGoleiro };
}

function animarChute(resultado, posicaoX, aoTerminar) {
  cobradorEl.style.left = "43%";
  cobradorEl.style.bottom = "18px";

  setTimeout(() => {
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

    if (resultado.status === "fora") {
      bolaEl.style.bottom = "355px";
      bolaEl.style.transform = "translateX(-50%) scale(0.42) rotate(360deg)";
      sombraBolaEl.style.bottom = "345px";
      sombraBolaEl.style.transform = "translateX(-50%) scale(0.4)";
    } else if (resultado.status === "defesa") {
      bolaEl.style.bottom = "274px";
      bolaEl.style.transform = "translateX(-50%) scale(0.56) rotate(240deg)";
      sombraBolaEl.style.bottom = "264px";
      sombraBolaEl.style.transform = "translateX(-50%) scale(0.5)";
    } else {
      bolaEl.style.bottom = "298px";
      bolaEl.style.transform = "translateX(-50%) scale(0.52) rotate(360deg)";
      sombraBolaEl.style.bottom = "286px";
      sombraBolaEl.style.transform = "translateX(-50%) scale(0.5)";
      setTimeout(() => redeEl.classList.add("balanco"), 320);
    }

    setTimeout(aoTerminar, 560);
  }, 260);
}

btnChutar.addEventListener("click", () => {
  if (!miraAtiva) return;

  pararMira();
  btnChutar.disabled = true;

  const resultado = avaliarChute(posMira);

  animarChute(resultado, posMira, () => {
    btnChutar.classList.add("oculto");
    miraEl.classList.add("oculto");

    if (resultado.status === "gol") {
      pontos++;
      textoPontos.textContent = pontos;
      caixaFeedback.classList.add("acerto");
      tituloFeedback.textContent = "⚽ GOOOOOL!";
      textoFeedback.textContent = "Bola no fundo da rede! O goleiro nem chegou perto!";
    } else if (resultado.status === "defesa") {
      caixaFeedback.classList.add("erro");
      tituloFeedback.textContent = "🧤 DEFENDEU!";
      textoFeedback.textContent = "O goleiro acertou o canto e fez uma grande defesa!";
    } else {
      caixaFeedback.classList.add("erro");
      tituloFeedback.textContent = "❌ PRA FORA!";
      textoFeedback.textContent = "Passou raspando a trave! Mire mais para dentro do gol.";
    }

    caixaFeedback.classList.remove("oculto");
    dicaRapida.textContent = "Clique abaixo para continuar:";
    btnProxima.textContent = rodadaAtual < TOTAL_COBRANCAS - 1 ? "PRÓXIMA COBRANÇA ➡️" : "VER RESULTADO 🏆";
    btnProxima.classList.remove("oculto");
    notificarAlturaPortal();
  });
});

btnProxima.addEventListener("click", () => {
  if (rodadaAtual < TOTAL_COBRANCAS - 1) {
    rodadaAtual++;
    carregarRodada();
  } else {
    finalizarJogo(false);
  }
});

function comecarPartida() {
  rodadaAtual = 0;
  pontos = 0;
  tempoRestante = 180;
  jogoFinalizado = false;
  tempoInicioPartida = Date.now();

  textoTempo.textContent = formatarTempo(tempoRestante);
  telaInicio.classList.add("oculto");
  telaFim.classList.add("oculto");
  telaJogo.classList.remove("oculto");

  carregarRodada();
  iniciarCronometro();
}

function finalizarJogo(acabouTempo) {
  if (jogoFinalizado) return;
  jogoFinalizado = true;
  clearInterval(cronometroId);
  pararMira();

  telaJogo.classList.add("oculto");
  telaFim.classList.remove("oculto");

  const tituloFim = document.getElementById("titulo-fim");
  const resultadoGols = document.getElementById("resultado-gols");
  const mensagemFinal = document.getElementById("mensagem-final");
  const trofeuFinal = document.getElementById("trofeu-final");

  tituloFim.textContent = acabouTempo ? "⏰ Tempo esgotado!" : "Fim das 8 cobranças!";
  resultadoGols.textContent = pontos;

  if (pontos >= 6) {
    trofeuFinal.textContent = "🏆";
    mensagemFinal.textContent = "Artilheiro da noite! Você deu um show nas cobranças!";
  } else if (pontos >= 3) {
    trofeuFinal.textContent = "🥈";
    mensagemFinal.textContent = "Bom jogo! Você mandou bem nas cobranças.";
  } else {
    trofeuFinal.textContent = "⚽";
    mensagemFinal.textContent = "Calibre a mira e tente de novo para levantar o troféu!";
  }

  const tempoTotalMs = Date.now() - tempoInicioPartida;

  window.parent.postMessage(
    {
      type: "vrgame:finish",
      score: pontos,
      maxScore: TOTAL_COBRANCAS,
      timeMs: tempoTotalMs,
      detail: { jogo: "chute-programado" }
    },
    "*"
  );

  notificarAlturaPortal();
}

btnIniciar.addEventListener("click", comecarPartida);
btnReiniciar.addEventListener("click", comecarPartida);

window.addEventListener("message", (event) => {
  const dados = event.data;
  if (!dados || typeof dados !== "object") return;

  if (dados.type === "vrgame:theme") {
    aplicarTema(dados.theme);
  }

  if (dados.type === "vrgame:fullscreen") {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }
});

window.addEventListener("resize", notificarAlturaPortal);

window.addEventListener("load", () => {
  window.parent.postMessage({ type: "vrgame:ready" }, "*");
  notificarAlturaPortal();
});