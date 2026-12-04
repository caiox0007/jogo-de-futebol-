const TOTAL_COBRANCAS = 8;

// Variáveis de estado do jogo
let rodadaAtual = 0;
let pontos = 0;
let tempoRestante = 180;
let cronometroId = null;
let tempoInicioPartida = 0;
let jogoFinalizado = false;

let escolhaAtual = {
  direcao: null,
  altura: null,
  efeito: null
};

// Elementos da tela
const telaInicio = document.getElementById("tela-inicio");
const telaJogo = document.getElementById("tela-jogo");
const telaFim = document.getElementById("tela-fim");

const textoRodada = document.getElementById("texto-rodada");
const textoPontos = document.getElementById("texto-pontos");
const textoTempo = document.getElementById("texto-tempo");
const algoritmoAtualEl = document.getElementById("algoritmo-atual");

const goleiroEl = document.getElementById("goleiro");
const barreiraEl = document.getElementById("barreira");
const cobradorEl = document.getElementById("cobrador");
const bolaEl = document.getElementById("bola");

const caixaFeedback = document.getElementById("caixa-feedback");
const tituloFeedback = document.getElementById("titulo-feedback");
const textoFeedback = document.getElementById("texto-feedback");

const btnIniciar = document.getElementById("btn-iniciar");
const btnChutar = document.getElementById("btn-chutar");
const btnProxima = document.getElementById("btn-proxima");
const btnReiniciar = document.getElementById("btn-reiniciar");
const btnTema = document.getElementById("btn-tema");
const botoesOpcao = document.querySelectorAll(".btn-opcao");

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

// Reseta as posições no campo grande
function resetarCenario() {
  bolaEl.style.bottom = "24px";
  bolaEl.style.left = "50%";
  bolaEl.style.transform = "translateX(-50%) scale(1)";

  cobradorEl.style.left = "36%";
  cobradorEl.style.bottom = "14px";
  cobradorEl.classList.remove("chutando");

  goleiroEl.style.left = "50%";
  goleiroEl.style.bottom = "2px";
  goleiroEl.classList.remove("pulando-esq", "pulando-dir", "pulando-meio");

  const posicoesBarreira = ["44%", "56%", "46%", "54%", "42%", "58%", "45%", "55%"];
  barreiraEl.style.left = posicoesBarreira[rodadaAtual % posicoesBarreira.length];
  barreiraEl.classList.remove("pulando");
}

function carregarRodada() {
  escolhaAtual = { direcao: null, altura: null, efeito: null };

  textoRodada.textContent = `${rodadaAtual + 1}/${TOTAL_COBRANCAS}`;
  textoPontos.textContent = pontos;
  algoritmoAtualEl.textContent = "Escolha canto, altura e chute";

  botoesOpcao.forEach((btn) => {
    btn.classList.remove("selecionado");
    btn.disabled = false;
  });

  caixaFeedback.classList.add("oculto");
  caixaFeedback.classList.remove("acerto", "erro");
  btnChutar.disabled = true;
  btnChutar.classList.remove("oculto");
  btnProxima.classList.add("oculto");

  resetarCenario();
  notificarAlturaPortal();
}

function atualizarResumoChute() {
  const d = escolhaAtual.direcao ? escolhaAtual.direcao.toUpperCase() : "---";
  const a = escolhaAtual.altura ? escolhaAtual.altura.toUpperCase() : "---";
  const e = escolhaAtual.efeito ? escolhaAtual.efeito.toUpperCase() : "---";

  algoritmoAtualEl.textContent = `${d} | ${a} | ${e}`;

  const completo = escolhaAtual.direcao && escolhaAtual.altura && escolhaAtual.efeito;
  btnChutar.disabled = !completo;
}

botoesOpcao.forEach((botao) => {
  botao.addEventListener("click", () => {
    const grupo = botao.parentElement.dataset.grupo;
    const valor = botao.dataset.valor;

    botao.parentElement.querySelectorAll(".btn-opcao").forEach((b) => {
      b.classList.remove("selecionado");
    });

    botao.classList.add("selecionado");
    escolhaAtual[grupo] = valor;
    atualizarResumoChute();
  });
});

