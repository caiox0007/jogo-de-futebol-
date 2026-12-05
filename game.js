"use strict";

/* =========================================================
   CHUTE PROGRAMADO — campo em perspectiva, canvas puro
   Sem bibliotecas externas. Contrato vrgame:ready / vrgame:finish
   ========================================================= */

const canvas = document.getElementById("campo");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;

const HUD_GOLS = document.getElementById("hud-gols");
const HUD_TEMPO = document.getElementById("hud-tempo");
const HUD_FORCA = document.getElementById("hud-forca");
const OVERLAY = document.getElementById("overlay");
const BTN_JOGAR = document.getElementById("btn-jogar");
const BTN_CHUTE = document.getElementById("btn-chute");

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* =========================================================
   PROJEÇÃO EM PERSPECTIVA
   x, y em 0..1 (y=0 é a linha do gol, y=1 é o fundo do campo)
   z = altura acima do gramado
   ========================================================= */
const CAMPO = { yFar: 168, yNear: 760, halfFar: 146, halfNear: 310, cx: W / 2 };

function proj(x, y, z) {
  z = z || 0;
  const hw = CAMPO.halfFar + (CAMPO.halfNear - CAMPO.halfFar) * y;
  return {
    x: CAMPO.cx + (x - 0.5) * 2 * hw,
    y: CAMPO.yFar + (CAMPO.yNear - CAMPO.yFar) * y - z * 2 * hw,
    hw: hw,
  };
}

/* =========================================================
   CONSTANTES DO JOGO
   ========================================================= */
const GOL = { x0: 0.335, x1: 0.665, alt: 0.17 };
const BOLA_R = 0.034;          // bola maior
const JOG_ALT = 0.135;
const TEMPO_MAX = 180;

const ALCANCE_DOMINIO = 0.115; // distância em que o jogador "gruda" a bola
const DISTANCIA_CHUTE = 0.17;

/* =========================================================
   ESTADO
   ========================================================= */
const estado = {
  rodando: false,
  fim: false,
  pausado: false,
  gols: 0,
  tempo: TEMPO_MAX,
  forca: 0,
  carregando: false,
  espera: 0,
  tremor: 0,
  msg: null,
  particulas: [],
};

const jogador = { x: 0.5, y: 0.8, fx: 0, fy: -1, passo: 0, movendo: false };
const bola = { x: 0.5, y: 0.62, z: 0, vx: 0, vy: 0, vz: 0, rot: 0 };
const goleiro = { x: 0.5, y: 0.045 };

/* Câmera: segue o jogador no eixo do campo (y) */
const camera = { y: 0.8, off: 0 };

const teclas = new Set();

/* Torcida pré-gerada (não pode sortear a cada frame, senão pisca) */
const torcida = [];
const CORES_TORCIDA = ["#f87171", "#fbbf24", "#60a5fa", "#a78bfa", "#34d399", "#e2e8f0"];
for (let i = 0; i < 320; i++) {
  torcida.push({
    x: Math.random() * W,
    y: 92 + Math.random() * 54,
    r: 1 + Math.random() * 1.7,
    c: CORES_TORCIDA[Math.floor(Math.random() * CORES_TORCIDA.length)],
  });
}

/* =========================================================
   UTILITÁRIOS
   ========================================================= */
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatarTempo(s) {
  const t = Math.max(0, Math.ceil(s));
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/* =========================================================
   ENTRADA
   ========================================================= */
const MAPA_TECLAS = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  w: "up", s: "down", a: "left", d: "right",
  W: "up", S: "down", A: "left", D: "right",
};

window.addEventListener("keydown", (e) => {
  const dir = MAPA_TECLAS[e.key];
  if (dir) {
    teclas.add(dir);
    e.preventDefault();
    return;
  }
  if (e.code === "Space" || e.key === " ") {
    e.preventDefault();
    if (e.repeat) return;
    if (!estado.rodando) iniciarJogo();
    else comecarCarga();
  }
});

