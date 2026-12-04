const TOTAL_COBRANCAS = 8;

// Variáveis de estado
let rodadaAtual = 0;
let pontos = 0;
let tempoRestante = 180;
let cronometroId = null;
let tempoInicioPartida = 0;
let jogoFinalizado = false;

// Fases da cobrança: "mira" -> "forca" (segurando espaço) -> "animando" -> "resultado"
let faseCobranca = "inativa";

// Controle da mira horizontal
let posMira = 50;
let direcaoMira = 1;
let animacaoMiraId = null;

// Controle da força vertical (0% a 100%)
let valorForca = 0;
let animacaoForcaId = null;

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

const barraForcaNivel = document.getElementById("barra-forca-nivel");
const ponteiroForca = document.getElementById("ponteiro-forca");
const forcaValorEl = document.getElementById("forca-valor");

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

// ==================== MIRA HORIZONTAL ====================
function moverMira() {
  if (faseCobranca !== "mira") return;

  const velocidade = 1.15 + rodadaAtual * 0.1;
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
  faseCobranca = "mira";

  miraEl.classList.remove("oculto", "travada");
  moverMira();
}

// ==================== MEDIDOR DE FORÇA (SEGURANDO ESPAÇO) ====================
function atualizarVisualForca() {
  const arredondado = Math.round(valorForca);
  barraForcaNivel.style.height = `${arredondado}%`;
  ponteiroForca.style.bottom = `${arredondado}%`;
  forcaValorEl.textContent = `${arredondado}%`;
}

function encherForca() {
  if (faseCobranca !== "forca") return;

  const velocidadeEnchimento = 1.85 + rodadaAtual * 0.12;
  valorForca += velocidadeEnchimento;

  if (valorForca >= 100) {
    valorForca = 100;
    atualizarVisualForca();
    soltarEDispararChute();
    return;
  }

  atualizarVisualForca();
  animacaoForcaId = requestAnimationFrame(encherForca);
}

function comecarCarregarForca() {
  if (faseCobranca !== "mira") return;

  cancelAnimationFrame(animacaoMiraId);
  cancelAnimationFrame(animacaoForcaId);

  miraEl.classList.add("travada");
  valorForca = 5;
  faseCobranca = "forca";

  cobradorEl.style.left = "39%";
  cobradorEl.style.bottom = "14px";

  dicaRapida.innerHTML = "Carregando força... <strong>SOLTE <kbd>ESPAÇO</kbd> PARA CHUTAR!</strong>";
  btnChutar.textContent = "⚡ SOLTE PARA CHUTAR!";
  btnChutar.classList.add("btn-forca-estilo");

  encherForca();
}

function pararAnimacoesCobranca() {
  cancelAnimationFrame(animacaoMiraId);
  cancelAnimationFrame(animacaoForcaId);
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

  valorForca = 0;
  atualizarVisualForca();
}

function carregarRodada() {
  textoRodada.textContent = `${rodadaAtual + 1}/${TOTAL_COBRANCAS}`;
  textoPontos.textContent = pontos;
  dicaRapida.innerHTML = "Segure <kbd>ESPAÇO</kbd> na direção certa para carregar a força e solte para chutar!";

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

function avaliarChute(posicaoX, forca) {
  const foiForaLado = posicaoX < 18 || posicaoX > 82;
  const isolouPorCima = forca > 78;
  const chuteFraco = forca < 30;

  let cantoChute = "meio";
  if (posicaoX < 41) cantoChute = "esquerda";
  else if (posicaoX > 59) cantoChute = "direita";

  const cantos = ["esquerda", "meio", "direita"];
  const cantoGoleiro = cantos[Math.floor(Math.random() * cantos.length)];

  if (foiForaLado) {
    return { status: "fora-lado", cantoChute, cantoGoleiro };
  }

  if (isolouPorCima) {
    return { status: "fora-cima", cantoChute, cantoGoleiro };
  }

  if (chuteFraco) {
    return { status: "defesa-fraca", cantoChute, cantoGoleiro: cantoChute };
  }

  if (cantoChute === cantoGoleiro) {
    return { status: "defesa", cantoChute, cantoGoleiro };
  }

  return { status: "gol", cantoChute, cantoGoleiro };
}

function animarChute(resultado, posicaoX, forca, aoTerminar) {
  faseCobranca = "animando";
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

    const alturaNoGol = 278 + Math.round((forca / 100) * 32);

    if (resultado.status === "fora-cima") {
      bolaEl.style.bottom = "378px";
      bolaEl.style.transform = "translateX(-50%) scale(0.38) rotate(540deg)";
      sombraBolaEl.style.bottom = "350px";
      sombraBolaEl.style.transform = "translateX(-50%) scale(0.35)";
    } else if (resultado.status === "fora-lado") {
      bolaEl.style.bottom = "355px";
      bolaEl.style.transform = "translateX(-50%) scale(0.42) rotate(360deg)";
      sombraBolaEl.style.bottom = "345px";
      sombraBolaEl.style.transform = "translateX(-50%) scale(0.4)";
    } else if (resultado.status === "defesa" || resultado.status === "defesa-fraca") {
      bolaEl.style.bottom = "274px";
      bolaEl.style.transform = "translateX(-50%) scale(0.56) rotate(240deg)";
      sombraBolaEl.style.bottom = "264px";
      sombraBolaEl.style.transform = "translateX(-50%) scale(0.5)";
    } else {
      bolaEl.style.bottom = `${alturaNoGol}px`;
      bolaEl.style.transform = "translateX(-50%) scale(0.52) rotate(360deg)";
      sombraBolaEl.style.bottom = "286px";
      sombraBolaEl.style.transform = "translateX(-50%) scale(0.5)";
      setTimeout(() => redeEl.classList.add("balanco"), 320);
    }

    setTimeout(aoTerminar, 560);
  }, 180);
}

