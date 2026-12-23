// Braços em primeira pessoa com luvas modeladas no Blender (assets/maos.bin) e, para os dois lados
// (jogador e bots), o gesto de recarga da mão esquerda.
//
// As luvas vêm no espaço da arma. A manga é um tubo de tecido que passa por punho, cotovelo e
// ombro: a mão segue a arma, o ombro fica no corpo e o cotovelo dobra para ligar os dois.
import * as THREE from 'three';
import { gunEnvironment, gunMat } from './guns.js';
import { mulberry32 } from './utils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- pegada e gestos de cada arma
// Coordenadas no espaço da arma (x = direita, y = cima, z = para trás). As luvas foram modeladas
// segurando um fuzil e uma pistola; cada arma diz onde as mãos encostam nela.
//   guard  centro da mão de apoio        grip  deslocamento da mão do gatilho em relação ao modelo
//   wrap   mão de apoio fechada num punho vertical (luva do gatilho espelhada)
//   kind   recarga: mag (carregador), box (caixa de munição), pistol, cyl (tambor), shell, rocket
//   mag    centro da mão no carregador   lug   ponto em que o carregador gira ao sair (com rock)
//   bolt   posição da manopla do ferrolho e curso; pump, curso da telha
const GUARD = [0, 0.03, -0.285], GRIP = [0, -0.0615, 0.0395], PSUP = [-0.02, -0.075, 0.045];
export const GESTURES = {
  ar: { kind: 'mag', guard: GUARD, mag: [-0.004, -0.088, -0.142], lug: [0, 0, -0.125], rock: 1 },
  ar2: { kind: 'mag', guard: [0, 0.034, -0.3], grip: [0, 0.001, -0.001], mag: [-0.004, -0.115, -0.088], lug: [0, -0.02, -0.07] },
  smg: { kind: 'mag', wrap: true, guard: [0, -0.034, -0.215], grip: [0, 0.002, -0.002], mag: [-0.004, -0.12, -0.13], lug: [0, 0, -0.12] },
  sniper: { kind: 'mag', guard: [0, 0.03, -0.24], grip: [0, -0.001, 0], mag: [-0.004, -0.045, -0.125], lug: [0, 0, -0.12], bolt: [0.05, 0.036, 0.06, 0.075] },
  m82: { kind: 'mag', guard: [0, 0.02, -0.34], wide: 1.22, grip: [0, 0, 0.001], mag: [-0.004, -0.115, -0.145], lug: [0, -0.02, -0.14] },
  svd: { kind: 'mag', guard: [0, 0.03, -0.29], grip: [0, 0, 0.015], mag: [-0.004, -0.07, -0.118], lug: [0, 0, -0.14], rock: 0.7 },
  spectre: { kind: 'mag', guard: [0, 0.036, -0.27], wide: 1.18, grip: [0, -0.001, 0], mag: [-0.004, -0.05, -0.12], lug: [0, 0, -0.12], bolt: [0.056, 0.036, 0.062, 0.075] },
  lr50: { kind: 'mag', guard: [0, 0.042, -0.3], wide: 1.4, grip: [0, -0.003, 0.002], mag: [-0.004, -0.075, -0.14], lug: [0, 0, -0.13], bolt: [0.066, 0.04, 0.08, 0.11] },
  cometa: { kind: 'mag', guard: [0, 0.066, -0.47], wide: 1.12, grip: [0, -0.001, 0.001], mag: [-0.004, -0.08, -0.22], lug: [0, 0, -0.22], bolt: [0.066, 0.035, -0.11, 0.12] },
  pipoca: { kind: 'single', guard: [0, -0.015, -0.35], grip: [0, -0.001, 0.001], port: [0.02, 0.075, 0.11], bolt: [0.066, 0.034, 0.03, 0.12] },
  jujuba: { kind: 'mag', wrap: true, guard: [0, -0.03, -0.135], grip: [0, 0.001, 0], mag: [-0.004, -0.1, 0.235], lug: [0, 0, 0.235], bolt: [0.058, 0.041, 0.1, 0.09] },
  pirueta: { kind: 'mag', guard: [0, 0.036, -0.46], wide: 1.12, grip: [0, 0.002, 0], mag: [-0.004, -0.09, -0.255], lug: [0, 0, -0.255] },
  shotgun: { kind: 'shell', guard: [0, 0.018, -0.36], grip: [0, -0.001, 0.022], port: [-0.006, -0.045, -0.1], pump: 0.085 },
minigun: { kind: 'box', wrap: true, turn: [0.35, 0, -1.571], guard: [-0.173, -0.038, -0.24], grip: [0, 0, -0.002], mag: [0.13, -0.15, -0.05], lug: [0.08, -0.2, -0.03], out: [0.08, -0.32, 0.12] },
  launcher: { kind: 'rocket', wrap: true, guard: [0, -0.03, -0.239], grip: [0, 0.002, -0.005], shell: [-0.02, 0.028, -0.6] },
  pistol: { kind: 'pistol', two: true, guard: PSUP, mag: [-0.012, -0.135, 0.058], lug: [0, -0.07, 0.045] },
  // fuzil compacto: o carregador entra atrás do punho
  bullpup: { kind: 'mag', guard: [0, 0.018, -0.195], grip: [0, 0.001, -0.001], mag: [-0.004, -0.1, 0.162], lug: [0, -0.01, 0.17] },
  knife: { kind: 'blade', one: true, guard: GUARD }, // só a mão direita
  revolver: { kind: 'cyl', two: true, guard: [-0.02, -0.08, 0.06], grip: [0, -0.004, 0.017], mag: [-0.085, -0.055, 0.06] },
};