window.addEventListener("keyup", (e) => {
  const dir = MAPA_TECLAS[e.key];
  if (dir) {
    teclas.delete(dir);
    e.preventDefault();
    return;
  }
  if (e.code === "Space" || e.key === " ") {
    e.preventDefault();
    soltarChute();
  }
});

window.addEventListener("blur", () => {
  teclas.clear();
  soltarChute();
});

/* Direcional do celular */
document.querySelectorAll(".dpad-btn").forEach((btn) => {
  const dir = btn.dataset.dir;
  const ativar = (e) => {
    e.preventDefault();
    teclas.add(dir);
  };
  const soltar = (e) => {
    e.preventDefault();
    teclas.delete(dir);
  };
  btn.addEventListener("pointerdown", ativar);
  btn.addEventListener("pointerup", soltar);
  btn.addEventListener("pointercancel", soltar);
  btn.addEventListener("pointerleave", soltar);
});

/* Botão de chute do celular */
BTN_CHUTE.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  comecarCarga();
});
BTN_CHUTE.addEventListener("pointerup", (e) => {
  e.preventDefault();
  soltarChute();
});
BTN_CHUTE.addEventListener("pointercancel", (e) => {
  e.preventDefault();
  soltarChute();
});

BTN_JOGAR.addEventListener("click", iniciarJogo);

document.addEventListener("visibilitychange", () => {
  estado.pausado = document.hidden;
});

/* =========================================================
   REGRAS
   ========================================================= */
function comecarCarga() {
  if (!estado.rodando || estado.fim || estado.espera > 0) return;
  if (dist(jogador, bola) > DISTANCIA_CHUTE) {
    estado.msg = { texto: "CHEGUE PERTO DA BOLA!", cor: "#f87171", t: 0.9 };
    return;
  }
  estado.carregando = true;
  estado.forca = 0.05;
}

function soltarChute() {
  if (!estado.carregando) return;
  estado.carregando = false;

  const f = estado.forca;
  const vel = 0.55 + f * 1.45;

  bola.vx = jogador.fx * vel;
  bola.vy = jogador.fy * vel;
  bola.vz = 0.12 + f * 0.85;

  estado.forca = 0;
  HUD_FORCA.textContent = "0%";
}

function marcarGol() {
  estado.gols++;
  HUD_GOLS.textContent = estado.gols;
  estado.tremor = 12;
  estado.espera = 1.1;
  estado.msg = { texto: "GOOOOOL!", cor: "#4ade80", t: 1.1 };

  for (let i = 0; i < 34; i++) {
    estado.particulas.push({
      x: bola.x,
      y: bola.y,
      z: bola.z + 0.02,
      vx: (Math.random() - 0.5) * 0.9,
      vy: (Math.random() - 0.5) * 0.9,
      vz: Math.random() * 0.9,
      vida: 0.9 + Math.random() * 0.6,
      cor: Math.random() > 0.5 ? "#facc15" : "#4ade80",
      tam: 0.004 + Math.random() * 0.006,
    });
  }
}

function reiniciarJogada() {
  bola.x = 0.5;
  bola.y = 0.62;
  bola.z = 0;
  bola.vx = 0;
  bola.vy = 0;
  bola.vz = 0;
  jogador.x = 0.5;
  jogador.y = 0.8;
  jogador.fx = 0;
  jogador.fy = -1;
  goleiro.x = 0.5;
  estado.forca = 0;
  estado.carregando = false;
  HUD_FORCA.textContent = "0%";
}

/* =========================================================
   ATUALIZAÇÃO
   ========================================================= */
