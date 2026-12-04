// Lista das 8 cobranças de falta (dificuldade aumenta aos poucos)
const JOGADAS = [
  {
    pista: "SE o goleiro vai pular para a DIREITA, ENTÃO chute na ESQUERDA, por BAIXO, com CHAPADA.",
    barreiraPosicao: "50%",
    barreiraPula: false,
    goleiroInicio: "52%",
    goleiroPulo: "78%",
    goleiroDirecaoPulo: "dir",
    respostaCerta: { direcao: "esquerda", altura: "baixo", efeito: "chapada" },
    explicacaoAcerto: "Golaço! Você seguiu exatamente a condição SE/ENTÃO e tirou do alcance do goleiro.",
    explicacaoErro: "Quase! Como o goleiro pulou para a direita, o caminho livre era na esquerda, por baixo e de chapada."
  },
  {
    pista: "SE a barreira vai pular bem alto, ENTÃO chute na DIREITA, por BAIXO, com CHAPADA.",
    barreiraPosicao: "50%",
    barreiraPula: true,
    goleiroInicio: "45%",
    goleiroPulo: "28%",
    goleiroDirecaoPulo: "esq",
    respostaCerta: { direcao: "direita", altura: "baixo", efeito: "chapada" },
    explicacaoAcerto: "Boa! Quando a barreira pula, o espaço vazio fica por baixo dela.",
    explicacaoErro: "Bloqueado! Se a barreira pula, chutar por cima bate nela. O certo era direita, por baixo e de chapada."
  },
  {
    pista: "A barreira está fechando a esquerda e o goleiro está adiantado. Chute na DIREITA, por CIMA, com TRIVELA para fazer curva.",
    barreiraPosicao: "38%",
    barreiraPula: false,
    goleiroInicio: "56%",
    goleiroPulo: "44%",
    goleiroDirecaoPulo: "esq",
    respostaCerta: { direcao: "direita", altura: "cima", efeito: "trivela" },
    explicacaoAcerto: "Que curva! A trivela por cima tirou a bola da barreira e encobriu o goleiro.",
    explicacaoErro: "Não entrou! Para contornar a barreira pela direita e vencer o goleiro adiantado, era preciso ir por cima de trivela."
  },
  {
    pista: "SE o goleiro defende bem chutes rasteiros E a barreira não pula, ENTÃO chute na ESQUERDA, por CIMA, com CHAPADA.",
    barreiraPosicao: "54%",
    barreiraPula: false,
    goleiroInicio: "50%",
    goleiroPulo: "68%",
    goleiroDirecaoPulo: "dir",
    respostaCerta: { direcao: "esquerda", altura: "cima", efeito: "chapada" },
    explicacaoAcerto: "Na gaveta! Você usou o operador lógico E para cumprir as duas condições ao mesmo tempo.",
    explicacaoErro: "Defendeu! Na lógica com 'E', as duas condições importam: esquerda, por cima e de chapada."
  },
  {
    pista: "A barreira está toda na direita. SE a barreira NÃO está na esquerda, ENTÃO chute na ESQUERDA, por BAIXO, com TRIVELA.",
    barreiraPosicao: "64%",
    barreiraPula: false,
    goleiroInicio: "48%",
    goleiroPulo: "72%",
    goleiroDirecaoPulo: "dir",
    respostaCerta: { direcao: "esquerda", altura: "baixo", efeito: "trivela" },
    explicacaoAcerto: "Mandou bem! O operador NÃO inverte a lógica: como a barreira não estava na esquerda, o canto ficou aberto.",
    explicacaoErro: "Bateu na marcação! A barreira fechava a direita, então o chute certo era na esquerda, por baixo e de trivela."
  },
  {
    pista: "SE o vento sopra forte para a direita, uma CHAPADA vai para fora. Chute na ESQUERDA, por CIMA, usando TRIVELA para compensar o vento.",
    barreiraPosicao: "50%",
    barreiraPula: false,
    goleiroInicio: "52%",
    goleiroPulo: "74%",
    goleiroDirecaoPulo: "dir",
    respostaCerta: { direcao: "esquerda", altura: "cima", efeito: "trivela" },
    explicacaoAcerto: "Cálculo perfeito! O efeito da trivela compensou o vento e colocou a bola no ângulo esquerdo.",
    explicacaoErro: "O vento desviou a bola! Era necessário mirar na esquerda, por cima e usar trivela."
  },
  {
    pista: "DESAFIO DUPLO: O goleiro NÃO vai para a direita E a barreira vai pular. Chute no canto livre (DIREITA), por BAIXO, com TRIVELA.",
    barreiraPosicao: "48%",
    barreiraPula: true,
    goleiroInicio: "46%",
    goleiroPulo: "24%",
    goleiroDirecaoPulo: "esq",
    respostaCerta: { direcao: "direita", altura: "baixo", efeito: "trivela" },
    explicacaoAcerto: "Gênio da lógica! Se o goleiro NÃO vai para a direita, ele vai para a esquerda. E como a barreira pulou, foi por baixo!",
    explicacaoErro: "Quase! Como o goleiro NÃO foi para a direita, o lado direito estava livre, por baixo da barreira que pulou, de trivela."
  },
  {
    pista: "FINAL: SE (goleiro cansado = verdadeiro) E (barreira aberta = falso), ENTÃO chute na DIREITA, por CIMA, com CHAPADA forte no ângulo!",
    barreiraPosicao: "50%",
    barreiraPula: false,
    goleiroInicio: "50%",
    goleiroPulo: "40%",
    goleiroDirecaoPulo: "esq",
    respostaCerta: { direcao: "direita", altura: "cima", efeito: "chapada" },
    explicacaoAcerto: "CAMPEÃO! Você resolveu a condição final com precisão e marcou um golaço histórico!",
    explicacaoErro: "Por pouco! Como a barreira não estava aberta (falso), a bola precisava ir por cima, na direita, de chapada."
  }
];