// Ajuste das mãos dos bots (luvas do corpo, modeladas no fuzil ou na pistola) a cada arma.
export function bodyHands(type) {
  const G = GESTURES[type], C = G.guard, R0 = G.two ? PSUP : GUARD, g = G.grip || [0, 0, 0];
  const e = new THREE.Matrix4().makeTranslation(C[0], C[1], C[2]);
  if (G.turn) e.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-1.94, 0, 0))).multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2));
  e.multiply(new THREE.Matrix4().makeTranslation(-R0[0], -R0[1], -R0[2]));
  return { L: e, R: new THREE.Matrix4().makeTranslation(g[0], g[1], g[2]) };
}

const smoothPulse = (p, a, b, c, d) => smooth(p, a, b) * (1 - smooth(p, c, d));
const _r = new THREE.Matrix4(), _m = new THREE.Matrix4(), _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _p1 = V(0, 0, 0), _s1 = V(1, 1, 1), _e = new THREE.Euler(), _c0 = V(), _t0 = V();
const quat = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'XYZ'));
const HOLD = quat(1.75, 0, 0.25); // mão fechada no carregador, polegar para a frente
const HOLDV = quat(0.1, 0.25, 0.1); // o mesmo, partindo do punho vertical
const HOLDB = quat(0, 0, 0.9); // da alça à fita de munição
const PALMUP = quat(0.3, 0.25, 0.1); // cartucho entre os dedos, palma para cima
const UNDER = quat(0.6, 0, -0.35); // ogiva apoiada na palma
const PMAG = quat(-0.35, 0.1, -0.25); // palma empurrando o carregador da pistola
const PLOAD = quat(-0.25, -0.35, -0.35); // carregador rápido atrás do tambor
const ONBOLT = quat(0.5, -0.5, -0.55); // mão do gatilho na manopla do ferrolho

export const newReload = () => ({ hand: new THREE.Matrix4(), right: new THREE.Matrix4(), mag: new THREE.Matrix4(), prop: new THREE.Matrix4(), propOn: false, magOn: true, knock: 0, tilt: 0, pump: 0, slide: 0, slideOpen: false, rocket: 0, rocketOn: true, bolt: 0 });

// leva uma mão do repouso `c` ao ponto `t` com o giro `q`, na proporção k, abrindo um arco
function carry(out, c, t, q, k, arc = 0.05) {
  _c0.set(c[0], c[1], c[2]);
  const a = Math.sin(k * Math.PI) * arc;
  _p1.copy(_c0).lerp(t, k); _p1.x -= a; _p1.y -= a; _p1.z += a * 0.2;
  _q1.copy(_q0.identity()).slerp(q, k);
  return out.compose(_p1, _q1, _s1.set(1, 1, 1)).multiply(_m.makeTranslation(-c[0], -c[1], -c[2]));
}
function carryOut(m, lug, rx, rz, x, y, z) {
  _e.set(rx, 0, rz);
  return m.makeTranslation(lug[0] + x, lug[1] + y, lug[2] + z).multiply(_r.makeRotationFromEuler(_e)).multiply(_m.makeTranslation(-lug[0], -lug[1], -lug[2]));
}

