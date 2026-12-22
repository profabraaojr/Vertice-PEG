// Mortes: escolhe a queda conforme o tiro (lado, parte do corpo, arma, paredes por perto), anima o
// corpo, solta a arma e cuida do sangue (borrifo, marca na roupa, respingo na parede, poça).
// O plano é decidido uma vez, por quem calcula o dano, e viaja pela rede: todos veem a mesma queda.
import * as THREE from 'three';
import { lerp, rand } from './utils.js';

export const QUEDA = 0, ARREMESSO = 1, JOELHOS = 2, PAREDE = 3, DESMONTA = 4;
const TIMES = { [QUEDA]: [0, 0.66], [ARREMESSO]: [0, 0.58], [JOELHOS]: [0.85, 0.5], [PAREDE]: [0.15, 0.8], [DESMONTA]: [0, 0.56] };
const LIE = 1.75; // espaço que o corpo deitado ocupa a partir dos pés
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const r2 = (v) => Math.round(v * 100) / 100;

// ------------------------------------------------------------------ plano da queda
function free(world, c, dx, dz, max) {
  let f = max;
  for (const h of [0.2, 0.45, 1.0]) { const r = world.raycast(c.pos.x, c.pos.y + h, c.pos.z, dx, 0, dz, max); if (r) f = Math.min(f, r.t); }
  return f;
}

export function planDeath(world, c, { dir, part, def, from, hit }) {
  let dx = dir ? dir.x : Math.sin(c.yaw), dz = dir ? dir.z : Math.cos(c.yaw);
  const l = Math.hypot(dx, dz);
  if (l < 0.05) { dx = Math.sin(c.yaw); dz = Math.cos(c.yaw); } else { dx /= l; dz /= l; }
  const dist = from ? Math.hypot(from.x - c.pos.x, from.z - c.pos.z) : 20;
  const facing = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw); // 1 = atingido de frente
  const head = part === 'head', blast = !!(def && def.rocket), gun = def && !def.melee && !def.beam;
  const strong = blast || (gun && ((def.pellets > 1 && dist < 10) || def.damage >= 75));
  const chance = Math.random();
  let k = QUEDA, p = 0.45, s = rand(0, 0.25), spin = 0;
  if (strong && !(head && def.pellets <= 1 && chance < 0.5)) { k = ARREMESSO; p = blast ? 1 : def.pellets > 1 ? rand(0.65, 0.95) : rand(0.5, 0.75); s = 0.5 + p * 1.1; }
  else if (head) { k = chance < 0.7 ? DESMONTA : QUEDA; p = 0.8; s = rand(-0.25, 0.1); }
  else if (part === 'legs' || (facing > 0 && chance < 0.36)) { k = JOELHOS; p = 0.3; s = 0; if (facing > -0.2) { dx = -dx; dz = -dz; } } // ajoelha e tomba para a frente
  else if (def && def.melee || chance > 0.8) spin = 1;
  // parede logo atrás: o corpo bate nela e escorrega até sentar
  if (k !== JOELHOS && facing > 0.45 && !blast) {
    const w = world.raycast(c.pos.x, c.pos.y + 1.0, c.pos.z, dx, 0, dz, k === ARREMESSO ? 1.9 : 1.15);
    if (w && Math.abs(w.ny) < 0.1) {
      const nx = -w.nx, nz = -w.nz, f = free(world, c, nx, nz, 2.2), low = world.raycast(c.pos.x, c.pos.y + 0.35, c.pos.z, nx, 0, nz, 2.4);
      if (low && Math.abs(low.t - f) < 0.1 && Math.abs(w.t * (dx * nx + dz * nz) - f) < 0.12) { k = PAREDE; dx = nx; dz = nz; s = Math.max(0, f - 0.36); }
    }
  }
  if (k !== PAREDE) {
    // sem espaço, os pés escorregam para o outro lado; se nem assim couber, cai na direção mais livre
    const a0 = Math.atan2(dx, dz);
    let best = null;
    for (const t of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI]) {
      const x = Math.sin(a0 + t), z = Math.cos(a0 + t);
      const f = free(world, c, x, z, LIE + 2), back = Math.min(0.9, free(world, c, -x, -z, 1.2) - 0.3);
      const slide = Math.min(s, f - LIE), lack = Math.max(0, -slide - Math.max(0, back));
      const cost = lack * 5 + Math.abs(t) * 0.5 + Math.max(0, -slide) * 0.3;
      if (!best || cost < best.cost) best = { cost, x, z, s: Math.max(slide, -Math.max(0, back)) };
    }
    dx = best.x; dz = best.z; s = best.s;
  }
  // altura do chão onde o corpo termina (morte no ar, na beira de um caixote)
  const at = k === PAREDE ? s : s + 0.9;
  const g0 = world.raycast(c.pos.x, c.pos.y + 0.4, c.pos.z, 0, -1, 0, 60);
  const y0 = g0 ? g0.y : 0;
  const g1 = world.raycast(c.pos.x + dx * at, c.pos.y + 0.4, c.pos.z + dz * at, 0, -1, 0, 60);
  let y = g1 ? g1.y : y0;
  if (y < y0 - 0.25 && k !== PAREDE) { if (s >= 0 && free(world, c, dx, dz, 3) > 2.7) s = Math.max(s, 0.85); else y = y0; }
  // embaixo há obstáculo: fica deitado na beirada
  if (y < y0 - 0.25 && k !== PAREDE && world.raycast(c.pos.x + dx * s, y + 0.2, c.pos.z + dz * s, dx, 0, dz, LIE)) { y = y0; s = Math.min(s, 0.1); }
  const hp = hit || { x: c.pos.x, y: c.pos.y + (head ? 1.62 : part === 'legs' ? 0.6 : 1.2), z: c.pos.z };
  return {
    k, x: r2(dx), z: r2(dz), s: r2(s), y: r2(y), p: r2(p), n: spin, d: Math.random() < 0.5 ? -1 : 1, h: head ? 1 : 0,
    i: [r2(hp.x), r2(hp.y), r2(hp.z)], v: dir ? [r2(dir.x), r2(dir.y), r2(dir.z)] : [r2(dx), 0, r2(dz)], b: def && def.beam ? 1 : 0, r: blast ? 1 : 0,
  };
}