// Variáveis de estado do jogo
let rodadaAtual = 0;
let pontos = 0;
let tempoRestante = 180; // 3 minutos em segundos
let cronometroId = null;
let tempoInicioPartida = 0;
let jogoFinalizado = false;

// Guarda os 3 comandos escolhidos pelo jogador na rodada atual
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
const textoPista = document.getElementById("texto-pista");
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
function resetarCenario(jogada) {
  bolaEl.style.bottom = "14px";
  bolaEl.style.left = "50%";
  bolaEl.style.transform = "translateX(-50%) scale(1)";

  cobradorEl.style.left = "38%";
  cobradorEl.style.bottom = "8px";
  cobradorEl.classList.remove("chutando");

  goleiroEl.style.left = jogada.goleiroInicio;
  goleiroEl.classList.remove("pulando-esq", "pulando-dir");

  barreiraEl.style.left = jogada.barreiraPosicao;
  barreiraEl.classList.remove("pulando");
}

// Carrega os dados da rodada atual na tela
function carregarRodada() {
  const jogada = JOGADAS[rodadaAtual];
  escolhaAtual = { direcao: null, altura: null, efeito: null };

  textoRodada.textContent = `${rodadaAtual + 1}/${JOGADAS.length}`;
  textoPontos.textContent = pontos;
  textoPista.textContent = jogada.pista;
  algoritmoAtualEl.textContent = "Seu algoritmo: selecione os 3 comandos acima.";

  // Limpa seleções anteriores dos botões
  botoesOpcao.forEach((btn) => {
    btn.classList.remove("selecionado");
    btn.disabled = false;
  });

  caixaFeedback.classList.add("oculto");
  caixaFeedback.classList.remove("acerto", "erro");
  btnChutar.disabled = true;
  btnChutar.classList.remove("oculto");
  btnProxima.classList.add("oculto");

  resetarCenario(jogada);
  notificarAlturaPortal();
}

// Atualiza o texto que mostra o algoritmo montado pelo jogador
function atualizarResumoAlgoritmo() {
  const d = escolhaAtual.direcao ? escolhaAtual.direcao.toUpperCase() : "___";
  const a = escolhaAtual.altura ? escolhaAtual.altura.toUpperCase() : "___";
  const e = escolhaAtual.efeito ? escolhaAtual.efeito.toUpperCase() : "___";

  algoritmoAtualEl.textContent = `ALGORITMO: [1. ${d}] -> [2. ${a}] -> [3. ${e}]`;

  // Só libera o botão de chutar quando os 3 passos forem escolhidos
  const completo = escolhaAtual.direcao && escolhaAtual.altura && escolhaAtual.efeito;
  btnChutar.disabled = !completo;
}