// Tempos em fração da recarga (0 a 1). `cycle` (0 a 1, ou 1 parado) é o vaivém do ferrolho ou da
// telha depois do tiro. O resultado serve à visão de quem joga e aos bots.
export const SHELLS = [0.17, 0.35, 0.53, 0.71]; // instantes em que cada cartucho entra
export function reloadPose(p, out, type = 'ar', cycle = 1) {
  const G = GESTURES[type] || GESTURES.ar, C = G.guard;
  out.mag.identity(); out.right.identity();
  out.propOn = false; out.magOn = true; out.knock = 0; out.pump = 0; out.slide = 0; out.slideOpen = false; out.rocket = 0; out.rocketOn = true; out.bolt = 0;
  out.tilt = p > 0 ? smooth(p, 0.0, 0.14) * (1 - smooth(p, 0.78, 0.96)) : 0;
  const hit = (at, w) => { out.knock = Math.max(out.knock, 1 - Math.abs(p - at) / w); };
  // tiro único: o vaivém do ferrolho se estende pela recarga inteira, com pausa aberto
  let bolt = G.kind === 'single' ? (p <= 0 ? 1 : p < 0.18 ? p * 2.75 : p < 0.72 ? 0.5 : 0.5 + (p - 0.72) * 1.786) : cycle < 1 ? cycle : p > 0.8 ? (p - 0.8) / 0.2 : 1;
  switch (G.kind) {
    case 'box':
    case 'mag': {
      const end = G.bolt ? 0.08 : 0; // rifles de ferrolho guardam o fim para a manopla
      const grab = p < 0.5 ? smooth(p, 0.04, 0.2) : 1 - smooth(p, 0.7 - end, 0.9 - end);
      const rock = (G.rock || 0) * (p < 0.5 ? smooth(p, 0.2, 0.29) : 1 - smooth(p, 0.6, 0.67));
      const off = p < 0.45 ? smooth(p, 0.27, 0.42) : 1 - smooth(p, 0.46, 0.62);
      const f = off * off; // sai reto antes de se afastar
      if (G.kind === 'box') out.magOn = off < 0.8;
      if (G.kind === 'box') carryOut(out.mag, G.lug, 0, -0.6 * f, G.out[0] * f, G.out[1] * off, G.out[2] * f);
      else carryOut(out.mag, G.lug, -0.42 * rock - 0.35 * f, 0.25 * f, -0.1 * f, -0.36 * off, 0.13 * f);
      carry(out.hand, C, _t0.set(...G.mag), G.kind === 'box' ? HOLDB : G.wrap ? HOLDV : HOLD, grab);
      if (grab > 0.999) out.hand.premultiply(out.mag);
      if (p > 0) hit(0.655, 0.045);
      break;
    }
    case 'pistol': {
      // o carregador vazio cai sozinho; a mão busca o cheio embaixo e empurra com a palma
      const drop = smooth(p, 0.06, 0.3), into = 1 - smooth(p, 0.4, 0.62), old = p < 0.34;
      const o = old ? drop * drop : into;
      out.magOn = p <= 0 || old || p > 0.36;
      carryOut(out.mag, G.lug, old ? 0.5 * o : 0.15 * o, 0, old ? 0 : -0.09 * o * o, (old ? -0.5 : -0.3) * o, 0.1 * o);
      const k = p < 0.4 ? smooth(p, 0.05, 0.3) : 1 - smooth(p, 0.7, 0.88);
      carry(out.hand, C, _t0.set(...G.mag), PMAG, k, 0.03);
      const away = p < 0.4 ? smooth(p, 0.08, 0.32) : into;
      out.hand.premultiply(_m.makeTranslation(-0.09 * away * away, -0.3 * away, 0.1 * away));
      out.slideOpen = p < 0.86;
      hit(0.63, 0.05); hit(0.87, 0.03);
      break;
    }
    case 'cyl': {
      // tambor abre para a esquerda, cápsulas caem, carregador rápido entra por trás
      const open = smoothPulse(p, 0.08, 0.2, 0.74, 0.84);
      carryOut(out.mag, [-0.012, 0.004, 0], 0, 1.35 * open, 0, 0, 0);
      const k = p < 0.4 ? smooth(p, 0.04, 0.16) : 1 - smooth(p, 0.82, 0.96);
      const away = smoothPulse(p, 0.22, 0.36, 0.44, 0.6);
      carry(out.hand, C, _t0.set(...G.mag), PLOAD, k, 0.02);
      out.hand.premultiply(_m.makeTranslation(-0.1 * away, -0.34 * away, 0.1 * away));
      out.propOn = p > 0.4 && p < 0.7;
      const z = 0.035 - 0.012 * smooth(p, 0.6, 0.66) + 0.06 * (1 - smooth(p, 0.52, 0.62));
      out.prop.copy(out.mag).multiply(_m.makeTranslation(0, 0.031, z)).premultiply(_r.makeTranslation(-0.1 * away, -0.34 * away, 0.1 * away));
      hit(0.64, 0.04); hit(0.84, 0.03);
      break;
    }
    case 'shell': {
      const at = smoothPulse(p, 0.02, 0.1, 0.8, 0.88);
      let away = 0, sh = -1;
      for (let i = 0; i < SHELLS.length; i++) {
        const u = (p - SHELLS[i]) / 0.18;
        if (u > -0.62 && u <= 0.02) { sh = u; away = 1 - smooth(u, -0.6, -0.12); }
        if (u > 0.02 && u < 0.38) away = smooth(u, 0.08, 0.38);
        if (p > 0) hit(SHELLS[i], 0.03);
      }
      out.pump = cycle < 1 ? Math.sin(cycle * Math.PI) : smoothPulse(p, 0.89, 0.925, 0.94, 0.975);
      carry(out.hand, C, _t0.set(...G.port), PALMUP, at, 0.03);
      const dx = -0.07 * away * at, dy = -0.17 * away * at, dz = 0.07 * away * at;
      out.hand.premultiply(_m.makeTranslation(dx, dy, dz + out.pump * G.pump));
      if (sh > -1) {
        out.propOn = true;
        const g = 1 - smooth(sh, -0.14, 0.0); // some para dentro do tubo
        out.prop.makeTranslation(dx, -0.018 + 0.03 * (1 - g) + dy, -0.115 + dz - 0.04 * (1 - g));
      }
      break;
    }
    case 'single': {
      // a mão do gatilho abre o ferrolho e espera; a de apoio traz um cartucho; o ferrolho fecha
      const k = p < 0.5 ? smooth(p, 0.12, 0.3) : 1 - smooth(p, 0.7, 0.88);
      const away = p < 0.4 ? smooth(p, 0.16, 0.32) : 1 - smooth(p, 0.42, 0.62);
      carry(out.hand, C, _t0.set(G.port[0] - 0.04, G.port[1] - 0.01, G.port[2]), PALMUP, k, 0.04);
      out.hand.premultiply(_m.makeTranslation(-0.1 * away * k, -0.34 * away * k, 0.08 * away * k));
      const into = smooth(p, 0.62, 0.7);
      out.propOn = p > 0.36 && p < 0.7;
      out.prop.makeTranslation(G.port[0] - 0.1 * away, G.port[1] - 0.34 * away, G.port[2] + 0.08 * away - 0.09 * into);
      hit(0.66, 0.05);
      break;
    }
    case 'rocket': {
      const k = p < 0.4 ? smooth(p, 0.03, 0.16) : 1 - smooth(p, 0.78, 0.94);
      const away = p < 0.4 ? smooth(p, 0.08, 0.24) : 1 - smooth(p, 0.3, 0.5);
      const far = p < 0.4 ? 1 : 1 - smooth(p, 0.52, 0.72);
      const w = p < 0.4 ? away : 1 - smooth(p, 0.4, 0.54);
      out.rocketOn = p > 0.3; out.rocket = 0.16 * far;
      out.prop.makeTranslation(-0.12 * w, -0.42 * w, -out.rocket + 0.16 * w); // caminho da ogiva
      carry(out.hand, C, _t0.set(...G.shell), UNDER, k, 0.05);
      out.hand.premultiply(_m.makeTranslation(-0.12 * w * k, -0.42 * w * k, (-out.rocket + 0.16 * w) * k));
      hit(0.72, 0.05);
      break;
    }
    default: break;
  }
  // ferrolho: a mão do gatilho sobe à manopla, puxa, empurra e volta ao punho
  if (G.bolt && bolt < 1 && (cycle < 1 || p > 0)) {
    const g = smoothPulse(bolt, 0.0, 0.24, 0.76, 1), pull = smoothPulse(bolt, 0.26, 0.46, 0.54, 0.74);
    out.slide = pull * G.bolt[3]; out.bolt = g;
    const c = [GRIP[0] + (G.grip ? G.grip[0] : 0), GRIP[1] + (G.grip ? G.grip[1] : 0), GRIP[2] + (G.grip ? G.grip[2] : 0)];
    carry(out.right, c, _t0.set(G.bolt[0] + 0.022, G.bolt[1] - 0.02, G.bolt[2] + 0.02), ONBOLT, g, -0.02);
    out.right.premultiply(_m.makeTranslation(0, 0, out.slide));
  }
  return out;
}