// plano recebido pela rede: só números razoáveis
export function cleanDeath(d) {
  if (!d || typeof d !== 'object') return null;
  const ok = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 500;
  for (const q of ['k', 'x', 'z', 's', 'y', 'p', 'd']) if (!ok(d[q])) return null;
  for (const q of ['i', 'v']) if (!Array.isArray(d[q]) || d[q].length !== 3 || !d[q].every(ok)) return null;
  return TIMES[d.k] ? { ...d, s: clamp(d.s, -2, 4), p: clamp(d.p, 0, 1), d: d.d < 0 ? -1 : 1 } : null;
}

const landing = (D) => TIMES[D.k][0] + (D.k === PAREDE ? 0 : TIMES[D.k][1]);
// onde o tronco termina
const restAt = (c, D, out) => out.set(c.pos.x + D.x * (D.k === PAREDE ? D.s - 0.15 : D.s + 1.15), D.y, c.pos.z + D.z * (D.k === PAREDE ? D.s - 0.15 : D.s + 1.15));

// ------------------------------------------------------------------ animação
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _ax = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _hand = new THREE.Matrix4(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0), _e = new THREE.Euler();
const SIDES = ['L', 'R'];
// punho em relação ao ombro, no espaço do tronco (x é multiplicado pelo lado)
const ARMS = {
  voo: [[0.4, 0.16, -0.24], [0.44, 0.02, -0.18]],
  costas: [[0.44, 0.1, 0.17], [0.4, -0.3, 0.16]],
  frente: [[0.24, 0.4, -0.13], [0.34, -0.32, -0.12]],
  joelhos: [[-0.16, -0.16, -0.24], [0.1, -0.47, -0.04]],
  parede: [[0.2, -0.44, -0.1], [0.26, -0.4, -0.16]],
};

function begin(m, c, D) {
  m.fallD = D;
  m.fallT = 0;
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  m.fallX = D.x * cs - D.z * sn;
  m.fallZ = D.x * sn + D.z * cs;
  // de costas para o chão, a não ser que caia para a frente; o giro troca o lado
  let face = m.fallZ > -0.3 || D.k === PAREDE ? 1 : -1;
  if (D.n && D.k === QUEDA) face = -face;
  m.fallFace = face;
  m.fallRoll = Math.atan2(m.fallX * face, m.fallZ * face);
  m.fallHands = null;
  m.fallHead = null;
}

export function standUp(m, c) {
  if (c.death === m.fallD) c.death = null;
  m.fallD = null;
  m.body.position.set(0, 0, 0);
  if (m.dropped) {
    const g = m.dropped;
    m.dropped = null;
    if (m.gun && m.gun.group === g.o) { m.gunHolder.add(g.o); g.o.position.copy(g.p0); g.o.quaternion.copy(g.q0); }
  }
  if (m.wounds) { for (const w of m.wounds) { w.removeFromParent(); w.geometry.dispose(); } m.wounds = null; }
  if (m.gunPos[m.grip]) m.gunHolder.visible = true;
}