function simularChute() {
  const lados = ["esquerda", "meio", "direita"];
  const alturas = ["cima", "baixo"];

  const ladoGoleiro = lados[Math.floor(Math.random() * lados.length)];
  const alturaGoleiro = alturas[Math.floor(Math.random() * alturas.length)];

  let defendeu = false;
  if (ladoGoleiro === escolhaAtual.direcao && alturaGoleiro === escolhaAtual.altura) {
    defendeu = true;
  } else if (escolhaAtual.direcao === "meio" && ladoGoleiro === "meio") {
    defendeu = true;
  }

  return {
    foiGol: !defendeu,
    ladoGoleiro,
    alturaGoleiro
  };
}

// Animação no campo grande
function animarJogada(resultado, aoTerminarAnimacao) {
  // 1. Cobrador corre até a bola
  cobradorEl.style.left = "46%";
  cobradorEl.style.bottom = "20px";

  setTimeout(() => {
    cobradorEl.classList.add("chutando");

    if (Math.random() > 0.45) {
      barreiraEl.classList.add("pulando");
    }

    // 2. Goleiro salta
    if (resultado.ladoGoleiro === "esquerda") {
      goleiroEl.style.left = "20%";
      goleiroEl.classList.add("pulando-esq");
    } else if (resultado.ladoGoleiro === "direita") {
      goleiroEl.style.left = "80%";
      goleiroEl.classList.add("pulando-dir");
    } else {
      goleiroEl.style.left = "50%";
      goleiroEl.classList.add("pulando-meio");
    }

    if (resultado.alturaGoleiro === "cima") {
      goleiroEl.style.bottom = "22px";
    }

    // 3. Bola vai para o gol
    let destinoX = "50%";
    if (escolhaAtual.direcao === "esquerda") destinoX = "33%";
    if (escolhaAtual.direcao === "direita") destinoX = "67%";

    const destinoY = escolhaAtual.altura === "cima" ? "232px" : "188px";

    bolaEl.style.left = destinoX;
    bolaEl.style.bottom = resultado.foiGol ? destinoY : "195px";
    bolaEl.style.transform = "translateX(-50%) scale(0.65)";

    setTimeout(aoTerminarAnimacao, 580);
  }, 320);
}

btnChutar.addEventListener("click", () => {
  botoesOpcao.forEach((btn) => (btn.disabled = true));
  btnChutar.disabled = true;

  const resultado = simularChute();

  animarJogada(resultado, () => {
    btnChutar.classList.add("oculto");

    if (resultado.foiGol) {
      pontos++;
      textoPontos.textContent = pontos;
      caixaFeedback.classList.add("acerto");
      tituloFeedback.textContent = "⚽ GOOOOOL!";
      textoFeedback.textContent = `Chute de ${escolhaAtual.efeito}! O goleiro pulou para ${resultado.ladoGoleiro} e a bola entrou!`;
    } else {
      caixaFeedback.classList.add("erro");
      tituloFeedback.textContent = "🧤 DEFENDEU!";
      textoFeedback.textContent = `O goleiro acertou o canto (${resultado.ladoGoleiro}) e pegou!`;
    }

    caixaFeedback.classList.remove("oculto");
    btnProxima.textContent = rodadaAtual < TOTAL_COBRANCAS - 1 ? "PRÓXIMO ➡️" : "RESULTADO 🏆";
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

  telaJogo.classList.add("oculto");
  telaFim.classList.remove("oculto");

  const tituloFim = document.getElementById("titulo-fim");
  const resultadoGols = document.getElementById("resultado-gols");
  const mensagemFinal = document.getElementById("mensagem-final");

  tituloFim.textContent = acabouTempo ? "⏰ Tempo esgotado!" : "Fim das 8 cobranças!";
  resultadoGols.textContent = pontos;

  if (pontos >= 6) {
    mensagemFinal.textContent = "Artilheiro! Você tirou o goleiro da jogada quase todas as vezes!";
  } else if (pontos >= 3) {
    mensagemFinal.textContent = "Bom jogo! Você mandou bem nas cobranças de falta.";
  } else {
    mensagemFinal.textContent = "O goleiro estava inspirado hoje! Tente de novo e mude os cantos.";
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