// ---------------------------------------------------------------- partes móveis da arma
const setM = (o, m) => { o.matrixAutoUpdate = false; o.matrix.copy(m); o.matrixWorldNeedsUpdate = true; };
let shellGeo = null;
// peça que a mão traz durante a recarga: cartucho da escopeta ou carregador rápido do revólver
function makeProp(kind, n = 6) {
  const g = new THREE.Group();
  const cyl = (r, l, z, m, x = 0, y = 0) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 12).rotateX(Math.PI / 2).translate(x, y, z), m); g.add(o); };
  shellGeo = shellGeo || { red: gunMat('polymer', 0xa02a22), brass: gunMat('brass', 0xc9a24a), dark: gunMat('polymer', 0x1c1e22) };
  if (kind === 'single') { cyl(0.0125, 0.114, 0.02, shellGeo.brass); g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0074, 0.05, 12).rotateX(-Math.PI / 2).translate(0, 0, -0.062), shellGeo.dark)); } else if (kind === 'shell') { cyl(0.0095, 0.05, -0.006, shellGeo.red); cyl(0.0099, 0.013, 0.024, shellGeo.brass); } else {
    cyl(0.026, 0.012, 0.012, shellGeo.dark); cyl(0.009, 0.016, 0.024, shellGeo.dark);
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + (n === 6 ? 0.52 : 0.45); cyl(0.0065, 0.03, -0.006, shellGeo.brass, Math.cos(a) * 0.0185, Math.sin(a) * 0.0185); }
  }
  g.matrixAutoUpdate = false; g.visible = false;
  return g;
}
export function moveParts(gun, type, R, loading) {
  const G = GESTURES[type];
  if (!G || G.one) return;
  if (gun.mag) { setM(gun.mag, R.mag); gun.mag.visible = R.magOn; }
  if (gun.pump) gun.pump.position.z = R.pump * (G.pump || 0);
  if (G.bolt && gun.slide) gun.slide.position.z = R.slide;
  if (G.kind === 'shell' || G.kind === 'cyl' || G.kind === 'single') {
    if (!gun.prop) { gun.prop = makeProp(G.kind, gun.rounds); gun.group.add(gun.prop); }
    gun.prop.visible = R.propOn;
    if (R.propOn) { gun.prop.matrix.copy(R.prop); gun.prop.matrixWorldNeedsUpdate = true; }
  }
  if (gun.rocket) {
    if (loading) { setM(gun.rocket, R.prop); gun.rocket.visible = R.rocketOn; } else { _r.identity(); setM(gun.rocket, _r); }
  }
}

