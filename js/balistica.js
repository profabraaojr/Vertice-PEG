// Balística externa do estande: cada disparo é um projétil simulado passo a passo.
//
// Forças: gravidade e arrasto do ar. O arrasto usa a velocidade do projétil em relação ao ar, de
// modo que vento lateral, frontal e traseiro agem pela mesma conta, sem fórmulas separadas. O
// coeficiente de arrasto varia com o número de Mach (tabelas padrão G1 e G7) e é escalado pelo
// coeficiente balístico (BC) de cada munição. Atmosfera padrão, 15 °C ao nível do mar, mais rala com a altura.
// Com `E` (ver earth) entram também a Terra e o giro: curvatura (a gravidade aponta para o centro do
// planeta e o terreno desce com a distância), rotação da Terra (Coriolis) e deriva giroscópica.
// São números de jogo, aproximados: não servem de referência para tiro real.
export const G = 9.80665;
const RHO = 1.225; // kg/m³
export const MACH = 340.3; // velocidade do som, m/s
const BC_SI = 703.0696; // lb/pol² → kg/m²
const K0 = (Math.PI / 8) * RHO / BC_SI;

// pares Mach, Cd
const DRAG = {
  G1: [0,0.2629,0.05,0.2558,0.1,0.2487,0.15,0.2413,0.2,0.2344,0.25,0.2278,0.3,0.2214,0.35,0.2155,0.4,0.2104,0.45,0.2061,0.5,0.2032,0.55,0.202,0.6,0.2034,0.7,0.2165,0.725,0.223,
  0.75,0.2313,0.775,0.2417,0.8,0.2546,0.825,0.2706,0.85,0.2901,0.875,0.3136,0.9,0.3415,0.925,0.3734,0.95,0.4084,0.975,0.4448,1,0.4805,1.025,0.5136,1.05,0.5427,1.075,0.5677,
  1.1,0.5883,1.125,0.6053,1.15,0.6191,1.2,0.6393,1.25,0.6518,1.3,0.6589,1.35,0.6621,1.4,0.6625,1.45,0.6607,1.5,0.6573,1.55,0.6528,1.6,0.6474,1.65,0.6413,1.7,0.6347,1.75,
  0.628,1.8,0.621,1.85,0.6141,1.9,0.6072,1.95,0.6003,2,0.5934,2.05,0.5867,2.1,0.5804,2.15,0.5743,2.2,0.5685,2.25,0.563,2.3,0.5577,2.35,0.5527,2.4,0.5481,2.45,0.5438,2.5,
  0.5397,2.6,0.5325,2.7,0.5264,2.8,0.5211,2.9,0.5168,3,0.5133,3.1,0.5105,3.2,0.5084,3.3,0.5067,3.4,0.5054,3.5,0.504,3.6,0.503,3.7,0.5022,3.8,0.5016,3.9,0.501,4,0.5006,4.2,
  0.4998,4.4,0.4995,4.6,0.4992,4.8,0.499,5,0.4988],
  G7: [0,0.1198,0.05,0.1197,0.1,0.1196,0.15,0.1194,0.2,0.1193,0.25,0.1194,0.3,0.1194,0.35,0.1194,0.4,0.1193,0.45,0.1193,0.5,0.1194,0.55,0.1193,0.6,0.1194,0.65,0.1197,0.7,0.1202,
  0.725,0.1207,0.75,0.1215,0.775,0.1226,0.8,0.1242,0.825,0.1266,0.85,0.1306,0.875,0.1368,0.9,0.1464,0.925,0.166,0.95,0.2054,0.975,0.2993,1,0.3803,1.025,0.4015,1.05,0.4043,
  1.075,0.4034,1.1,0.4014,1.125,0.3987,1.15,0.3955,1.2,0.3884,1.25,0.381,1.3,0.3732,1.35,0.3657,1.4,0.358,1.5,0.344,1.55,0.3376,1.6,0.3315,1.65,0.326,1.7,0.3209,1.75,0.316,
  1.8,0.3117,1.85,0.3078,1.9,0.3042,1.95,0.301,2,0.298,2.05,0.2951,2.1,0.2922,2.15,0.2892,2.2,0.2864,2.25,0.2835,2.3,0.2807,2.35,0.2779,2.4,0.2752,2.45,0.2725,2.5,0.2697,
  2.55,0.267,2.6,0.2643,2.65,0.2615,2.7,0.2588,2.75,0.2561,2.8,0.2533,2.85,0.2506,2.9,0.2479,2.95,0.2451,3,0.2424,3.1,0.2368,3.2,0.2313,3.3,0.2258,3.4,0.2205,3.5,0.2154,
  3.6,0.2106,3.7,0.206,3.8,0.2017,3.9,0.1975,4,0.1935,4.2,0.1861,4.4,0.1793,4.6,0.173,4.8,0.1672,5,0.1618],
};
function cd(tab, m) {
  let a = 0, b = tab.length / 2 - 1;
  if (m >= tab[b * 2]) return tab[b * 2 + 1];
  while (b - a > 1) { const c = (a + b) >> 1; if (tab[c * 2] <= m) a = c; else b = c; }
  const m0 = tab[a * 2], m1 = tab[b * 2];
  return tab[a * 2 + 1] + ((tab[b * 2 + 1] - tab[a * 2 + 1]) * (m - m0)) / (m1 - m0);
}