function atualizar(dt) {
  if (!estado.rodando || estado.fim || estado.pausado) return;

  estado.tempo -= dt;
  if (estado.tempo <= 0) {
    estado.tempo = 0;
    finalizarJogo();
    return;
  }

  if (estado.espera > 0) {
    estado.espera -= dt;
    if (estado.espera <= 0) reiniciarJogada();
  } else {
    moverJogador(dt);
    moverBola(dt);
    moverGoleiro(dt);
  }

  if (estado.carregando) {
    estado.forca = Math.min(1, estado.forca + dt * 1.15);
    HUD_FORCA.textContent = `${Math.round(estado.forca * 100)}%`;
  }

  atualizarParticulas(dt);

  estado.tremor *= Math.pow(0.015, dt);
  if (estado.msg) {
    estado.msg.t -= dt;
    if (estado.msg.t <= 0) estado.msg = null;
  }

  HUD_TEMPO.textContent = formatarTempo(estado.tempo);
}

/* Câmera: acompanha o jogador com suavização e limite de rolagem */
function atualizarCamera(dt) {
  camera.y += (jogador.y - camera.y) * Math.min(1, dt * 5);

  const alvo = CAMPO.yFar + (CAMPO.yNear - CAMPO.yFar) * camera.y - H * 0.62;
  const limite = clamp(alvo, 0, 110);
  camera.off += (limite - camera.off) * Math.min(1, dt * 7);
}

function moverJogador(dt) {
  let ix = 0;
  let iy = 0;
  if (teclas.has("left")) ix -= 1;
  if (teclas.has("right")) ix += 1;
  if (teclas.has("up")) iy -= 1;
  if (teclas.has("down")) iy += 1;

  const len = Math.hypot(ix, iy);
  jogador.movendo = len > 0;

  if (len > 0) {
    ix /= len;
    iy /= len;
    jogador.fx = ix;
    jogador.fy = iy;
    jogador.passo += dt * 11;
  } else {
    jogador.passo *= Math.pow(0.0005, dt);
  }

  /* Carregando o chute, o jogador anda mais devagar (mais controle) */
  const vel = estado.carregando ? 0.34 : 0.62;

  jogador.x = clamp(jogador.x + ix * vel * dt, 0.03, 0.97);
  jogador.y = clamp(jogador.y + iy * vel * dt, 0.07, 0.97);

  conduzirBola(dt);
}

/* Condução magnética: a bola fica presa no pé enquanto você anda.
   Sem isso, encostar na bola a mandava quicando para longe. */
function conduzirBola(dt) {
  if (bola.z > 0.05) return;

  const d = dist(jogador, bola);
  if (d > ALCANCE_DOMINIO) return;

  /* Ponto logo à frente do jogador */
  const alvoX = jogador.x + jogador.fx * 0.055;
  const alvoY = jogador.y + jogador.fy * 0.055;

  /* Parado = toque leve; andando = bola colada */
  const rigidez = jogador.movendo ? 16 : 7;
  const t = Math.min(1, dt * rigidez);

  bola.x += (alvoX - bola.x) * t;
  bola.y += (alvoY - bola.y) * t;

  bola.vx *= Math.pow(0.02, dt);
  bola.vy *= Math.pow(0.02, dt);
}

function moverBola(dt) {
  bola.x += bola.vx * dt;
  bola.y += bola.vy * dt;
  bola.z += bola.vz * dt;

  bola.vz -= 2.8 * dt;
  if (bola.z <= 0) {
    bola.z = 0;
    bola.vz = bola.vz < -0.2 ? -bola.vz * 0.45 : 0;
  }

  const atrito = Math.pow(0.16, dt);
  bola.vx *= atrito;
  bola.vy *= atrito;
  if (Math.abs(bola.vx) < 0.008) bola.vx = 0;
  if (Math.abs(bola.vy) < 0.008) bola.vy = 0;

  bola.rot += Math.hypot(bola.vx, bola.vy) * dt * 16;

  /* Gol */
  if (bola.y <= 0.02 && bola.x > GOL.x0 && bola.x < GOL.x1 && bola.z < GOL.alt) {
    marcarGol();
    return;
  }

  /* Fora de campo */
  if (bola.x < -0.06 || bola.x > 1.06 || bola.y > 1.06 || bola.y < -0.06) {
    estado.espera = 0.7;
    estado.msg = { texto: "PRA FORA!", cor: "#f87171", t: 0.9 };
  }
}