// ---------------------------------------------------------------- luvas
let loading = null;
export function loadGloves() {
  if (!loading) loading = fetch('assets/maos.bin').then((r) => { if (!r.ok) throw new Error(`maos.bin: ${r.status}`); return r.arrayBuffer(); }).then(parse).catch((e) => { loading = null; throw e; });
  return loading;
}
function parse(buf) {
  const hl = new DataView(buf).getUint32(0, true);
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const arr = (T, [o, n]) => new T(buf, 4 + hl + o, n);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, envMap: gunEnvironment(), envMapIntensity: 0.35 });
  const out = { wrist: Object.fromEntries(Object.entries(meta.w).map(([k, w]) => [k, V(...w)])), mesh: {} };
  for (const [k, m] of Object.entries(meta.geo)) {
    const g = new THREE.BufferGeometry();
    const q = arr(Uint16Array, m.p), pos = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) pos[i] = m.lo[i % 3] + q[i] * m.sc;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(arr(Int8Array, m.nn), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(arr(Uint8Array, m.c), 3, true));
    g.setIndex(new THREE.BufferAttribute(arr(Uint16Array, m.f), 1));
    out.mesh[k] = () => { const o = new THREE.Mesh(g, mat); o.frustumCulled = false; o.matrixAutoUpdate = false; return o; };
  }
  return out;
}

