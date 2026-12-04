const TOTAL_COBRANCAS = 8;

// Variáveis de estado do jogo
let rodadaAtual = 0;
let pontos = 0;
let tempoRestante = 180; // 3 minutos em segundos
let cronometroId = null;
let tempoInicioPartida = 0;
let jogoFinalizado = false;

// Guarda as escolhas do jogador na cobrança atual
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

// Avisa ao portal escolar que a altura da tela mudou
function notificarAlturaPortal() {
  const altura = document.documentElement.scrollHeight;
  window.parent.postMessage({ type: "vrgame:resize", height: altura }, "*");
}

// Alterna entre tema claro e escuro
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

// Formata segundos para MM:SS (ex: 180 -> 03:00)
function formatarTempo(segundos) {
  const min = Math.floor(segundos / 60);
  const seg = segundos % 60;
  return `${String(min).padStart(2, "0")}:${String(seg).padStart(2, "0")}`;
}

// Inicia a contagem regressiva de 3 minutos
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

// Reseta as posições visuais do estádio para uma nova cobrança
function resetarCenario() {
  bolaEl.style.bottom = "14px";
  bolaEl.style.left = "50%";
  bolaEl.style.transform = "translateX(-50%) scale(1)";

  cobradorEl.style.left = "38%";
  cobradorEl.style.bottom = "8px";
  cobradorEl.classList.remove("chutando");

  goleiroEl.style.left = "50%";
  goleiroEl.style.bottom = "2px";
  goleiroEl.classList.remove("pulando-esq", "pulando-dir", "pulando-meio");

  // Posiciona a barreira levemente diferente a cada cobrança
  const posicoesBarreira = ["44%", "56%", "46%", "54%", "42%", "58%", "45%", "55%"];
  barreiraEl.style.left = posicoesBarreira[rodadaAtual % posicoesBarreira.length];
  barreiraEl.classList.remove("pulando");
}

// Prepara a rodada atual
function carregarRodada() {
  escolhaAtual = { direcao: null, altura: null, efeito: null };

  textoRodada.textContent = `${rodadaAtual + 1}/${TOTAL_COBRANCAS}`;
  textoPontos.textContent = pontos;
  algoritmoAtualEl.textContent = "Comandos do chute: escolha o canto, a altura e o efeito acima.";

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

// Atualiza a barra com os comandos selecionados
function atualizarResumoChute() {
  const d = escolhaAtual.direcao ? escolhaAtual.direcao.toUpperCase() : "___";
  const a = escolhaAtual.altura ? escolhaAtual.altura.toUpperCase() : "___";
  const e = escolhaAtual.efeito ? escolhaAtual.efeito.toUpperCase() : "___";

  algoritmoAtualEl.textContent = `CHUTE: [${d}] + [${a}] + [${e}]`;

  const completo = escolhaAtual.direcao && escolhaAtual.altura && escolhaAtual.efeito;
  btnChutar.disabled = !completo;
}

// Clique nos botões de escolha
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

// Decide para onde o goleiro vai pular e se foi gol ou defesa
function simularChute() {
  const lados = ["esquerda", "meio", "direita"];
  const alturas = ["cima", "baixo"];

  const ladoGoleiro = lados[Math.floor(Math.random() * lados.length)];
  const alturaGoleiro = alturas[Math.floor(Math.random() * alturas.length)];

  // O goleiro defende se pular exatamente no mesmo lado e altura que o jogador chutou
  // (No meio, o goleiro pega mais fácil se não for no ângulo)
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

// Anima o jogador correndo, o chute da bola e o salto do goleiro
function animarJogada(resultado, aoTerminarAnimacao) {
  // 1. Cobrador corre até a bola
  cobradorEl.style.left = "47%";
  cobradorEl.style.bottom = "12px";

  setTimeout(() => {
    cobradorEl.classList.add("chutando");

    // Barreira pula às vezes para tentar bloquear
    if (Math.random() > 0.45) {
      barreiraEl.classList.add("pulando");
    }

    // 2. Goleiro salta para o canto escolhido por ele
    if (resultado.ladoGoleiro === "esquerda") {
      goleiroEl.style.left = "22%";
      goleiroEl.classList.add("pulando-esq");
    } else if (resultado.ladoGoleiro === "direita") {
      goleiroEl.style.left = "78%";
      goleiroEl.classList.add("pulando-dir");
    } else {
      goleiroEl.style.left = "50%";
      goleiroEl.classList.add("pulando-meio");
    }

    if (resultado.alturaGoleiro === "cima") {
      goleiroEl.style.bottom = "18px";
    }

    // 3. Bola vai para onde o jogador mirou
    let destinoX = "50%";
    if (escolhaAtual.direcao === "esquerda") destinoX = "34%";
    if (escolhaAtual.direcao === "direita") destinoX = "66%";

    const destinoY = escolhaAtual.altura === "cima" ? "138px" : "104px";

    bolaEl.style.left = destinoX;
    // Se o goleiro pegou, a bola para nas mãos dele
    bolaEl.style.bottom = resultado.foiGol ? destinoY : "112px";
    bolaEl.style.transform = "translateX(-50%) scale(0.72)";

    setTimeout(aoTerminarAnimacao, 580);
  }, 320);
}

// Botão de chutar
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
      textoFeedback.textContent = `Bela cobrança de ${escolhaAtual.efeito}! O goleiro pulou para ${resultado.ladoGoleiro} e a bola entrou!`;
    } else {
      caixaFeedback.classList.add("erro");
      tituloFeedback.textContent = "🧤 DEFENDEU!";
      textoFeedback.textContent = `O goleiro acertou o canto (${resultado.ladoGoleiro}) e espalmou a bola!`;
    }

    caixaFeedback.classList.remove("oculto");

    if (rodadaAtual < TOTAL_COBRANCAS - 1) {
      btnProxima.textContent = "Próxima Cobrança";
    } else {
      btnProxima.textContent = "Ver Resultado Final";
    }

    btnProxima.classList.remove("oculto");
    notificarAlturaPortal();
  });
});

// Avança para a próxima cobrança ou encerra a partida
btnProxima.addEventListener("click", () => {
  if (rodadaAtual < TOTAL_COBRANCAS - 1) {
    rodadaAtual++;
    carregarRodada();
  } else {
    finalizarJogo(false);
  }
});

// Inicia ou reinicia uma partida completa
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

// Encerra o jogo, mostra o placar e avisa o portal escolar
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

// Escuta mensagens enviadas pelo portal (tema e tela cheia)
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

// Observa mudanças de tamanho da janela para ajustar o quadro no portal
window.addEventListener("resize", notificarAlturaPortal);

// Avisa o portal assim que o jogo terminar de carregar
window.addEventListener("load", () => {
  window.parent.postMessage({ type: "vrgame:ready" }, "*");
  notificarAlturaPortal();
});