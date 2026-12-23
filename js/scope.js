// Visão telescópica: ocular com sombra de borda, retículo de precisão e transição suave.
//
// Como nas lunetas táticas de segundo plano focal (por exemplo, a da Locomotiva .50), o retículo é
// calibrado na ampliação máxima: nela, 1 mil (milirradiano) na tela corresponde exatamente a
// 1 mil no mundo, e os pontos servem para compensar a queda do projétil e o desvio do vento.
// O retículo mantém o mesmo tamanho em qualquer ampliação e fica sempre no centro da tela. Nas
// lunetas de primeiro plano focal (reticleFFP) ele cresce junto com a imagem e vale em todas.
// só a sombra da ocular acompanha levemente o movimento.

import { magOf } from './config.js';

const RETICLES = {
  // mil-dot: padrão das lunetas táticas de rifles de longo alcance (Seresta e Locomotiva .50)
  mildot(ctx, cx, cy, mil, R, ink) {
    const thin = Math.max(1.2, mil * 0.04);
    const post = Math.max(3.5, mil * 0.34);
    ctx.fillStyle = ink;
    // linhas finas até 5 mils, postes grossos dali até a borda
    ctx.fillRect(cx - 5 * mil, cy - thin / 2, 10 * mil, thin);
    ctx.fillRect(cx - thin / 2, cy - 5 * mil, thin, 10 * mil);
    ctx.fillRect(cx - R, cy - post / 2, R - 5 * mil, post);
    ctx.fillRect(cx + 5 * mil, cy - post / 2, R - 5 * mil, post);
    ctx.fillRect(cx - post / 2, cy + 5 * mil, post, R - 5 * mil);
    ctx.fillRect(cx - post / 2, cy - R, post, R - 5 * mil);
    // pontos a cada 1 mil (diâmetro de 0,25 mil)
    const dot = Math.max(2, mil * 0.125);
    for (let i = -4; i <= 4; i++) {
      if (!i) continue;
      for (const [x, y] of [[cx + i * mil, cy], [cx, cy + i * mil]]) {
        ctx.beginPath();
        ctx.ellipse(x, y, dot * (y === cy ? 0.8 : 1), dot * (y === cy ? 1 : 0.8), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  },
  // prisma 4×: chevron vermelho iluminado e marcas de queda abaixo dele
  prisma(ctx, cx, cy, mil, R, ink) {
    const q = mil, red = ink === '#0b0c0d' ? '#ff2a1a' : ink; // medidas reais: barras a 10, 15, 20 e 25 mil
    ctx.strokeStyle = red; ctx.lineWidth = Math.max(2, q * 0.9); ctx.lineJoin = 'miter';
    ctx.beginPath(); ctx.moveTo(cx - 4 * q, cy + 6 * q); ctx.lineTo(cx, cy); ctx.lineTo(cx + 4 * q, cy + 6 * q); ctx.stroke();
    ctx.fillStyle = ink;
    const lw = Math.max(1.2, q * 0.3);
    ctx.fillRect(cx - lw / 2, cy + 8 * q, lw, 19 * q);
    [8, 6.4, 5, 4].forEach((w, i) => ctx.fillRect(cx - w * q / 2, cy + (10 + i * 5) * q - lw / 2, w * q, lw));
    for (const s of [-1, 1]) ctx.fillRect(s < 0 ? cx - R : cx + R * 0.62, cy - q * 0.8, R * 0.38, q * 1.6);
  },
  // LPVO: ponto central aceso, ferradura e cruz fina com marcas
  lpvo(ctx, cx, cy, mil, R, ink) {
    const q = mil, red = ink === '#0b0c0d' ? '#ff2a1a' : ink;
    ctx.strokeStyle = red; ctx.lineWidth = Math.max(2, q * 0.8);
    ctx.beginPath(); ctx.arc(cx, cy, 9 * q, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
    ctx.fillStyle = red; ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.8, q * 0.7), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ink;
    const lw = Math.max(1.1, q * 0.25), post = Math.max(3, q * 1.4);
    for (const s of [-1, 1]) { ctx.fillRect(s < 0 ? cx - 45 * q : cx + 12 * q, cy - lw / 2, 33 * q, lw); ctx.fillRect(s < 0 ? cx - R : cx + 45 * q, cy - post / 2, R - 45 * q, post); }
    ctx.fillRect(cx - lw / 2, cy + 12 * q, lw, 33 * q);
    ctx.fillRect(cx - post / 2, cy + 45 * q, post, R - 45 * q);
    for (let i = 0; i < 4; i++) { const w = (7 - i) * q; ctx.fillRect(cx - w / 2, cy + (15 + i * 5) * q - lw / 2, w, lw); for (const s of [-1, 1]) ctx.fillRect(cx + s * (15 + i * 5) * q - lw / 2, cy - 1.6 * q, lw, 3.2 * q); }
  },
  // digital: cruz aberta e cantos, para a mira noturna e térmica
  digital(ctx, cx, cy, mil, R, ink) {
    const q = R / 150, lw = Math.max(1.6, q * 0.9); // os braços vão de 10 a 70 mil, com um traço a cada 10
    ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineWidth = lw;
    for (const s of [-1, 1]) {
      ctx.fillRect(s < 0 ? cx - 70 * mil : cx + 10 * mil, cy - lw / 2, 60 * mil, lw); ctx.fillRect(cx - lw / 2, s < 0 ? cy - 70 * mil : cy + 10 * mil, lw, 60 * mil);
      for (let i = 2; i <= 7; i++) { const h = 2.5 * mil; ctx.fillRect(cx + s * i * 10 * mil - lw / 2, cy - h, lw, h * 2); ctx.fillRect(cx - h, cy + s * i * 10 * mil - lw / 2, h * 2, lw); }
    }
    ctx.fillRect(cx - lw * 0.8, cy - lw * 0.8, lw * 1.6, lw * 1.6);
    const e = Math.max(90 * mil, 62 * q), k = 14 * q;
    for (const a of [-1, 1]) for (const b of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + a * e, cy + b * (e - k)); ctx.lineTo(cx + a * e, cy + b * e); ctx.lineTo(cx + a * (e - k), cy + b * e); ctx.stroke(); }
  },
  // chevrons (Telégrafo-63; id interno 'pso'): chevron principal, três chevrons de correção, escala de deriva e curva de distância
  pso(ctx, cx, cy, mil, R, ink) {
    const lw = Math.max(1.8, mil * 0.08);
    ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = lw; ctx.lineJoin = 'miter';
    const chev = (y, w, h) => { ctx.beginPath(); ctx.moveTo(cx - w, y + h); ctx.lineTo(cx, y); ctx.lineTo(cx + w, y + h); ctx.stroke(); };
    chev(cy, 1.2 * mil, 2 * mil);
    for (let i = 1; i <= 3; i++) chev(cy + (2.3 + i * 1.2) * mil, 0.6 * mil, 0.9 * mil);
    // escala de deriva: marcas a cada 1 mil, maiores a cada 5
    ctx.beginPath(); ctx.moveTo(cx - 10 * mil, cy + 2 * mil); ctx.lineTo(cx - 1.2 * mil, cy + 2 * mil);
    ctx.moveTo(cx + 1.2 * mil, cy + 2 * mil); ctx.lineTo(cx + 10 * mil, cy + 2 * mil); ctx.stroke();
    for (let i = 1; i <= 10; i++) for (const sx of [-1, 1]) {
      const h = i % 5 === 0 ? 1.1 : 0.55;
      ctx.beginPath(); ctx.moveTo(cx + sx * i * mil, cy + 2 * mil); ctx.lineTo(cx + sx * i * mil, cy + (2 - h) * mil); ctx.stroke();
    }
    // curva de distância: altura aparente de um alvo de 1,70 m entre 200 e 1.000 m
    const X = (n) => cx + (-9.2 + (n - 2) * 0.8) * mil, base = cy + 10.8 * mil;
    ctx.beginPath();
    for (let n = 2; n <= 10.01; n += 0.25) { const y = base - (17 / n) * mil; n > 2 ? ctx.lineTo(X(n), y) : ctx.moveTo(X(n), y); }
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(2), base); ctx.lineTo(X(10), base); ctx.stroke();
    ctx.font = `${Math.max(8, mil * 0.8)}px sans-serif`; ctx.textAlign = 'center';
    for (const n of [2, 4, 6, 8, 10]) ctx.fillText(String(n), X(n), base + mil * 1.05);
  },
  // árvore (mrad): cruz fina com marcas de 0,5 mil e linhas de pontos de deriva abaixo do centro
  tree(ctx, cx, cy, mil, R, ink) {
    const thin = Math.max(1, mil * 0.03);
    const post = Math.max(3, mil * 0.3);
    ctx.fillStyle = ink;
    ctx.fillRect(cx - 10 * mil, cy - thin / 2, 20 * mil, thin);
    ctx.fillRect(cx - thin / 2, cy - 6 * mil, thin, 16 * mil);
    ctx.fillRect(cx - R, cy - post / 2, R - 10 * mil, post);
    ctx.fillRect(cx + 10 * mil, cy - post / 2, R - 10 * mil, post);
    ctx.fillRect(cx - post / 2, cy - R, post, R - 6 * mil);
    ctx.fillRect(cx - post / 2, cy + 10 * mil, post, R - 10 * mil);
    for (let i = 1; i <= 20; i++) {
      const m = i * 0.5, big = i % 2 === 0;
      const h = (big ? 0.35 : 0.2) * mil;
      for (const sx of [-1, 1]) if (m <= 10) ctx.fillRect(cx + sx * m * mil - thin / 2, cy - h, thin, h * 2);
      if (m <= 6) ctx.fillRect(cx - h, cy - m * mil - thin / 2, h * 2, thin);
    }
    const dot = Math.max(1.4, mil * 0.08);
    for (let row = 1; row <= 10; row++) {
      ctx.fillRect(cx - 0.4 * mil, cy + row * mil - thin / 2, 0.8 * mil, thin); // linha de elevação
      const n = Math.min(10, 1 + Math.ceil(row * 0.8));
      for (let j = 1; j <= n; j++) for (const sx of [-1, 1]) {
        ctx.beginPath(); ctx.arc(cx + sx * j * mil, cy + row * mil, dot, 0, Math.PI * 2); ctx.fill();
      }
      if (row % 2 === 0) { ctx.font = `${Math.max(8, mil * 0.55)}px sans-serif`; ctx.textAlign = 'left'; ctx.fillText(String(row), cx + (n + 0.6) * mil, cy + row * mil + mil * 0.2); }
    }
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(1, mil * 0.06), 0, Math.PI * 2); ctx.fill();
  },
  // árvore iluminada (Águia, FFP): régua horizontal de ±10,5 mil, haste de 2 mil acima a 34 mil abaixo
  // do centro, réguas de deriva nas linhas pares e fileiras de pontos nas ímpares até 10 mil.
  arvore(ctx, cx, cy, mil, R, ink) {
    const main = ink === '#0b0c0d', red = main ? '#ff3326' : ink;
    const lw = Math.max(1.15, mil * 0.06), px = (v) => cx + v * mil, py = (v) => cy + v * mil;
    const H = (x0, x1, y) => ctx.fillRect(px(x0), py(y) - lw / 2, (x1 - x0) * mil, lw);
    const V = (x, y0, y1) => ctx.fillRect(px(x) - lw / 2, py(y0), lw, (y1 - y0) * mil);
    const fine = mil >= 6; // com pouca ampliação as subdivisões virariam um borrão
    ctx.fillStyle = red;
    for (const s of [-1, 1]) {
      H(s < 0 ? -10.5 : 0.27, s < 0 ? -0.27 : 10.5, 0);
      for (let i = 1; i <= 10; i++) V(s * i, -0.25, 0.25);
      if (fine) for (let i = 0; i <= 10; i++) V(s * (i + 0.5), -0.12, 0); // meias marcas só para cima
    }
    V(0, -2, -0.27); V(0, 0.27, 34);
    for (let k = -4; k <= 68; k++) {
      if (!k) continue;
      const y = k / 2;
      if (k % 2 === 0) H(-0.25, 0.25, y); else if (fine) H(-0.12, 0.12, y);
    }
    const c = Math.max(1.1, mil * 0.07); // ponto central, isolado pela abertura da cruz
    ctx.fillRect(cx - c / 2, cy - c / 2, c, c);
    for (let y = 1; y <= 10; y++) {
      const w = Math.ceil(y / 2);
      if (y % 2) { // fileira de pontos a cada 0,5 mil, os inteiros mais fortes
        for (let i = 1; i <= w * 2; i++) for (const s of [-1, 1]) {
          if (i % 2 && !fine) continue;
          const q = i % 2 ? Math.max(0.8, mil * 0.055) : Math.max(1.1, mil * 0.09);
          ctx.fillRect(px((s * i) / 2) - q / 2, py(y) - q / 2, q, q);
        }
      } else { // régua: inteiros cruzam a linha, meios para cima, quartos para baixo
        H(-w, w, y);
        for (let i = 1; i <= w * 4; i++) for (const s of [-1, 1]) {
          const x = (s * i) / 4;
          if (i % 4 === 0) V(x, y - 0.25, y + 0.25);
          else if (fine) { if (i % 2 === 0) V(x, y - 0.12, y); else V(x, y, y + 0.1); }
        }
      }
    }
    const fs = Math.max(6.5, mil * 0.62); // no celular a fonte não passa do limite de leitura
    if (mil >= 5.5) {
      ctx.font = `${fs}px Arial, Helvetica, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = 2; i <= 10; i += 2) {
        for (const s of [-1, 1]) { ctx.fillText(String(i), px(s * i), py(0.57)); ctx.fillText(String(i), px(s * (i / 2 + 0.65)), py(i + 0.03)); }
      }
      for (let i = 12; i <= 34; i += 2) ctx.fillText(String(i), px(1.55), py(i + 0.03));
      ctx.textBaseline = 'alphabetic';
    }
    // postes laterais vazados, com a ponta voltada para o centro
    ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.1, mil * 0.11); ctx.lineJoin = 'miter';
    const far = R / mil + 1;
    if (far > 11.1) for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(px(s * far), py(-0.37)); ctx.lineTo(px(s * 11.45), py(-0.37)); ctx.lineTo(px(s * 11.07), cy);
      ctx.lineTo(px(s * 11.45), py(0.37)); ctx.lineTo(px(s * far), py(0.37)); ctx.stroke();
    }
  },
  // grade (Boreal, FFP): centro aberto com ponto, marcas de 0,2 mil e pontos de vento de 0,5 em 0,5 mil
  grade(ctx, cx, cy, mil, R, ink) {
    const lw = Math.max(0.9, mil * 0.035), px = (v) => cx + v * mil, py = (v) => cy + v * mil;
    const fine = mil >= 14, half = mil >= 6;
    ctx.fillStyle = ink;
    const H = (x0, x1, y, t = lw) => ctx.fillRect(px(x0), py(y) - t / 2, (x1 - x0) * mil, t);
    const V = (x, y0, y1, t = lw) => ctx.fillRect(px(x) - t / 2, py(y0), t, (y1 - y0) * mil);
    H(-10, -0.2, 0); H(0.2, 10, 0); V(0, -5, -0.2); V(0, 0.2, 12);
    for (let k = 1; k <= 60; k++) {
      const m = k / 5, one = k % 5 === 0;
      if (!one && !fine) continue;
      const h = one ? 0.28 : 0.11;
      if (m <= 10) for (const s of [-1, 1]) V(s * m, -h, h);
      if (m <= 5) H(-h, h, -m);
      H(-h, h, m);
    }
    for (let y = 1; y <= 12; y++) {
      const w = Math.min(6, 1 + Math.floor(y / 2));
      for (let i = 1; i <= w * 2; i++) {
        if (i % 2 && !half) continue;
        const q = i % 2 ? Math.max(0.6, mil * 0.03) : Math.max(0.9, mil * 0.055);
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(px((s * i) / 2), py(y), q, 0, Math.PI * 2); ctx.fill(); }
      }
      if (mil * 0.5 >= 5 && y % 2 === 0) { ctx.font = `${mil * 0.5}px Arial, Helvetica, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(String(y), px(w + 0.35), py(y + 0.03)); }
    }
    if (mil * 0.5 >= 5) { ctx.textAlign = 'center'; for (let i = 2; i <= 8; i += 2) for (const s of [-1, 1]) ctx.fillText(String(i), px(s * i), py(-0.62)); }
    ctx.textBaseline = 'alphabetic';
    const t = Math.max(3, mil * 0.3), far = R / mil + 1;
    if (far > 10) { H(-far, -10, 0, t); H(10, far, 0, t); }
    if (far > 12) V(0, 12, far, t);
    ctx.fillStyle = ink === '#0b0c0d' ? '#e5261c' : ink;
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(0.9, mil * 0.04), 0, Math.PI * 2); ctx.fill();
  },
  // malha (Lince, FFP): ponto isolado, réguas com escala de 0,1 mil entre 5 e 6, triângulos de meio mil
  // e pontos de queda e vento abaixo do centro
  malha(ctx, cx, cy, mil, R, ink) {
    const lw = Math.max(0.9, mil * 0.035), px = (v) => cx + v * mil, py = (v) => cy + v * mil;
    const fine = mil >= 13, half = mil >= 9;
    const H = (x0, x1, y) => ctx.fillRect(px(x0), py(y) - lw / 2, (x1 - x0) * mil, lw);
    const V = (x, y0, y1) => ctx.fillRect(px(x) - lw / 2, py(y0), lw, (y1 - y0) * mil);
    const dot = (x, y, r, min) => { ctx.beginPath(); ctx.arc(px(x), py(y), Math.max(min, r * mil), 0, Math.PI * 2); ctx.fill(); };
    ctx.fillStyle = ink;
    H(-12, -0.19, 0); H(0.19, 12, 0); V(0, -6, -0.19);
    for (const s of [-1, 1]) {
      for (let i = 1; i <= 12; i++) V(s * i, -0.3, 0.3);
      if (fine) for (let k = 2; k < 25; k++) if (k % 5) V((s * k) / 5, 0, k === 2 ? 0.09 : 0.15); // 0,2 mil, para baixo
      if (half) for (let i = 0; i < 5; i++) { // triângulos de meio mil
        const x = s * (i + 0.5); ctx.beginPath(); ctx.moveTo(px(x - 0.06), py(-0.15)); ctx.lineTo(px(x + 0.06), py(-0.15)); ctx.lineTo(px(x), py(-0.03)); ctx.fill();
      }
      if (fine) for (let k = 1; k < 10; k++) { if (k % 2) V(s * (5 + k / 10), -0.15, 0); else V(s * (5 + k / 10), 0, 0.15); } // escala de 0,1 mil
      if (half) for (let i = 6; i < 12; i++) V(s * (i + 0.5), -0.15, 0.15);
    }
    for (let i = 1; i <= 6; i++) { H(-0.3, 0.3, -i); if (half && i > 1 && i < 6) H(-0.15, 0.15, -i + 0.5); }
    if (fine) {
      H(-0.05, 0.05, -0.4); H(-0.1, 0.1, -0.6); H(-0.1, 0.1, -0.8);
      for (let k = 1; k < 10; k++) { if (k % 2) H(0, 0.15, -5 - k / 10); else H(-0.15, 0, -5 - k / 10); }
    }
    // haste de baixo: interrompida em cada mil inteiro, onde fica um ponto
    for (let i = 0; i < 12; i++) V(0, i + (i ? 0.1 : 0.19), i + 0.9);
    if (fine) for (let k = 2; k < 60; k++) if (k % 5) H(k === 2 ? -0.05 : -0.1, k === 2 ? 0.05 : 0.1, k / 5);
    for (let y = 1; mil >= 7 && y <= 12; y++) { // em ampliação baixa os pontos virariam uma mancha sobre o alvo
      dot(0, y, 0.03, 0.7); H(-0.2, -0.1, y); H(0.1, 0.2, y);
      if (y > 10) continue;
      const w = y < 5 ? 3 : 4;
      for (let k = 2; k <= w * 5; k++) { const one = k % 5 === 0; if (one || fine) for (const s of [-1, 1]) dot((s * k) / 5, y, one ? 0.05 : 0.027, one ? 0.9 : 0.55); }
      if (half) for (let i = 0; i < (y > 5 ? 4 : 3); i++) for (const s of [-1, 1]) dot(s * (i + 0.5), y - 0.5, 0.032, 0.6);
    }
    const fs = Math.max(6.5, mil * 0.3);
    if (mil >= 7) {
      ctx.font = `${fs}px Arial, Helvetica, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const i of [2, 4, 6]) { for (const s of [-1, 1]) ctx.fillText(String(i), px(s * i), py(-0.59)); ctx.fillText(String(i), px(-0.54), py(-i)); }
      for (const i of [2, 4, 6, 8, 10]) for (const s of [-1, 1]) ctx.fillText(String(i), px(s * ((i < 5 ? 3 : 4) + 0.32)), py(i));
      ctx.textBaseline = 'alphabetic';
    }
    const t = Math.max(3, mil * 0.3), far = R / mil + 1;
    if (far > 12) { ctx.fillRect(cx - R, cy - t / 2, R - 12 * mil, t); ctx.fillRect(cx + 12 * mil, cy - t / 2, R - 12 * mil, t); ctx.fillRect(cx - t / 2, cy + 12 * mil, t, R - 12 * mil); }
    dot(0, 0, 0.045, 1);
  },
  // postes (Cume): três postes grossos, cruz fina e ponto central aceso
  postes(ctx, cx, cy, mil, R, ink) {
    const t = Math.max(3.5, mil * 0.5), lw = Math.max(1.1, mil * 0.06), g = 4 * mil;
    ctx.fillStyle = ink;
    ctx.fillRect(cx - R, cy - t / 2, R - g, t); ctx.fillRect(cx + g, cy - t / 2, R - g, t); ctx.fillRect(cx - t / 2, cy + g, t, R - g);
    ctx.fillRect(cx - g, cy - lw / 2, 2 * g, lw); ctx.fillRect(cx - lw / 2, cy - R, lw, R + g);
    ctx.fillStyle = ink === '#0b0c0d' ? '#ff2a1a' : ink;
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.8, mil * 0.13), 0, Math.PI * 2); ctx.fill();
  },
};

export class ScopeView {
  constructor() {
    const root = document.createElement('div');
    root.id = 'scope2';
    root.className = 'hidden';
    root.innerHTML = '<canvas></canvas><div class="sc-tunnel"></div><div class="sc-lens"></div><div class="sc-mag"></div>';
    document.getElementById('hud').appendChild(root);
    this.root = root;
    this.canvas = root.querySelector('canvas');
    this.tunnel = root.querySelector('.sc-tunnel');
    this.mag = root.querySelector('.sc-mag');
    this.key = '';
    this.shift = { x: 0, y: 0 };
  }

  // t: progresso da transição (0 = visão normal, 1 = luneta plena); fov em graus (vertical)
  update(t, fov, baseFov, def, mdx, mdy, dt) {
    const on = t > 0.02;
    this.root.classList.toggle('hidden', !on);
    document.body.classList.toggle('scoped', t > 0.6);
    if (!on) return;
    const W = window.innerWidth, H = window.innerHeight;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    // fechamento do túnel (aproximação do olho) e revelação da imagem ampliada
    const reveal = Math.min(1, Math.max(0, (t - 0.45) / 0.45));
    this.root.style.setProperty('--tunnel', String(Math.min(1, t / 0.5)));
    this.root.style.setProperty('--reveal', String(reveal));
    // sombra da ocular: desloca-se um pouco com o movimento rápido e volta ao centro
    const k = Math.min(1, dt * 7);
    this.shift.x += (Math.max(-1, Math.min(1, -mdx * 0.02)) * 0.9 - this.shift.x) * k;
    this.shift.y += (Math.max(-1, Math.min(1, -mdy * 0.02)) * 0.9 - this.shift.y) * k;
    const R = Math.min(W, H) * 0.47;
    this.root.style.setProperty('--r', `${R}px`);
    this.root.style.setProperty('--sx', `${this.shift.x * R * 0.06}px`);
    this.root.style.setProperty('--sy', `${this.shift.y * R * 0.06}px`);
    this.mag.textContent = `${magOf(fov).toFixed(1).replace('.0', '').replace('.', ',')}×${def.zoomModes ? (this.mode === 'noturna' ? ' · NOTURNA' : ' · TÉRMICA') : ''}`;
    // retículo redesenhado só quando muda a ampliação ou o tamanho da tela
    // segundo plano focal: calibrado na ampliação máxima; primeiro plano (FFP): acompanha a ampliação
    const calib = def.reticleFFP ? Math.round(fov * 100) / 100 : Math.min(...(def.zoom || [fov]));
    const key = `${W}x${H}@${calib}:${def.key || def.id}`;
    if (key === this.key) return;
    this.key = key;
    const c = this.canvas;
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    c.style.width = `${W}px`;
    c.style.height = `${H}px`;
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const pxPerRad = (H / 2) / Math.tan((calib * Math.PI) / 360);
    const mil = pxPerRad * 0.001;
    const cx = W / 2, cy = H / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();
    const draw = RETICLES[def.reticle] || RETICLES.mildot;
    // contorno claro sutil para o retículo continuar legível sobre fundos escuros
    ctx.globalAlpha = 0.18;
    ctx.translate(0.6, 0.6);
    draw(ctx, cx, cy, mil, R, '#d8d4c4');
    ctx.translate(-0.6, -0.6);
    ctx.globalAlpha = 1;
    draw(ctx, cx, cy, mil, R, def.zoomModes ? '#ffd9d0' : '#0b0c0d');
    ctx.restore();
  }
}

export { RETICLES };