// ---------------------------------------------------------------- manga
const RINGS = 46, SEG = 26, UPPER = 0.29, FORE = 0.255;
const _d = V(), _a = V(), _b = V(), _n = V(), _t = V(), _u = V(), _w = V(), _c = V(), _o = V();

export class Sleeve {
  constructor(material, seed) {
    const rnd = mulberry32(seed);
    const n = (RINGS + 1) * (SEG + 1);
    this.pos = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2), ix = [];
    // dobras: anéis irregulares, mais fundos perto do punho e do cotovelo
    this.fold = new Float32Array(n);
    const waves = Array.from({ length: 7 }, () => [28 + rnd() * 60, rnd() * 6.28, 1 + Math.floor(rnd() * 3), rnd() * 6.28, 0.5 + rnd() * 0.5]);
    for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SEG; j++) {
      const k = i * (SEG + 1) + j, s = i / RINGS, a = (j / SEG) * Math.PI * 2;
      let f = 0;
      for (const [w, ph, h, pa, am] of waves) f += am * Math.sin(w * s + ph + 1.1 * Math.sin(h * a + pa));
      const wrist = Math.exp(-(((s - 0.05) / 0.09) ** 2)), elbow = Math.exp(-(((s - 0.47) / 0.12) ** 2));
      this.fold[k] = f * (0.0009 + 0.0014 * wrist + 0.0017 * elbow);
      uv[k * 2] = (j / SEG) * 2; uv[k * 2 + 1] = s * 3.4;
      if (i < RINGS && j < SEG) ix.push(k, k + SEG + 1, k + 1, k + 1, k + SEG + 1, k + SEG + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.pts = Array.from({ length: RINGS + 1 }, () => V());
  }

  // punho, direção de saída da luva, ombro e lado para onde o cotovelo abre (ou o cotovelo pronto)
  update(wrist, cuff, shoulder, pole, at = null) {
    _d.copy(shoulder).sub(wrist);
    const L = Math.min(_d.length(), (UPPER + FORE) * 0.995);
    _d.normalize();
    const x = (FORE * FORE - UPPER * UPPER + L * L) / (2 * L);
    const h = Math.sqrt(Math.max(0, FORE * FORE - x * x));
    _n.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
    const elbow = _a.copy(wrist).addScaledVector(_d, x).addScaledVector(_n, h);
    if (at) elbow.copy(at);
    // linha central: sai na direção da luva e faz a curva do cotovelo
    const c1 = _b.copy(wrist).addScaledVector(cuff, 0.09);
    for (let i = 0; i <= RINGS; i++) {
      const s = i / RINGS, P = this.pts[i];
      if (s < 0.5) {
        const t = s * 2;
        P.copy(wrist).multiplyScalar((1 - t) ** 2).addScaledVector(c1, 2 * t * (1 - t)).addScaledVector(elbow, t * t);
      } else P.copy(elbow).lerp(shoulder, (s - 0.5) * 2);
    }
    for (let k = 0; k < 3; k++) for (let i = 1; i < RINGS; i++) if (Math.abs(i / RINGS - 0.5) < 0.16) this.pts[i].multiplyScalar(0.5).addScaledVector(this.pts[i - 1], 0.25).addScaledVector(this.pts[i + 1], 0.25);
    // anéis com transporte paralelo do referencial, para o tecido não torcer
    _u.set(0, 1, 0);
    for (let i = 0; i <= RINGS; i++) {
      const s = i / RINGS;
      _t.copy(this.pts[Math.min(RINGS, i + 1)]).sub(this.pts[Math.max(0, i - 1)]).normalize();
      _u.addScaledVector(_t, -_u.dot(_t)).normalize();
      _w.crossVectors(_t, _u);
      const r = 0.0375 + 0.015 * smooth(s, 0, 0.32) + 0.01 * smooth(s, 0.45, 1) + (i === 0 ? -0.004 : 0);
      for (let j = 0; j <= SEG; j++) {
        const k = i * (SEG + 1) + j, a = (j / SEG) * Math.PI * 2, R = r + this.fold[i * (SEG + 1) + (j % SEG)];
        _o.copy(this.pts[i]).addScaledVector(_w, Math.cos(a) * R * 1.05).addScaledVector(_u, Math.sin(a) * R * 0.96);
        this.pos[k * 3] = _o.x; this.pos[k * 3 + 1] = _o.y; this.pos[k * 3 + 2] = _o.z;
      }
    }
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
    // costura: a primeira e a última coluna dividem a mesma normal
    const N = g.attributes.normal;
    for (let i = 0; i <= RINGS; i++) {
      const p = i * (SEG + 1), q = p + SEG;
      _c.set(N.getX(p) + N.getX(q), N.getY(p) + N.getY(q), N.getZ(p) + N.getZ(q)).normalize();
      N.setXYZ(p, _c.x, _c.y, _c.z); N.setXYZ(q, _c.x, _c.y, _c.z);
    }
  }
}