function moverGoleiro(dt) {
  let alvo;

  if (bola.vy < -0.25 && bola.y < 0.6) {
    const t = bola.y / -bola.vy;
    alvo = bola.x + bola.vx * t;
  } else {
    alvo = 0.5 + (bola.x - 0.5) * 0.4;
  }

  alvo = clamp(alvo, GOL.x0 + 0.025, GOL.x1 - 0.025);
  const vel = 0.8;
  goleiro.x += clamp(alvo - goleiro.x, -vel * dt, vel * dt);

  /* Defesa */
  if (
    bola.y < 0.1 &&
    bola.vy < 0 &&
    bola.z < GOL.alt &&
    Math.abs(bola.x - goleiro.x) < 0.055
  ) {
    bola.vy = Math.abs(bola.vy) * 0.75;
    bola.vx = (bola.x - goleiro.x) * 3.2;
    bola.vz = 0.45;
    estado.tremor = 7;
    estado.msg = { texto: "DEFENDEU!", cor: "#f87171", t: 1 };
  }
}

function atualizarParticulas(dt) {
  for (let i = estado.particulas.length - 1; i >= 0; i--) {
    const p = estado.particulas[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.vz -= 2.2 * dt;
    p.vida -= dt;
    if (p.vida <= 0) estado.particulas.splice(i, 1);
  }
}

/* =========================================================
   DESENHO
   ========================================================= */
function desenhar() {
  ctx.save();

  if (estado.tremor > 0.3) {
    ctx.translate(
      (Math.random() - 0.5) * estado.tremor,
      (Math.random() - 0.5) * estado.tremor
    );
  }

  /* Estádio fixo na tela */
  desenharCeu();

  /* Campo e jogadores rolam com a câmera */
  ctx.save();
  ctx.translate(0, -camera.off);

  desenharCampo();
  desenharGol();
  desenharGoleiro();

  /* Ordem de pintura: quem está mais longe (y menor) desenha primeiro */
  const entidades = [
    { y: bola.y, f: desenharBola },
    { y: jogador.y, f: desenharJogador },
  ].sort((a, b) => a.y - b.y);
  entidades.forEach((e) => e.f());

  desenharParticulas();
  desenharMira();

  ctx.restore();

  /* Texto fica preso na tela */
  desenharMensagem();

  ctx.restore();
}

function desenharCeu() {
  const g = ctx.createLinearGradient(0, 0, 0, CAMPO.yFar);
  g.addColorStop(0, "#04060d");
  g.addColorStop(0.7, "#0a1428");
  g.addColorStop(1, "#0f1f3a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, CAMPO.yFar + 2);

  /* Refletores */
  [[58, 34], [W - 58, 34]].forEach(([fx, fy]) => {
    const r = ctx.createRadialGradient(fx, fy, 2, fx, fy, 150);
    r.addColorStop(0, "rgba(254, 249, 195, 0.55)");
    r.addColorStop(0.35, "rgba(254, 249, 195, 0.12)");
    r.addColorStop(1, "rgba(254, 249, 195, 0)");
    ctx.fillStyle = r;
    ctx.fillRect(fx - 150, fy - 150, 300, 300);

    ctx.fillStyle = "#fef9c3";
    rr(fx - 16, fy - 6, 32, 12, 3);
    ctx.fill();
  });

  /* Arquibancada */
  ctx.fillStyle = "#0b1424";
  ctx.fillRect(0, 88, W, 62);

  torcida.forEach((t) => {
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = t.c;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  /* Placa de LED */
  const led = ctx.createLinearGradient(0, 0, W, 0);
  led.addColorStop(0, "#1d4ed8");
  led.addColorStop(0.5, "#0ea5e9");
  led.addColorStop(1, "#1d4ed8");
  ctx.fillStyle = led;
  ctx.fillRect(0, 150, W, 18);

  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = "bold 9px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("★ GRANDE FINAL NOTURNA ★ CHUTE PROGRAMADO ★", W / 2, 159.5);
}

function desenharCampo() {
  const FAIXAS = 18;

  for (let i = 0; i < FAIXAS; i++) {
    const y0 = i / FAIXAS;
    const y1 = (i + 1) / FAIXAS;
    const a = proj(0, y0);
    const b = proj(1, y0);
    const c = proj(1, y1);
    const d = proj(0, y1);

    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? "#1c7a3c" : "#176a33";
    ctx.fill();
  }

  /* Continuação do gramado para baixo (a câmera pode rolar) */
  ctx.fillStyle = "#176a33";
  ctx.fillRect(-200, CAMPO.yNear - 1, W + 400, 500);

  /* Escurecimento nas laterais (profundidade) */
  const vin = ctx.createLinearGradient(0, CAMPO.yFar, 0, CAMPO.yNear);
  vin.addColorStop(0, "rgba(0,0,0,0.35)");
  vin.addColorStop(0.5, "rgba(0,0,0,0.05)");
  vin.addColorStop(1, "rgba(0,0,0,0.25)");
  ctx.fillStyle = vin;
  ctx.fillRect(0, CAMPO.yFar, W, CAMPO.yNear - CAMPO.yFar);

  /* Linhas do campo */
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 2;

  const linha = (x0, y0, x1, y1) => {
    const a = proj(x0, y0);
    const b = proj(x1, y1);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };

  linha(0, 0, 1, 0);
  linha(0, 0, 0, 1);
  linha(1, 0, 1, 1);

  /* Grande área */
  linha(0.22, 0, 0.22, 0.3);
  linha(0.78, 0, 0.78, 0.3);
  linha(0.22, 0.3, 0.78, 0.3);

  /* Pequena área */
  linha(0.31, 0, 0.31, 0.11);
  linha(0.69, 0, 0.69, 0.11);
  linha(0.31, 0.11, 0.69, 0.11);

  /* Marca do pênalti */
  const p = proj(0.5, 0.22);
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.beginPath();
  ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function desenharGol() {
  const baseE = proj(GOL.x0, 0, 0);
  const baseD = proj(GOL.x1, 0, 0);
  const topoE = proj(GOL.x0, 0, GOL.alt);
  const topoD = proj(GOL.x1, 0, GOL.alt);

  /* Rede */
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 1;

  for (let i = 1; i < 10; i++) {
    const t = i / 10;
    const x = GOL.x0 + (GOL.x1 - GOL.x0) * t;
    const b = proj(x, 0, 0);
    const tp = proj(x, 0, GOL.alt);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(tp.x, tp.y);
    ctx.stroke();
  }

  for (let i = 1; i < 5; i++) {
    const z = (GOL.alt / 5) * i;
    const e = proj(GOL.x0, 0, z);
    const d = proj(GOL.x1, 0, z);
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(d.x, d.y);
    ctx.stroke();
  }

  /* Traves */
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.moveTo(baseE.x, baseE.y);
  ctx.lineTo(topoE.x, topoE.y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(baseD.x, baseD.y);
  ctx.lineTo(topoD.x, topoD.y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(topoE.x, topoE.y);
  ctx.lineTo(topoD.x, topoD.y);
  ctx.stroke();

  ctx.lineCap = "butt";
}

function desenharGoleiro() {
  const base = proj(goleiro.x, goleiro.y);
  const topo = proj(goleiro.x, goleiro.y, 0.11);
  const altura = base.y - topo.y;
  const larg = base.hw * 0.06;

  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, larg * 1.6, larg * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();

  /* Braços abertos */
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = Math.max(3, larg * 0.5);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(base.x - larg * 1.5, base.y - altura * 0.62);
  ctx.lineTo(base.x + larg * 1.5, base.y - altura * 0.62);
  ctx.stroke();

  /* Corpo */
  ctx.fillStyle = "#facc15";
  rr(base.x - larg * 0.7, base.y - altura * 0.72, larg * 1.4, altura * 0.5, larg * 0.3);
  ctx.fill();

  /* Cabeça */
  ctx.fillStyle = "#f5c9a0";
  ctx.beginPath();
  ctx.arc(base.x, base.y - altura * 0.85, larg * 0.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineCap = "butt";
}

function desenharJogador() {
  const base = proj(jogador.x, jogador.y);
  const topo = proj(jogador.x, jogador.y, JOG_ALT);
  const altura = base.y - topo.y;
  const larg = base.hw * 0.075;

  /* Sombra */
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, larg * 1.5, larg * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();

  /* Pernas */
  const bal = Math.sin(jogador.passo) * larg * 0.55;
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = Math.max(3, larg * 0.45);
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.moveTo(base.x - larg * 0.34, base.y - altura * 0.44);
  ctx.lineTo(base.x - larg * 0.34 + bal, base.y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(base.x + larg * 0.34, base.y - altura * 0.44);
  ctx.lineTo(base.x + larg * 0.34 - bal, base.y);
  ctx.stroke();

  /* Camisa */
  const corpoY = base.y - altura * 0.8;
  ctx.fillStyle = "#f8fafc";
  rr(base.x - larg * 0.66, corpoY, larg * 1.32, altura * 0.44, larg * 0.34);
  ctx.fill();

  ctx.fillStyle = "#2563eb";
  rr(base.x - larg * 0.66, corpoY + altura * 0.16, larg * 1.32, altura * 0.1, larg * 0.1);
  ctx.fill();

  /* Braços */
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = Math.max(3, larg * 0.4);
  ctx.beginPath();
  ctx.moveTo(base.x - larg * 0.66, corpoY + altura * 0.08);
  ctx.lineTo(base.x - larg * 1.05, corpoY + altura * 0.3 + bal * 0.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(base.x + larg * 0.66, corpoY + altura * 0.08);
  ctx.lineTo(base.x + larg * 1.05, corpoY + altura * 0.3 - bal * 0.4);
  ctx.stroke();

  /* Cabeça */
  ctx.fillStyle = "#f5c9a0";
  ctx.beginPath();
  ctx.arc(base.x, base.y - altura * 0.9, larg * 0.54, 0, Math.PI * 2);
  ctx.fill();

  /* Cabelo */
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.arc(base.x, base.y - altura * 0.95, larg * 0.54, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();

  ctx.lineCap = "butt";
}

function desenharBola() {
  const base = proj(bola.x, bola.y);
  const r = base.hw * BOLA_R;
  const py = base.y - bola.z * 2 * base.hw;

  /* Sombra no gramado */
  const esc = 1 - Math.min(0.55, bola.z * 1.8);
  ctx.fillStyle = `rgba(0,0,0,${0.38 * esc})`;
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, r * 1.1 * esc, r * 0.42 * esc, 0, 0, Math.PI * 2);
  ctx.fill();

  /* Bola */
  const g = ctx.createRadialGradient(
    base.x - r * 0.35, py - r * 0.35, r * 0.1,
    base.x, py, r * 1.1
  );
  g.addColorStop(0, "#ffffff");
  g.addColorStop(1, "#c3ceda");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(base.x, py, r, 0, Math.PI * 2);
  ctx.fill();

  /* Contorno para destacar do gramado */
  ctx.strokeStyle = "rgba(15,23,42,0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  /* Gomos */
  ctx.fillStyle = "#1e293b";
  for (let i = 0; i < 3; i++) {
    const a = bola.rot + i * 2.1;
    ctx.beginPath();
    ctx.arc(base.x + Math.cos(a) * r * 0.45, py + Math.sin(a) * r * 0.45, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
}

function desenharParticulas() {
  estado.particulas.forEach((p) => {
    const pr = proj(p.x, p.y, p.z);
    ctx.globalAlpha = Math.min(1, p.vida);
    ctx.fillStyle = p.cor;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, p.tam * pr.hw, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function desenharMira() {
  if (!estado.carregando) return;

  const comp = 0.1 + estado.forca * 0.24;
  const ax = clamp(bola.x + jogador.fx * comp, -0.1, 1.1);
  const ay = clamp(bola.y + jogador.fy * comp, -0.1, 1.1);

  const a = proj(bola.x, bola.y);
  const b = proj(ax, ay);

  ctx.strokeStyle = `rgba(250, 204, 21, ${0.45 + estado.forca * 0.55})`;
  ctx.lineWidth = 3 + estado.forca * 4;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = `rgba(250, 204, 21, ${0.5 + estado.forca * 0.5})`;
  ctx.beginPath();
  ctx.arc(b.x, b.y, 5 + estado.forca * 5, 0, Math.PI * 2);
  ctx.fill();
}

function desenharMensagem() {
  if (!estado.msg) return;

  const m = estado.msg;
  const alpha = Math.min(1, m.t * 2.2);

  ctx.globalAlpha = alpha;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 34px system-ui, sans-serif";
  ctx.lineWidth = 6;
  ctx.strokeStyle = "rgba(0,0,0,0.65)";
  ctx.strokeText(m.texto, W / 2, 250);
  ctx.fillStyle = m.cor;
  ctx.fillText(m.texto, W / 2, 250);
  ctx.globalAlpha = 1;
}

/* =========================================================
   CICLO DE VIDA
   ========================================================= */
function iniciarJogo() {
  estado.rodando = true;
  estado.fim = false;
  estado.gols = 0;
  estado.tempo = TEMPO_MAX;
  estado.particulas.length = 0;
  estado.msg = null;
  estado.espera = 0;

  HUD_GOLS.textContent = "0";
  HUD_TEMPO.textContent = formatarTempo(TEMPO_MAX);
  HUD_FORCA.textContent = "0%";

  OVERLAY.classList.add("escondido");
  reiniciarJogada();
  camera.y = jogador.y;
}

function finalizarJogo() {
  if (estado.fim) return;
  estado.fim = true;
  estado.rodando = false;
  estado.carregando = false;
  teclas.clear();

  OVERLAY.classList.remove("escondido");
  const card = OVERLAY.querySelector(".overlay-card");
  card.innerHTML = `
    <span class="tag">FIM DE JOGO</span>
    <h1>${estado.gols} ${estado.gols === 1 ? "GOL" : "GOLS"}</h1>
    <p class="sub">${
      estado.gols >= 8
        ? "Artilheiro da noite! Que categoria."
        : estado.gols >= 4
        ? "Boa partida! Você achou os espaços."
        : "Tente conduzir a bola para mais perto do gol antes de chutar."
    }</p>
    <button type="button" class="btn" id="btn-reiniciar">JOGAR NOVAMENTE 🔄</button>
  `;
  card.querySelector("#btn-reiniciar").addEventListener("click", iniciarJogo);

  window.parent.postMessage(
    {
      type: "vrgame:finish",
      score: estado.gols,
      maxScore: 10,
      timeMs: TEMPO_MAX * 1000,
      detail: { jogo: "chute-programado" },
    },
    "*"
  );
}

/* =========================================================
   LOOP
   ========================================================= */
let ultimo = 0;

function loop(ts) {
  requestAnimationFrame(loop);
  if (!ultimo) ultimo = ts;
  const dt = Math.min((ts - ultimo) / 1000, 0.05);
  ultimo = ts;

  atualizar(dt);
  atualizarCamera(dt);
  desenhar();
}

requestAnimationFrame(loop);

window.parent.postMessage({ type: "vrgame:ready" }, "*");