// Evento de clique nos botões de escolha (direção, altura e tipo de chute)
botoesOpcao.forEach((botao) => {
  botao.addEventListener("click", () => {
    const grupo = botao.parentElement.dataset.grupo;
    const valor = botao.dataset.valor;

    // Remove seleção anterior apenas do mesmo grupo
    botao.parentElement.querySelectorAll(".btn-opcao").forEach((b) => {
      b.classList.remove("selecionado");
    });

    botao.classList.add("selecionado");
    escolhaAtual[grupo] = valor;
    atualizarResumoAlgoritmo();
  });
});

// Anima a corrida do cobrador, o chute da bola, a barreira e o salto do goleiro
function animarJogada(jogada, acertou, aoTerminarAnimacao) {
  // 1. Cobrador corre até a bola
  cobradorEl.style.left = "47%";
  cobradorEl.style.bottom = "12px";

  setTimeout(() => {
    cobradorEl.classList.add("chutando");

    // 2. Barreira pula se for a jogada
    if (jogada.barreiraPula) {
      barreiraEl.classList.add("pulando");
    }

    // 3. Goleiro salta para o lado da jogada
    goleiroEl.style.left = jogada.goleiroPulo;
    if (jogada.goleiroDirecaoPulo === "esq") {
      goleiroEl.classList.add("pulando-esq");
    } else {
      goleiroEl.classList.add("pulando-dir");
    }

    // 4. Bola viaja para o gol ou para a defesa
    const destinoX = escolhaAtual.direcao === "esquerda" ? "35%" : "65%";
    const destinoY = escolhaAtual.altura === "cima" ? "136px" : "104px";

    bolaEl.style.left = destinoX;
    bolaEl.style.bottom = acertou ? destinoY : "88px";
    bolaEl.style.transform = "translateX(-50%) scale(0.72)";

    setTimeout(aoTerminarAnimacao, 550);
  }, 320);
}

// Verifica se o algoritmo do jogador bate com a lógica da jogada
btnChutar.addEventListener("click", () => {
  const jogada = JOGADAS[rodadaAtual];
  const certa = jogada.respostaCerta;

  const acertou =
    escolhaAtual.direcao === certa.direcao &&
    escolhaAtual.altura === certa.altura &&
    escolhaAtual.efeito === certa.efeito;

  // Bloqueia os botões enquanto mostra a animação e o resultado
  botoesOpcao.forEach((btn) => (btn.disabled = true));
  btnChutar.disabled = true;

  animarJogada(jogada, acertou, () => {
    btnChutar.classList.add("oculto");

    if (acertou) {
      pontos++;
      textoPontos.textContent = pontos;
      caixaFeedback.classList.add("acerto");
      tituloFeedback.textContent = "⚽ GOOOL! Algoritmo correto!";
      textoFeedback.textContent = jogada.explicacaoAcerto;
    } else {
      caixaFeedback.classList.add("erro");
      tituloFeedback.textContent = "❌ Não foi gol! Erro de lógica.";
      textoFeedback.textContent = jogada.explicacaoErro;
    }

    caixaFeedback.classList.remove("oculto");

    if (rodadaAtual < JOGADAS.length - 1) {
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
  if (rodadaAtual < JOGADAS.length - 1) {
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

  if (pontos >= 7) {
    mensagemFinal.textContent = "Craque da programação! Você domina sequências e condições lógicas!";
  } else if (pontos >= 4) {
    mensagemFinal.textContent = "Bom jogo! Você já entendeu bem como montar algoritmos de chute.";
  } else {
    mensagemFinal.textContent = "Continue treinando! Leia com calma cada condição 'SE / ENTÃO' na próxima partida.";
  }

  const tempoTotalMs = Date.now() - tempoInicioPartida;

  // Envia a pontuação final para o portal
  window.parent.postMessage(
    {
      type: "vrgame:finish",
      score: pontos,
      maxScore: JOGADAS.length,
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