// Dois braços ligados a uma arma: as luvas vão no suporte dela; as mangas, no espaço da câmera.
const CUFF = { e: V(-0.39, -0.45, 0.8), d: V(0.61, -0.68, 0.41), ep: V(-0.53, -0.77, 0.35), dp: V(0.54, -0.5, 0.67) };
export class Arms {
  constructor(gloves, material, type = 'ar') {
    const G = GESTURES[type] || GESTURES.ar, C = G.guard, g = G.grip || [0, 0, 0];
    this.gloves = gloves;
    this.cloth = material;
    // qual luva cada mão usa e como ela se ajusta a esta arma
    this.kind = { e: G.two ? 'ep' : G.wrap ? 'd' : 'e', d: G.two ? 'dp' : 'd' };
    const w = G.wide || 1;
    this.base = {
      e: G.two ? new THREE.Matrix4().makeTranslation(C[0] - PSUP[0], C[1] - PSUP[1], C[2] - PSUP[2])
        : G.wrap ? new THREE.Matrix4().makeTranslation(C[0], C[1], C[2]).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(G.turn || [0, 0, 0])))).multiply(new THREE.Matrix4().makeScale(-1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(-GRIP[0], -GRIP[1], -GRIP[2]))
          : new THREE.Matrix4().makeTranslation(C[0], C[1], C[2]).multiply(new THREE.Matrix4().makeScale(w, w, w)).multiply(new THREE.Matrix4().makeTranslation(-GUARD[0], -GUARD[1], -GUARD[2])),
      d: new THREE.Matrix4().makeTranslation(g[0], g[1], g[2]),
    };
    this.hand = { e: gloves.mesh[this.kind.e](), d: gloves.mesh[this.kind.d]() };
    this.sleeve = { e: new Sleeve(material, 11), d: new Sleeve(material, 23) };
    this.sleeves = new THREE.Group();
    this.sleeves.add(this.sleeve.e.mesh, this.sleeve.d.mesh);
    this.shoulder = { e: V(-0.2, -0.34, 0.12), d: V(0.24, -0.34, 0.16) };
    this.pole = { e: type === 'minigun' ? V(-0.5, -0.5, 0.7) : V(-0.55, -0.8, 0.1), d: V(0.8, -0.6, 0) };
    this.w = V(); this.c = V();
    if (G.one) this.hand.e.visible = this.sleeve.e.mesh.visible = false;
  }

  // toCam: matriz arma -> câmera; left e right: gesto de cada mão no espaço da arma
  update(toCam, left, right) {
    const { w, c } = this;
    for (const k of ['e', 'd']) {
      const h = this.hand[k];
      if (!h.visible) continue;
      h.matrix.multiplyMatrices(k === 'e' ? left : right, this.base[k]);
      h.matrixWorldNeedsUpdate = true;
      _m.multiplyMatrices(toCam, h.matrix);
      w.copy(this.gloves.wrist[this.kind[k]]).applyMatrix4(_m);
      c.copy(CUFF[this.kind[k]]).transformDirection(_m);
      w.addScaledVector(c, 0.012);
      this.sleeve[k].update(w, c, this.shoulder[k], this.pole[k]);
    }
  }
}