export function fallPose(m, dt, c) {
  if (!m.fallD || (c.death && c.death !== m.fallD && m.fallT < 0.5)) begin(m, c, c.death || { k: QUEDA, x: Math.sin(c.yaw), z: Math.cos(c.yaw), s: 0, y: c.pos.y, p: 0.4, n: 0, d: m.deathSide, h: 0, i: [0, 0, 0], v: [0, 0, 0] });
  const D = m.fallD, T = m.fallT += dt, [t0, tf] = TIMES[D.k], s0 = D.d, face = m.fallFace;
  const wall = D.k === PAREDE, u = clamp((T - t0) / tf, 0, 1);
  const e = wall ? smooth(u) : D.k === ARREMESSO ? 1 - Math.pow(1 - u, 1.5) : Math.pow(u, 1.8);
  m.deathT = u;
  const after = Math.max(0, T - t0 - tf), bounce = wall ? 0 : Math.exp(-after * 8) * Math.abs(Math.sin(after * 15)) * (after > 0 ? 0.07 : 0);
  const pulse = Math.exp(-T * 6.5) * Math.min(1, T * 30) * (0.5 + D.p);
  const back = m.fallZ; // de onde vem o golpe, no espaço do corpo
  // corpo: tomba em torno dos pés, rola até assentar de costas ou de bruços e desliza
  const tilt = wall ? 0 : (Math.PI / 2 - 0.03) * e - bounce;
  _q.setFromAxisAngle(_ax.set(m.fallZ, 0, -m.fallX).normalize(), tilt);
  m.body.quaternion.copy(_q).multiply(_q2.setFromAxisAngle(Y, m.fallRoll * smooth(wall ? T / t0 : D.k === JOELHOS ? (T - t0 * 0.6) / tf : T / tf)));
  const sl = D.s * (wall ? smooth(T / t0) : D.k === ARREMESSO ? 1 - Math.pow(1 - clamp(T / (tf + 0.45), 0, 1), 2.2) : smooth(u));
  const arc = D.k === ARREMESSO ? 4 * (0.12 + 0.34 * D.p) * u * (1 - u) : 0;
  const ground = Math.max(D.y - c.pos.y, D.y < c.pos.y ? -4.9 * T * T : -99);
  m.body.position.set(m.fallX * sl, ground + arc + (wall ? 0 : (face > 0 ? 0.17 : 0.15) * e + bounce * 0.4), m.fallZ * sl);
  if (!m.ready) return;

  const b = m.b, J = m.J, R = m.rest;
  const kneel = D.k === JOELHOS ? smooth(T / 0.32) * (1 - smooth(u * 1.3)) : 0;
  const fold = D.k === DESMONTA ? 0.46 * Math.sin(Math.PI * Math.pow(u, 0.75)) * smooth(T / 0.22) : D.k === QUEDA ? 0.2 * Math.sin(Math.PI * Math.pow(u, 0.8)) : 0;
  b.pel.position.copy(R.pel);
  b.pel.position.y -= fold + kneel * 0.43 + (wall ? 0.8 * e : 0);
  if (wall) b.pel.position.z -= 0.16 * e;
  const sway = kneel * Math.sin(T * 5) * 0.05;
  const lean = 0.34 * pulse * back + (wall ? 0.2 * e : -0.2 * kneel - 0.25 * fold) + sway;
  const nod = 0.22 * pulse * back + (wall ? -0.4 * e : -0.3 * kneel) + (face < 0 && !wall ? 0.15 : -0.1) * e;
  if (!m.fallHead) m.fallHead = b.head.quaternion.clone();
  m.square(smooth(T * 4), lean, 0);
  // a cabeça acompanha o tronco e só gira o que um pescoço permite: a malha não estica
  _e.set(clamp(nod, -0.4, 0.3), (face < 0 ? 0.5 : 0.32) * e * s0 * (wall ? 0.5 : 1), 0.1 * e * s0);
  _q.setFromAxisAngle(_ax.set(1, 0, 0), lean).multiply(_q2.setFromEuler(_e));
  b.head.quaternion.copy(m.fallHead).slerp(_q, smooth(T / 0.18));

  // braços: soltam a arma e acompanham a queda
  if (m.fists && m.grip === m.armed) { m.guard(dt, DEAD); } else {
    const rest = m.armRest[m.grip] || m.armRest.r;
    if (!m.fallHands) {
      m.fallHands = {};
      for (const s of SIDES) m.fallHands[s] = b[`ha${s}`].position.clone().sub(b[`ua${s}`].position).applyQuaternion(_q.copy(b.upp.quaternion).invert());
    }
    if (T > 0.07 && dt > 0 && !m.dropped && m.gunHolder.visible && m.gun) dropGun(m, D);
    const fly = wall ? 1 - smooth(u * 1.6) : (D.k === ARREMESSO ? 1 : 0.7) * (1 - smooth((u - 0.45) / 0.55)) * (1 - kneel);
    const end = wall ? ARMS.parede : D.k === JOELHOS && u < 0.35 ? ARMS.joelhos : face > 0 ? ARMS.costas : ARMS.frente;
    const k = smooth(T / 0.24);
    if (!m.fallEnd || dt === 0) m.fallEnd = {};
    for (const s of SIDES) {
      const sd = s === 'R' ? 1 : -1, n = sd === s0 ? 0 : 1, a = end[n], f = ARMS.voo[n];
      _v.set(lerp(a[0], f[0], fly) * sd, lerp(a[1], f[1], fly), lerp(a[2], f[2], fly));
      const cur = m.fallHands[s];
      cur.lerp(_v, dt > 0 ? 1 - Math.exp(-dt * (4 + 12 * k)) : 0);
      _s.copy(rest[`ua${s}`]).sub(R.upp).applyQuaternion(b.upp.quaternion).add(b.upp.position);
      _w.copy(cur).applyQuaternion(b.upp.quaternion).add(_s).sub(rest[`ha${s}`]);
      m.armTo(s, rest, _hand.makeTranslation(_w.x, _w.y, _w.z));
      b[`ha${s}`].quaternion.copy(b[`fa${s}`].quaternion);
    }
  }
  moveDropped(m, dt);

  // pernas
  for (const s of SIDES) {
    const hip = m[`_hip${s}`] || (m[`_hip${s}`] = new THREE.Vector3()), ank = m[`_ank${s}`] || (m[`_ank${s}`] = new THREE.Vector3());
    hip.copy(J[`hip${s}`]).sub(R.pel).applyQuaternion(b.pel.quaternion).add(b.pel.position);
    const sd = s === 'R' ? 1 : -1, bent = face < 0 ? 0.03 : sd === s0 ? 0.22 : 0.05, a0 = J[`ank${s}`];
    let x = a0.x + sd * 0.1 * e, y = a0.y + bent * e, z = lerp(a0.z, 0.05, e);
    if (D.k === ARREMESSO) { const f = Math.sin(Math.PI * u) * back; z -= 0.34 * f * (sd === s0 ? 1 : 0.5); y += 0.2 * Math.abs(f); }
    if (kneel) { x = lerp(x, sd * 0.13, kneel); y = lerp(y, 0.1, kneel); z = lerp(z, 0.4, kneel); }
    if (wall) { x = sd * lerp(0.12, 0.2, e); y = lerp(a0.y, sd === s0 ? 0.1 : 0.12, e); z = lerp(a0.z, sd === s0 ? -0.62 : -0.86, e); }
    ank.set(x, y, z);
    m.leg(s, hip, ank, -1.25 * kneel - (wall ? -0.3 : 0.5) * e);
  }
}
const DEAD = { lowReady: true };