function soltarEDispararChute() {
  if (faseCobranca !== "forca") return;

  pararAnimacoesCobranca();
  btnChutar.disabled = true;

  const resultado = avaliarChute(posMira, valorForca);

  animarChute(resultado, posMira, valorForca, () => {
    faseCobranca = "resultado";
    btnChutar.classList.add("oculto");
    miraEl.classList.add("oculto");

    if (resultado.status === "gol") {
      pontos++;
      textoPontos.textContent = pontos;
      caixaFeedback.classList.add("acerto");
      tituloFeedback.textContent = "⚽ GOOOOOL!";
      textoFeedback.textContent = `Chute perfeito com ${Math.round(valorForca)}% de força! No fundo da rede!`;
    } else if (resultado.status === "defesa-fraca") {
      caixaFeedback.classList.add("erro");
      tituloFeedback.textContent = "🧤 CHUTE FRACO!";
      textoFeedback.textContent = `Só ${Math.round(valorForca)}% de força — a bola foi devagar e o goleiro encaixou!`;
    } else if (resultado.status === "defesa") {
      caixaFeedback.classList.add("erro");
      tituloFeedback.textContent = "🧤 DEFENDEU!";
      textoFeedback.textContent = "O goleiro acertou o canto e fez uma grande defesa!";
    } else if (resultado.status === "fora-cima") {
      caixaFeedback.classList.add("erro");
      tituloFeedback.textContent = "🚀 ISOLOU POR CIMA!";
      textoFeedback.textContent = `Força no máximo (${Math.round(valorForca)}%)! A bola subiu demais e passou por cima do travessão!`;
    } else {
      caixaFeedback.classList.add("erro");
      tituloFeedback.textContent = "❌ PRA FORA!";
      textoFeedback.textContent = "A mira ficou fora da trave e a bola passou raspando!";
    }

    caixaFeedback.classList.remove("oculto");
    dicaRapida.innerHTML = "Aperte <kbd>ESPAÇO</kbd> ou clique abaixo para continuar:";
    btnProxima.textContent =
      rodadaAtual < TOTAL_COBRANCAS - 1
        ? "PRÓXIMA COBRANÇA (ESPAÇO) ➡️"
        : "VER RESULTADO (ESPAÇO) 🏆";
    btnProxima.classList.remove("oculto");
    notificarAlturaPortal();
  });
}

function avancarRodada() {
  if (faseCobranca !== "resultado") return;
  if (rodadaAtual < TOTAL_COBRANCAS - 1) {
    rodadaAtual++;
    carregarRodada();
  } else {
    finalizarJogo(false);
  }
}

btnChutar.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (faseCobranca === "mira") {
    comecarCarregarForca();
  }
});

window.addEventListener("pointerup", () => {
  if (faseCobranca === "forca") {
    soltarEDispararChute();
  }
});

btnProxima.addEventListener("click", avancarRodada);

window.addEventListener("keydown", (event) => {
  if (event.code === "Space" || event.key === " ") {
    event.preventDefault();
    if (event.repeat) return;

    if (!telaInicio.classList.contains("oculto")) {
      comecarPartida();
      return;
    }

    if (!telaJogo.classList.contains("oculto")) {
      if (faseCobranca === "mira") {
        comecarCarregarForca();
      } else if (faseCobranca === "resultado") {
        avancarRodada();
      }
      return;
    }

    if (!telaFim.classList.contains("oculto")) {
      comecarPartida();
    }
  }
});

window.addEventListener("keyup", (event) => {
  if (event.code === "Space" || event.key === " ") {
    event.preventDefault();
    if (!telaJogo.classList.contains("oculto") && faseCobranca === "forca") {
      soltarEDispararChute();
    }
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
  faseCobranca = "inativa";
  clearInterval(cronometroId);
  pararAnimacoesCobranca();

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
    mensagemFinal.textContent = "Artilheiro da noite! Você calibrou mira e força com perfeição!";
  } else if (pontos >= 3) {
    trofeuFinal.textContent = "🥈";
    mensagemFinal.textContent = "Bom jogo! Você mandou bem nas cobranças.";
  } else {
    trofeuFinal.textContent = "⚽";
    mensagemFinal.textContent = "Treine segurar e soltar o ESPAÇO no tempo certo para fazer mais gols!";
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