// Munição de cada arma, com valores típicos de catálogo para o calibre:
// v: velocidade na boca (m/s) · bc/g: coeficiente balístico e tabela · m: massa (g)
// sh: altura da linha de mira sobre o cano (m) · zero: distância de regulagem (m)
// sg: estabilidade giroscópica (0 = sem giro), que governa a deriva para a direita
const LOADS = {
  vp9: { v: 365, bc: 0.149, g: 'G1', m: 8.0, sh: 0.02, zero: 25 },
  guara: { v: 290, bc: 0.08, g: 'G1', m: 6.2, sh: 0.02, zero: 25 },
  cobalto: { v: 370, bc: 0.149, g: 'G1', m: 8.0, sh: 0.02, zero: 25 },
  flecha: { v: 330, bc: 0.14, g: 'G1', m: 2.6, sh: 0.035, zero: 25 },
  brasa: { v: 450, bc: 0.155, g: 'G1', m: 19.4, sh: 0.02, zero: 25 },
  trovao: { v: 440, bc: 0.125, g: 'G1', m: 8.1, sh: 0.02, zero: 25 },
  ratel: { v: 400, bc: 0.149, g: 'G1', m: 8.0, sh: 0.06, zero: 50 },
  tempest: { v: 715, bc: 0.142, g: 'G7', m: 8.0, sh: 0.05, zero: 100 },
  kestrel: { v: 900, bc: 0.151, g: 'G7', m: 4.0, sh: 0.065, zero: 100 },
  albatroz: { v: 870, bc: 0.151, g: 'G7', m: 4.0, sh: 0.065, zero: 100 },
  arraia: { v: 900, bc: 0.151, g: 'G7', m: 4.0, sh: 0.065, zero: 100 },
  longinus: { v: 880, bc: 0.322, g: 'G7', m: 16.2, sh: 0.055, zero: 100 },
  m82: { v: 853, bc: 0.34, g: 'G7', m: 42.8, sh: 0.06, zero: 300 },
  svd: { v: 830, bc: 0.206, g: 'G7', m: 9.9, sh: 0.055, zero: 300 },
  spectre: { v: 900, bc: 0.322, g: 'G7', m: 16.2, sh: 0.055, zero: 200 },
  lr50: { v: 860, bc: 1.05, g: 'G1', m: 48.6, sh: 0.06, zero: 1000 },
  cometa: { v: 980, bc: 0.387, g: 'G7', m: 64, sg: 2.1, sh: 0.083, zero: 500 },
  pipoca: { v: 980, bc: 0.387, g: 'G7', m: 64, sg: 2.1, sh: 0.112, zero: 500 },
  jujuba: { v: 780, bc: 0.45, g: 'G7', m: 59, sg: 1.7, sh: 0.115, zero: 300 },
  pirueta: { v: 820, bc: 0.38, g: 'G7', m: 48.3, sg: 1.6, sh: 0.125, zero: 300 },
  bulldog: { v: 400, bc: 0.045, g: 'G1', m: 3.5, sg: 0, sh: 0.02, zero: 25 },
  m134: { v: 850, bc: 0.2, g: 'G7', m: 9.5, sh: 0.1, zero: 100 },
};
export const loadOf = (def) => LOADS[def.id] || LOADS.kestrel;