function dropGun(m, D) {
  const o = m.gun.group;
  m.root.updateWorldMatrix(true, true);
  _m.copy(m.root.matrixWorld).invert().multiply(o.matrixWorld);
  const g = { o, p0: o.position.clone(), q0: o.quaternion.clone(), v: new THREE.Vector3(-m.fallX * 0.5 + m.fallX * D.p * 1.6 + rand(-0.4, 0.4), rand(-0.2, 0.5), -m.fallZ * 0.5 + m.fallZ * D.p * 1.6 + rand(-0.4, 0.4)), q: new THREE.Quaternion(), on: false };
  m.root.add(o);
  _m.decompose(o.position, o.quaternion, _s);
  // repouso: deitada de lado
  _v.set(0, 0, -1).applyQuaternion(o.quaternion);
  g.q.setFromAxisAngle(Y, Math.atan2(-_v.x, -_v.z) + rand(-0.8, 0.8)).multiply(_q2.setFromAxisAngle(_ax.set(0, 0, 1), (D.d * Math.PI) / 2));
  m.dropped = g;
}

function moveDropped(m, dt) {
  const g = m.dropped;
  if (!g || g.on || !dt) return;
  const floor = m.fallD.y - m.root.position.y + 0.035;
  g.v.y -= 9.8 * dt;
  g.o.position.addScaledVector(g.v, dt);
  g.o.quaternion.slerp(g.q, 1 - Math.exp(-dt * 7));
  if (g.o.position.y <= floor && g.v.y < 0) {
    g.o.position.y = floor;
    if (g.v.y < -1.2) { g.v.y *= -0.22; g.v.x *= 0.5; g.v.z *= 0.5; } else { g.on = true; g.o.quaternion.copy(g.q); }
  }
}

