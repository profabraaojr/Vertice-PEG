// Desempenho do rifle escolhido no centro de treinamento: gráfico de área da velocidade do projétil
// pela distância (mesma física do estande), alcance e estatísticas da arma.
import { MACH, curveDrop, earth, loadOf, profile, zeroAngle } from './balistica.js';
import { weaponStats } from './config.js';
import { HEADINGS, LAT } from './training.js';

const br = (v, d = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const LANES = { standard: [25, 200], extreme: [500, 2000], ultra: [2500, 4000] };
const W = 360, H = 190, X0 = 36, X1 = 352, Y0 = 164, Y1 = 14, MAX = 4000, STEP = 50;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

// pontos a cada 50 m até onde o projétil chega com o ajuste da mira
function curve(def, heading) {
  const L = loadOf(def), a = zeroAngle(L, L.zero) || 0;
  const dists = Array.from({ length: MAX / STEP }, (_, i) => (i + 1) * STEP);
  const pts = [{ d: 0, v: L.v, t: 0, drop: null }];
  for (const q of profile(L, a, dists, undefined, earth(LAT, HEADINGS[heading] ?? 90))) {
    if (!q || -q.y / q.d > 0.14) break;
    pts.push({ d: q.d, v: q.v, t: q.t, drop: (-(q.y + curveDrop(q.d)) / q.d) * 1000 });
  }
  return { L, pts };
}

export function drawStats(box, def, { lane = 'standard', heading = 'leste' } = {}) {
  const { L, pts } = curve(def, heading);
  const top = Math.ceil(L.v / 250) * 250;
  const x = (d) => X0 + (d / MAX) * (X1 - X0), y = (v) => Y0 - (v / top) * (Y0 - Y1);
  const reach = pts[pts.length - 1].d, sub = pts.find((p) => p.v < MACH);
  box.innerHTML = '';
  box.append(el('h4', '', `Desempenho · ${def.name}`));

  const tiles = el('div', 'gr-tiles');
  for (const [k, v] of [
    ['O projétil chega até', reach >= MAX ? `${br(MAX)} m ou mais` : `${br(reach)} m`],
    ['Acima da velocidade do som', sub ? `até ${br(sub.d - STEP)} m` : `até ${br(reach)} m`],
    ['Velocidade na boca', `${br(L.v)} m/s`],
    ['Regulagem da mira', `${br(L.zero)} m`],
  ]) { const t = el('div'); t.append(el('span', '', k), el('b', '', v)); tiles.append(t); }
  box.append(tiles);

  box.append(el('p', 'gr-cap', 'Velocidade do projétil (m/s) por distância (m). A faixa clara é a pista escolhida.'));
  const wrap = el('div', 'gr-plot');
  const [a, b] = LANES[lane] || LANES.standard;
  const line = pts.map((p) => `${x(p.d).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  let s = `<rect class="gr-lane" x="${x(a)}" y="${Y1}" width="${Math.max(3, x(b) - x(a))}" height="${Y0 - Y1}"/>`;
  for (let v = 0; v <= top; v += 250) s += `<line class="gr-grid" x1="${X0}" x2="${X1}" y1="${y(v)}" y2="${y(v)}"/><text x="${X0 - 5}" y="${y(v) + 3}" text-anchor="end">${br(v)}</text>`;
  for (let d = 0; d <= MAX; d += 1000) s += `<text x="${x(d)}" y="${Y0 + 13}" text-anchor="${d === MAX ? 'end' : 'middle'}">${br(d)}</text>`;
  s += `<polygon class="gr-area" points="${x(0)},${Y0} ${line} ${x(reach)},${Y0}"/><polyline class="gr-line" points="${line}"/>`;
  s += `<line class="gr-ref" x1="${X0}" x2="${X1}" y1="${y(MACH)}" y2="${y(MACH)}"/><text x="${X1}" y="${y(MACH) - 4}" text-anchor="end">som</text>`;
  s += `<line class="gr-axis" x1="${X0}" x2="${X1}" y1="${Y0}" y2="${Y0}"/>`;
  s += `<line class="gr-cross" y1="${Y1}" y2="${Y0}" x1="0" x2="0"/><circle class="gr-dot" r="4"/>`;
  wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0">${s}</svg>`;
  const svg = wrap.firstChild, cross = svg.querySelector('.gr-cross'), dot = svg.querySelector('.gr-dot');
  svg.setAttribute('aria-label', `Velocidade do ${def.name}: de ${br(L.v)} m/s na boca a ${br(pts[pts.length - 1].v)} m/s a ${br(reach)} m. Use as setas para ler cada distância.`);
  const read = el('p', 'gr-read');
  read.setAttribute('aria-live', 'polite');
  let at = 0;
  const show = (i) => {
    at = Math.max(0, Math.min(pts.length - 1, i));
    const p = pts[at], px = x(p.d);
    cross.setAttribute('x1', px); cross.setAttribute('x2', px);
    dot.setAttribute('cx', px); dot.setAttribute('cy', y(p.v));
    read.textContent = `${br(p.d)} m · ${br(p.v)} m/s · voo de ${br(p.t, 2)} s${p.drop == null ? '' : ` · ${Math.abs(p.drop) < 0.05 ? 'no centro' : `chega ${br(Math.abs(p.drop), 1)} mil ${p.drop > 0 ? 'baixo' : 'alto'}`}`}`;
  };
  const move = (e) => { const r = svg.getBoundingClientRect(); show(Math.round(((((e.clientX - r.left) / r.width) * W - X0) / (X1 - X0)) * (MAX / STEP))); };
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerdown', move);
  svg.addEventListener('keydown', (e) => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (n) { e.preventDefault(); show(at + n * (e.shiftKey ? 10 : 1)); } });
  box.append(wrap, read);
  show(pts.findIndex((p) => p.d >= a) < 0 ? pts.length - 1 : pts.findIndex((p) => p.d >= a));

  const table = el('details', 'gr-table');
  table.append(el('summary', '', 'Ver os números em tabela'));
  const t = el('table'), head = t.insertRow();
  for (const h of ['Distância', 'Velocidade', 'Voo', 'Queda']) head.append(el('th', '', h));
  for (const p of pts.filter((q) => q.d && q.d % 500 === 0)) {
    const r = t.insertRow();
    for (const v of [`${br(p.d)} m`, `${br(p.v)} m/s`, `${br(p.t, 2)} s`, `${br(p.drop, 1)} mil`]) r.insertCell().textContent = v;
  }
  table.append(t);
  box.append(table);

  for (const [k, v] of Object.entries(weaponStats(def))) {
    const row = el('div', 'stat'), bar = el('div', 'bar'), fill = el('i');
    fill.style.width = `${Math.round(v * 100)}%`;
    bar.append(fill);
    row.append(el('span', '', k), bar, el('em', '', String(Math.round(v * 100))));
    box.append(row);
  }
}