// ---------- Terra
export const EARTH_R = 6371000; // raio médio, m
const OMEGA = 7.2921e-5; // rotação, rad/s
// Quanto o terreno (e o alvo sobre ele) fica abaixo do plano horizontal do atirador a d metros.
export const curveDrop = (d) => (d * d) / (2 * EARTH_R);
// lat: latitude em graus (sul negativa) · az: rumo do tiro em graus (0 = norte, 90 = leste) · z0: linha de tiro.
// Devolve 2Ω nos eixos do jogo (x = direita, y = cima, −z = para a frente).
export function earth(lat, az, z0 = 0) {
  const f = (lat * Math.PI) / 180, a = (az * Math.PI) / 180, k = 2 * OMEGA;
  return { x: -k * Math.cos(f) * Math.sin(a), y: k * Math.sin(f), z: -k * Math.cos(f) * Math.cos(a), z0 };
}
// Deriva giroscópica acumulada (fórmula de Litz), em metros para a direita de quem atira.
export const spinDrift = (L, t) => { const s = L.sg ?? 1.6; return s ? 0.03175 * (s + 1.2) * t ** 1.83 : 0; };

// Avança o projétil b { x, y, z, vx, vy, vz, t } por h segundos (ponto médio). w: vento { x, z }; E: ver earth.
export const STEP = 0.002;
export function advance(b, L, w, h, E = null) {
  const tab = DRAG[L.g], K = K0 * Math.exp(-Math.max(0, b.y) / 10400);
  const k = (vx, vy, vz) => { const v = Math.hypot(vx - w.x, vy, vz - w.z); return (K * v * cd(tab, v / MACH)) / L.bc; };
  let q = k(b.vx, b.vy, b.vz);
  const mx = b.vx - q * (b.vx - w.x) * h * 0.5, my = b.vy - (q * b.vy + G) * h * 0.5, mz = b.vz - q * (b.vz - w.z) * h * 0.5;
  q = k(mx, my, mz);
  b.x += mx * h; b.y += my * h; b.z += mz * h;
  b.vx -= q * (mx - w.x) * h; b.vy -= (q * my + G) * h; b.vz -= q * (mz - w.z) * h;
  if (E) {
    // Coriolis: a = −2Ω × v; a gravidade se inclina para o centro da Terra conforme o tiro avança
    b.vx -= (E.y * mz - E.z * my) * h;
    b.vy -= (E.z * mx - E.x * mz) * h;
    b.vz -= (E.x * my - E.y * mx) * h + (G * (b.z - E.z0) * h) / EARTH_R;
    // giro: deslocamento para a direita da trajetória
    const s = spinDrift(L, b.t + h) - spinDrift(L, b.t), hl = Math.hypot(b.vx, b.vz) || 1;
    b.x -= (b.vz / hl) * s; b.z += (b.vx / hl) * s;
  }
  b.t += h;
}

const CALM = { x: 0, z: 0 };
// Voo na vertical, sem vento, com a linha de mira na horizontal: altura em relação à mira nas distâncias pedidas.
export function profile(L, angle, dists, wind = CALM, E = null) {
  const b = { x: 0, y: -L.sh, z: 0, vx: 0, vy: L.v * Math.sin(angle), vz: -L.v * Math.cos(angle), t: 0 };
  const out = [];
  for (const d of [...dists].sort((p, q) => p - q)) {
    let px = b.x, py = b.y, pz = b.z, pt = b.t;
    while (-b.z < d && b.t < 20 && b.vz < -20) { px = b.x; py = b.y; pz = b.z; pt = b.t; advance(b, L, wind, STEP, E); }
    if (-b.z < d) { out.push(null); continue; }
    const f = b.z === pz ? 1 : (-d - pz) / (b.z - pz);
    out.push({ d, y: py + (b.y - py) * f, x: px + (b.x - px) * f, t: pt + (b.t - pt) * f, v: Math.hypot(b.vx, b.vy, b.vz) });
  }
  return out;
}

// Ângulo entre o cano e a linha de mira para a arma acertar no centro a Z metros (null = fora do alcance).
const MAX_ANGLE = 0.11; // rad
const zeros = new Map();
export function zeroAngle(L, Z) {
  const key = `${L.v}|${L.bc}|${L.sh}|${Z}`;
  if (zeros.has(key)) return zeros.get(key);
  let a = 0, ok = false;
  for (let i = 0; i < 12; i++) {
    const [r] = profile(L, a, [Z]);
    if (!r) break;
    if (Math.abs(r.y) < 1e-5 * Z) { ok = true; break; }
    a -= r.y / Z;
    if (a > MAX_ANGLE) break; // acima disso a base da mira não tem mais inclinação
  }
  const v = ok ? a : null;
  zeros.set(key, v);
  return v;
}