// ------------------------------------------------------------------ sangue
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const RED = (a, d = 0) => `rgba(${112 - d},${9 - d * 0.08},${10 - d * 0.08},${a})`;
function blob(x, cx, cy, r, n = 14, j = 0.25) {
  x.beginPath();
  const p = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, q = r * (1 + rand(-j, j)); p.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]); }
  for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; x[i ? 'quadraticCurveTo' : 'moveTo'](a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
  x.closePath(); x.fill();
}
const TEX = {
  splat: () => canvasTex(256, 256, (x, w) => {
    const c = w / 2;
    x.fillStyle = RED(0.92); blob(x, c, c, w * 0.13, 18, 0.35);
    for (let i = 0; i < 60; i++) { const a = rand(0, 6.28), d = w * (0.1 + 0.36 * Math.pow(Math.random(), 1.3)), r = w * 0.03 * (1 - d / w * 1.9) * rand(0.3, 1.2) + 0.8; x.save(); x.translate(c + Math.cos(a) * d, c + Math.sin(a) * d); x.rotate(a); x.scale(rand(1.2, 3.2), 1); x.fillStyle = RED(rand(0.6, 0.95), rand(0, 30)); x.beginPath(); x.arc(0, 0, Math.max(0.7, r), 0, 7); x.fill(); x.restore(); }
    for (let i = 0; i < 6; i++) { const X = c + rand(-0.12, 0.12) * w, L = rand(0.12, 0.36) * w; x.fillStyle = RED(0.85, 12); x.fillRect(X, c, rand(1.5, 4), L); x.beginPath(); x.arc(X + 1.5, c + L, rand(2, 3.6), 0, 7); x.fill(); }
  }),
  pool: () => canvasTex(256, 256, (x, w) => {
    const c = w / 2;
    x.fillStyle = RED(0.9, 34); blob(x, c, c, w * 0.36, 22, 0.16);
    for (let i = 0; i < 7; i++) { const a = rand(0, 6.28); blob(x, c + Math.cos(a) * w * 0.27, c + Math.sin(a) * w * 0.27, w * rand(0.06, 0.13), 10, 0.2); }
    const g = x.createRadialGradient(c, c, w * 0.05, c, c, w * 0.4);
    g.addColorStop(0, 'rgba(38,2,3,0.65)'); g.addColorStop(1, 'rgba(38,2,3,0)');
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(0, 0, w, w);
  }),
  smear: () => canvasTex(128, 256, (x, w, h) => {
    x.fillStyle = RED(0.85); blob(x, w / 2, h * 0.16, w * 0.24, 14, 0.4);
    for (let i = 0; i < 34; i++) { const X = w / 2 + rand(-0.26, 0.26) * w, t = rand(0.08, 0.3) * h, L = rand(0.25, 0.66) * h; const g = x.createLinearGradient(0, t, 0, t + L); g.addColorStop(0, RED(rand(0.3, 0.7), 10)); g.addColorStop(1, RED(0, 10)); x.fillStyle = g; x.fillRect(X, t, rand(2, 9), L); }
  }),
  wound: () => canvasTex(128, 128, (x, w) => {
    const c = w / 2, g = x.createRadialGradient(c, c, 0, c, c, w * 0.46);
    g.addColorStop(0, RED(0.96, 62)); g.addColorStop(0.22, RED(0.93, 18)); g.addColorStop(0.62, RED(0.72, 8)); g.addColorStop(1, RED(0));
    x.fillStyle = g; x.beginPath(); x.arc(c, c, w * 0.46, 0, 7); x.fill();
    for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), d = rand(0.2, 0.44) * w; x.fillStyle = RED(rand(0.4, 0.85), 14); x.beginPath(); x.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, rand(0.8, 5), 0, 7); x.fill(); }
  }),
};

const T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), N = new THREE.Vector3(), P = new THREE.Vector3(), O = new THREE.Vector3(), H = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

// Marcas no cenário, reaproveitadas em rodízio.
class Marks {
  constructor(scene, kind, max) {
    this.max = max; this.i = 0; this.live = [];
    const mat = new THREE.MeshStandardMaterial({ map: TEX[kind](), transparent: true, depthWrite: false, roughness: kind === 'pool' ? 0.16 : 0.4, metalness: 0, polygonOffset: true, polygonOffsetFactor: kind === 'pool' ? -6 : -5, polygonOffsetUnits: -2 });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    this.clear();
  }

  clear() {
    _m.makeScale(0, 0, 0);
    for (let i = 0; i < this.max; i++) this.mesh.setMatrixAt(i, _m);
    this.live.length = 0;
    this.mesh.visible = false;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  // t1: eixo horizontal; t2: vertical da figura. O crescimento vai de 25% ao tamanho pleno em `grow` s.
  add(p, n, t1, t2, w, h, grow = 0) {
    const i = this.i;
    this.i = (this.i + 1) % this.max;
    this.live = this.live.filter((l) => l.i !== i);
    const l = { i, m: new THREE.Matrix4().makeBasis(t1, t2, n).setPosition(p.x + n.x * 0.012, p.y + n.y * 0.012, p.z + n.z * 0.012), w, h, t: 0, grow };
    this.set(l, grow ? 0.25 : 1);
    if (grow) this.live.push(l);
    this.mesh.visible = true;
  }

  set(l, k) {
    this.mesh.setMatrixAt(l.i, _m.copy(l.m).scale(_s.set(l.w * k, l.h * k, 1)));
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  update(dt) {
    for (let j = this.live.length - 1; j >= 0; j--) {
      const l = this.live[j];
      l.t += dt;
      const k = Math.min(1, l.t / l.grow);
      this.set(l, 0.25 + 0.75 * (1 - (1 - k) * (1 - k)));
      if (k >= 1) this.live.splice(j, 1);
    }
  }
}

export class DeathFx {
  constructor(effects) {
    this.fx = effects;
    this.queue = [];
    this.marks = null;
  }

  clear() { this.queue.length = 0; if (this.marks) for (const k in this.marks) this.marks[k].clear(); }

  update(dt) {
    for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; q.t -= dt; if (q.t <= 0) { this.queue.splice(i, 1); q.f(); } }
    if (this.marks) { this.marks.pool.update(dt); this.marks.smear.update(dt); }
  }

  get decals() { return this.marks || (this.marks = { splat: new Marks(this.fx.scene, 'splat', 28), pool: new Marks(this.fx.scene, 'pool', 18), smear: new Marks(this.fx.scene, 'smear', 8) }); }

  // reduz a marca até caber na superfície; devolve 0 quando não cabe
  fit(world, p, n, t1, t2, w, h) {
    for (const k of [1, 0.7, 0.45]) {
      let ok = true;
      for (const [a, b] of [[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]]) {
        O.copy(p).addScaledVector(t1, a * w * k).addScaledVector(t2, b * h * k).addScaledVector(n, 0.12);
        const r = world.raycast(O.x, O.y, O.z, -n.x, -n.y, -n.z, 0.2);
        if (!r || Math.abs(r.t - 0.12) > 0.03) { ok = false; break; }
      }
      if (ok) return k;
    }
    return 0;
  }

  splatter(world, o, dir, max, size) {
    const h = world.raycast(o.x, o.y, o.z, dir.x, dir.y, dir.z, max);
    if (!h) return;
    P.set(h.x, h.y, h.z); N.set(h.nx, h.ny, h.nz);
    if (Math.abs(N.y) > 0.5) { T2.set(-dir.x, 0, -dir.z).normalize(); T1.crossVectors(T2, N); } else { T2.copy(UP); T1.crossVectors(T2, N).normalize(); }
    const s = size * (0.7 + 0.5 * h.t / max), k = this.fit(world, P, N, T1, T2, s, s);
    if (k) this.decals.splat.add(P, N, T1, T2, s * k, s * k);
  }

  spray(o, d, n, sp, cone, size, life, a) {
    const s = this.fx.soft;
    for (let i = 0; i < n; i++) {
      const v = rand(0.25, 1) * sp;
      s.emit(o.x, o.y, o.z, d.x * v + rand(-cone, cone), d.y * v + rand(-cone, cone) + 0.5, d.z * v + rand(-cone, cone), life * rand(0.6, 1.2), size * rand(0.6, 1.4), rand(0.34, 0.52), 0.02, 0.025, a, 8, 0.8, 0.02);
    }
  }

  // Efeitos completos da morte: g é a partida, c quem caiu.
  play(g, c, D) {
    const gore = this.fx.gore, k = this.fx.density, near = g.camera.position.distanceTo(c.pos) < 45;
    const o = H.set(D.i[0], D.i[1], D.i[2]), d = new THREE.Vector3(D.v[0], D.v[1], D.v[2]);
    if (d.lengthSq() < 0.01) d.set(D.x, 0, D.z);
    d.normalize();
    const world = g.world, cut = D.b; // energia cauteriza: sem jatos
    if (gore === 'completo' && !cut) {
      const n = d.clone().negate();
      if (D.h) { // cabeça: só no ponto atingido
        this.spray(o, n, Math.round(14 * k), 1.3, 0.45, 0.03, 0.45, 0.95);
        if (near) stain(c, o, d, 0.042);
      } else {
        this.spray(o, n, Math.round(16 * k), 2.2, 0.8, 0.045, 0.5, 0.95);
        const out = o.clone().addScaledVector(d, 0.26);
        this.spray(out, d, Math.round(22 * k), 3 + D.p * 3, 0.9, 0.042, 0.7, 0.95);
        for (let i = 0; i < Math.round(6 * k); i++) this.fx.soft.emit(out.x, out.y, out.z, d.x * rand(0.4, 2) + rand(-0.4, 0.4), d.y + rand(0, 0.7), d.z * rand(0.4, 2) + rand(-0.4, 0.4), rand(0.35, 0.7), rand(0.1, 0.2), 0.42, 0.03, 0.03, 0.4, 0.8, 2.5, 0.5);
        // respingos na parede atrás e no chão
        this.splatter(world, out, d, 3.6, 0.8);
        for (let i = 0; i < 2; i++) this.splatter(world, out, _v.copy(d).add(_w.set(rand(-0.45, 0.45), rand(-0.9, -0.2), rand(-0.45, 0.45))).normalize().clone(), 3, 0.5);
        if (near) { stain(c, o, d, 0.15); stain(c, o, n, 0.12); }
      }
    }
    // chegada ao chão (ou à parede): baque, poeira, metal da arma e poça
    const at = restAt(c, D, new THREE.Vector3());
    this.queue.push({ t: landing(D), f: () => {
      for (let i = 0; i < Math.round(14 * k); i++) { const a = rand(0, 6.28); this.fx.soft.emit(at.x + Math.cos(a) * 0.35, at.y + 0.06, at.z + Math.sin(a) * 0.35, Math.cos(a) * rand(0.4, 1.3), rand(0.1, 0.5), Math.sin(a) * rand(0.4, 1.3), rand(0.5, 1), rand(0.1, 0.2), 0.6, 0.55, 0.47, 0.32, -0.1, 2.5, 0.45); }
      if (g.audio.bodyFall) g.audio.bodyFall(at, D.p);
    } });
    if (gore !== 'completo' || cut || D.h) return;
    if (D.k === PAREDE) this.queue.push({ t: 0.2, f: () => {
      const h = world.raycast(c.pos.x, D.y + 1.05, c.pos.z, D.x, 0, D.z, 3);
      if (!h || Math.abs(h.ny) > 0.1) return;
      P.set(h.x, D.y + 0.85, h.z); N.set(h.nx, 0, h.nz); T2.copy(UP); T1.crossVectors(T2, N).normalize();
      const f = this.fit(world, P, N, T1, T2, 0.45, 1.05);
      if (f > 0.9) this.decals.smear.add(P, N, T1, T2, 0.45, 1.05);
    } });
    this.queue.push({ t: landing(D) + (D.k === PAREDE ? 1 : 0.35), f: () => {
      const q = at.clone();
      const a = rand(0, 6.28);
      T1.set(Math.cos(a), 0, Math.sin(a)); T2.crossVectors(UP, T1).negate(); T2.crossVectors(UP, T1);
      const s = rand(1.05, 1.45) * (D.r ? 1.2 : 1), f = this.fit(world, q, UP, T1, T2, s, s);
      if (f) this.decals.pool.add(q, UP, T1, T2, s * f, s * f, 6);
    } });
  }
}

// Mancha na roupa: recorta os triângulos da peça atingida e os veste com a figura, nos mesmos ossos.
const REGION = { head: ['head'], upp: ['upp', 'pel'], pel: ['pel', 'thL', 'thR', 'shL', 'shR'] };
let woundMat = null;
function stain(c, hit, dir, r) {
  const m = c.model;
  if (!m || !m.ready || !m.b || !m.lod) return;
  woundMat = woundMat || new THREE.MeshStandardMaterial({ map: TEX.wound(), transparent: true, depthWrite: false, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const bone = hit.y - c.pos.y > lerp(1.46, 1.0, c.crouchT || 0) ? 'head' : hit.y - c.pos.y > lerp(0.92, 0.55, c.crouchT || 0) ? 'upp' : 'pel';
  m.root.updateWorldMatrix(true, true);
  // do mundo para a pose de repouso daquele osso
  const inv = m.b[bone].matrixWorld.clone().invert(), at = m.rest[bone];
  const o = hit.clone().applyMatrix4(inv).add(at), d = dir.clone().transformDirection(inv);
  if (bone === 'head') { // a área de acerto é maior que a cabeça: traz o ponto para cima dela
    const mid = at.clone().add(_v.set(0, 0.13, 0)).sub(o);
    mid.addScaledVector(d, -mid.dot(d));
    const off = mid.length();
    if (off > 0.055) o.addScaledVector(mid, (off - 0.055) / off);
  }
  const p = new THREE.Vector3(), n = new THREE.Vector3(), on = REGION[bone], sources = [];
  let top = Infinity;
  for (const [hi, , arm] of m.lod) {
    const A = hi.geometry.attributes;
    if ((arm && arm !== m.grip) || hi.material.transparent || !A.skinIndex || !A.normal) continue;
    const bones = hi.skeleton.bones.map((q) => on.some((x) => m.b[x] === q));
    let seen = false;
    for (let i = 0; i < A.position.count; i++) {
      p.fromBufferAttribute(A.position, i).sub(o);
      const t = p.dot(d);
      if (t < -0.35 || t > 0.45 || p.lengthSq() - t * t > Math.max(r * r, 0.0036) || !bones[A.skinIndex.getX(i)]) continue; // o braço à frente não conta
      seen = true;
      if (t < top && p.lengthSq() - t * t < 0.0036 && n.fromBufferAttribute(A.normal, i).dot(d) < -0.2) top = t;
    }
    if (seen) sources.push([hi, bones]);
  }
  if (top === Infinity) return;
  const center = o.clone().addScaledVector(d, top);
  const u = new THREE.Vector3(0, 1, 0).addScaledVector(d, -d.y).normalize(), w = new THREE.Vector3().crossVectors(u, d);
  for (const [hi, bones] of sources) {
    const src = hi.geometry, A = src.attributes, ix = src.index;
    const out = { p: [], n: [], t: [], i: [], w: [] }, tri = ix ? ix.count : A.position.count;
    for (let i = 0; i < tri; i += 3) {
      const v = [0, 1, 2].map((q) => (ix ? ix.getX(i + q) : i + q));
      let skip = false;
      const uv = [];
      for (const q of v) {
        p.fromBufferAttribute(A.position, q).sub(center);
        const t = p.dot(d), x = p.dot(w) / (2 * r), y = p.dot(u) / (2 * r);
        if (t < -0.03 || t > 0.15 || !bones[A.skinIndex.getX(q)] || n.fromBufferAttribute(A.normal, q).dot(d) > 0.05) { skip = true; break; }
        uv.push(x + 0.5, y + 0.5);
      }
      if (skip || Math.min(uv[0], uv[2], uv[4]) > 1 || Math.max(uv[0], uv[2], uv[4]) < 0 || Math.min(uv[1], uv[3], uv[5]) > 1 || Math.max(uv[1], uv[3], uv[5]) < 0) continue;
      out.t.push(...uv);
      for (const q of v) {
        n.fromBufferAttribute(A.normal, q); p.fromBufferAttribute(A.position, q).addScaledVector(n, 0.002);
        out.p.push(p.x, p.y, p.z); out.n.push(n.x, n.y, n.z);
        out.i.push(A.skinIndex.getX(q), A.skinIndex.getY(q), A.skinIndex.getZ(q), A.skinIndex.getW(q));
        out.w.push(A.skinWeight.getX(q), A.skinWeight.getY(q), A.skinWeight.getZ(q), A.skinWeight.getW(q));
      }
    }
    if (!out.p.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(out.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(out.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(out.t, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.i, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(out.w, 4));
    const s = new THREE.SkinnedMesh(g, woundMat);
    s.frustumCulled = false;
    s.bind(hi.skeleton, hi.bindMatrix);
    m.body.add(s);
    (m.wounds = m.wounds || []).push(s);
  }
}
