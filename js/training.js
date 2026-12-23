// Centro de Treinamento: estande de tiro de longa distância e dojô de cortes em bambu.
//
// Estande: alvos de aço com anéis a 25, 50, 100, 150 e 200 m (pista extrema: 500 a 2.000 m; ultra:
// 2.500 a 4.000 m, com o terreno acompanhando a curvatura da Terra).
// Todo disparo é um projétil em voo (js/balistica.js): gravidade, arrasto, vento, giro e rotação da Terra agem a cada passo,
// e o acerto acontece onde e quando a trajetória encontra a placa, o poste, o muro ou o chão.
// Dojô: suportes de bambu cortados pela espada na altura da mira; golpe leve corta na diagonal
// (alternando o lado) e golpe pesado corta na horizontal.
import * as THREE from 'three';
import { settings, saveSettings } from './settings.js';
import { RANGE, cellToWorld } from './map.js';
import { pick, rand, shuffle } from './utils.js';
import * as TX from './textures.js';
import { WIND_SCENARIOS } from './wind.js';
import { G, STEP, advance, curveDrop, earth, loadOf, profile, spinDrift, zeroAngle } from './balistica.js';

const SOUND = 343; // m/s: o "tim" do aço chega depois do disparo nas distâncias longas
const _p = new THREE.Vector3();
const EXTREME = [500, 1000, 1500, 2000];
const ULTRA = [2500, 3000, 3500, 4000];
export const LAT = -20; // latitude do estande, em graus (sul)
export const HEADINGS = { norte: 0, leste: 90, sul: 180, oeste: 270 };
export const CLICK = 0.1; // um clique das torres da luneta, em mil
const DIAL = { e: [-10, 60], w: [-20, 20] }; // curso das torres, em mil
// birutas maiores ao longo da pista extrema (x, z), legíveis pela luneta
export const EXTREME_SOCKS = [[-34, -417], [36, -777], [-40, -1267], [44, -1777]];
export const ULTRA_SOCKS = [[-34, -417], [44, -1267], [-62, -2200], [66, -2800], [-84, -3300], [60, -3800]];
const ZEROS = [25, 50, 100, 200, 300, 500, 800, 1000, 1200, 1500, 2000, 2500, 3000, 3500];
const CHUNK = STEP * 4; // trecho de voo conferido por vez contra o cenário (cerca de 7 m)
const groundY = (z) => (z < RANGE.fireZ ? -curveDrop(RANGE.fireZ - z) : 0); // altura do terreno com a curvatura
// Estado inicial do projétil: e = ângulo do cano acima da linha de mira, w = desvio lateral (rad).
function launch(o, d, L, e, w) {
  const hl = Math.hypot(d.x, d.z) || 1e-6, ce = Math.cos(e), se = Math.sin(e), sw = Math.sin(w);
  const rx = -d.z / hl, rz = d.x / hl; // para a direita da linha de mira
  const ux = (-d.x * d.y) / hl, uy = hl, uz = (-d.z * d.y) / hl; // para cima, perpendicular à linha de mira
  return {
    x: o.x - ux * L.sh, y: o.y - uy * L.sh, z: o.z - uz * L.sh, t: 0,
    vx: (d.x * ce + ux * se + rx * sw) * L.v, vy: (d.y * ce + uy * se) * L.v, vz: (d.z * ce + uz * se + rz * sw) * L.v,
  };
}

// Ângulos (mil) para o projétil, saindo de o com a mira no ponto T, passar por T com o vento e a Terra dados.
export function solveAim(L, o, T, wind, E) {
  const d = T.clone().sub(o), dist = d.length();
  d.normalize();
  let e = 0, w = 0;
  for (let i = 0; i < 6; i++) {
    const b = launch(o, d, L, e, w);
    let px, py, pz, pt;
    do { px = b.x; py = b.y; pz = b.z; pt = b.t; advance(b, L, wind, STEP, E); } while (b.z > T.z && b.t < 20 && b.vz < -20);
    if (b.z > T.z) return null; // não chega
    const k = (T.z - pz) / (b.z - pz), dx = px + (b.x - px) * k - T.x, dy = py + (b.y - py) * k - T.y;
    const t = pt + (b.t - pt) * k;
    if (Math.abs(dx) < 0.02 && Math.abs(dy) < 0.02) return { e: e * 1000, w: w * 1000, t, d: dist };
    e -= dy / dist; w -= dx / dist;
    if (Math.abs(e) > 0.2) return null;
  }
  return null;
}

const PLATE_KG = 78.5; // aço de 10 mm: massa por m²
const _n = new THREE.Vector3(0, 0, 1);
const _z = new THREE.Vector3(0, 0, 1);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _v = new THREE.Vector3();
const br = (v, d = 1) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const meters = (v) => (Math.abs(v) < 1 ? `${Math.round(Math.abs(v) * 100)} cm` : `${br(Math.abs(v))} m`);


export function trainingBest() {
  if (!settings.training || typeof settings.training !== 'object') settings.training = {};
  return settings.training;
}

// face do alvo: anéis numerados (canvas reaproveitado)
let faceTex = null;
function targetFace() {
  if (faceTex) return faceTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  drawFace(c.getContext('2d'), 256);
  faceTex = new THREE.CanvasTexture(c);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  return faceTex;
}
function drawFace(ctx, s, highlight = false) {
  const R = s / 2;
  ctx.clearRect(0, 0, s, s);
  for (let i = 10; i >= 1; i--) {
    ctx.beginPath();
    ctx.arc(R, R, (R * i) / 10, 0, Math.PI * 2);
    ctx.fillStyle = i <= 2 ? '#c8262e' : i % 2 ? '#f1ece0' : (highlight ? '#ff9a4a' : '#2a2d31');
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

export class Training {
  constructor(game, cfg) {
    this.game = game;
    this.cfg = cfg;
    this.area = cfg.area === 'dojo' ? 'dojo' : 'range';
    this.challenge = cfg.variant === 'challenge';
    // pista extrema: alvos de 500 a 2.000 m além da barreira, impacto com atraso (tempo de voo)
    this.ultra = this.area === 'range' && cfg.lane === 'ultra';
    this.extreme = this.ultra || (this.area === 'range' && cfg.lane === 'extreme');
    this.distances = this.ultra ? ULTRA : this.extreme ? EXTREME : RANGE.distances;
    this.farZ = this.ultra ? -4900 : -2720; // fim do terreno
    const az = HEADINGS[cfg.heading] ?? 90;
    this.earth = earth(LAT, az, RANGE.fireZ);
    this.earth0 = earth(LAT, az, 0); // a mesma Terra para as contas que partem de z = 0
    this.showDope = cfg.dope !== 'hide';
    this.dial = {}; // cliques das torres, por arma: { e, w } em mil
    this.zeroSel = {}; // zeragem escolhida no painel, por arma (sem escolha = a da arma)
    this.bullets = [];
    this.lastTrigger = -1;
    this.puffs = [];
    this.hidden = [];
    this.objects = [];
    this.timers = [];
    this.plates = [];
    this.stalks = [];
    this.pieces = [];
    this.stats = { shots: 0, hits: 0, points: 0, best: 0, byDist: {} };
    this.cuts = { total: 0, diag: 0, horiz: 0, combo: 0, bestCombo: 0, score: 0, lastT: -9, good: 0, wrong: 0 };
    this.ended = false;
  }

  after(sec, fn) { this.timers.push({ t: this.game.time + sec, fn }); }

  // ---------- montagem ----------
  setup() {
    document.body.classList.add('training');
    this.buildHud();
    if (this.extreme) this.buildExtreme();
    this.buildPlates();
    this.buildStalks();
    if (this.area === 'range') {
      this.onKey = (e) => { 
        if (!this.game.active) return;
        if (e.code === 'KeyZ' && !e.repeat) this.cycleZero();
        if (e.code === 'KeyV' && !e.repeat) this.autoAdjust();
        const t = { ArrowUp: ['e', 1], ArrowDown: ['e', -1], ArrowRight: ['w', 1], ArrowLeft: ['w', -1] }[e.code];
        if (t) { e.preventDefault(); this.turn(t[0], t[1] * (e.shiftKey ? 10 : 1)); }
        if (e.code === 'Backspace') { e.preventDefault(); this.turn('zero'); }
      };
      window.addEventListener('keydown', this.onKey);
    }
    if (this.area === 'range' && this.challenge) {
      // desafio: alvos em ordem de distância, um disparo para cada
      this.queue = [];
      for (const d of this.distances) for (const p of shuffle(this.plates.filter((q) => q.d === d))) this.queue.push(p);
      this.qi = 0;
      this.highlight(this.queue[0]);
    }
    if (this.area === 'dojo' && this.challenge) {
      this.timeLeft = 60;
      this.pickStalk();
    }
    this.render();
  }

  playerStart() {
    if (this.area === 'dojo') return { x: 0, z: cellToWorld(20), yaw: Math.PI };
    return { x: 0, z: RANGE.fireZ - 0.3, yaw: 0 };
  }

  buildPlates() {
    const g = this.game;
    const layout = this.ultra
      ? { 2500: [-30, 22], 3000: [-14, 40], 3500: [-56, 7], 4000: [-34, 22] }
      : this.extreme
      ? { 500: [-12, 12], 1000: [-10, 15], 1500: [-26, 8], 2000: [-6, 18] } // ângulos distintos: nenhum alvo encobre outro
      : { 25: [-9, 9], 50: [-7, 7], 100: [-5.5, 5.5], 150: [-1.6, 1.6], 200: [-4, 4] };
    const radius = this.ultra
      ? { 2500: 3, 3000: 3.4, 3500: 3.8, 4000: 4.2 }
      : this.extreme
      ? { 500: 1.0, 1000: 1.5, 1500: 2.0, 2000: 2.6 }
      : { 25: 0.25, 50: 0.3, 100: 0.42, 150: 0.55, 200: 0.7 };
    const post = new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.8 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.5, metalness: 0.7 });
    for (const d of this.distances) {
      for (const x of layout[d]) {
        const R = radius[d];
        const z = RANGE.fireZ - d;
        const grp = new THREE.Group();
        const gy = this.extreme ? groundY(z) : 0;
        grp.position.set(x, gy, z);
        const hingeY = Math.max(1.55 + R, 2 * R + 0.55); // a placa inteira fica acima do chão
        for (const sx of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08 * (1 + R), hingeY + 0.1, 0.08 * (1 + R)), post);
          leg.position.set(sx * (R + 0.15), (hingeY + 0.1) / 2, 0);
          leg.castShadow = true;
          grp.add(leg);
        }
        const bar = new THREE.Mesh(new THREE.BoxGeometry(2 * R + 0.38, 0.08, 0.08), post);
        bar.position.set(0, hingeY + 0.06, 0);
        grp.add(bar);
        const pivot = new THREE.Group();
        pivot.position.set(0, hingeY, 0);
        grp.add(pivot);
        const chain = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.03), steel);
        chain.position.set(0, -0.1, 0);
        pivot.add(chain);
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.03, 40), [steel, new THREE.MeshStandardMaterial({ map: targetFace(), roughness: 0.7 }), steel]);
        plate.rotation.x = Math.PI / 2;
        plate.position.set(0, -0.2 - R, 0);
        plate.castShadow = true;
        pivot.add(plate);
        const glow = new THREE.Mesh(new THREE.RingGeometry(R * 1.08, R * 1.25, 40), new THREE.MeshBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: 0.9, fog: false, side: THREE.DoubleSide }));
        glow.position.set(0, -0.2 - R, 0.03);
        glow.visible = false;
        pivot.add(glow);
        g.scene.add(grp);
        this.objects.push(grp);
        this.plates.push({ d, x, z, R, cy: gy + hingeY - 0.2 - R, hingeY: gy + hingeY, pivot, glow, swing: 0, vel: 0, hits: [] });
      }
    }
  }

  // terreno aberto até 2,7 km (ultra: 4,9 km), curvo como a Terra, sem a barreira do fundo; neblina e
  // plano de corte da câmera ampliados
  buildExtreme() {
    const g = this.game;
    g.scene.traverse((o) => { if (o.userData.rangeBack && o.visible) { o.visible = false; this.hidden.push(o); } });
    const add = (m) => { g.scene.add(m); this.objects.push(m); return m; };
    const z0 = -240, L = z0 - (this.ultra ? this.farZ : -2740), U = this.ultra;
    const tex = TX.groundSand(13);
    tex.repeat.set(1600 / 8, L / 8);
    const ground = add(new THREE.Mesh(new THREE.PlaneGeometry(1600, L, 1, Math.round(L / 25)), new THREE.MeshStandardMaterial({ map: tex, color: 0xb4a682, roughness: 1 })));
    const gp = ground.geometry.attributes.position; // desce com a distância
    for (let i = 0; i < gp.count; i++) gp.setZ(i, groundY(z0 - L / 2 - gp.getY(i)));
    ground.geometry.computeVertexNormals();
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, z0 - L / 2);
    // faixas de distância e postes laranja ao lado de cada linha de alvos
    const lineMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d0, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xff7a2a, roughness: 0.6 });
    for (const d of this.distances) {
      const z = RANGE.fireZ - d, px = U ? 74 : 30, ps = U ? 2 : 1;
      const l = add(new THREE.Mesh(new THREE.PlaneGeometry(px * 2, 0.6 * ps), lineMat));
      l.rotation.x = -Math.PI / 2;
      l.position.set(0, groundY(z) + 0.03, z);
      for (const x of [-px, px]) {
        const pole = add(new THREE.Mesh(new THREE.BoxGeometry(0.5 * ps, 6 * ps, 0.5 * ps), poleMat));
        pole.position.set(x, groundY(z) + 3 * ps, z);
      }
    }
    // morros no horizonte e moitas espalhadas (referência de profundidade)
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x8c9a6a, roughness: 1, flatShading: true });
    const hillGeo = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    for (const [x, z, sx, sy] of [...(U ? [[-700, -5150, 620, 190], [500, -5300, 760, 240], [0, -5500, 1100, 320], [-1000, -3300, 420, 130], [1050, -3700, 430, 140]] : [[-500, -2650, 420, 120], [300, -2750, 520, 160], [0, -2900, 700, 210]]), [-900, -1800, 300, 90], [950, -1500, 320, 100], [-700, -900, 200, 60], [760, -700, 220, 70]]) {
      const h = add(new THREE.Mesh(hillGeo, hillMat));
      h.scale.set(sx, sy, sx * 0.6);
      h.position.set(x, -2, z);
    }
    const bushGeo = new THREE.IcosahedronGeometry(1, 0);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x5e7040, roughness: 1, flatShading: true });
    const n = U ? 420 : 260, deep = U ? 4450 : 2300;
    const bush = add(new THREE.InstancedMesh(bushGeo, bushMat, n));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      const z = -260 - rnd() * deep;
      let x = (rnd() - 0.5) * 500;
      const clear = z < -2000 ? 76 : 26;
      if (Math.abs(x) < clear) x += Math.sign(x || 1) * clear; // a linha de tiro fica livre
      const s = 0.8 + rnd() * 1.6 + (-z / 2300) * 1.5;
      v.set(x, groundY(z) + s * 0.35, z);
      q.setFromAxisAngle(sc.set(0, 1, 0), rnd() * 6);
      m4.compose(v, q, sc.set(s * 1.3, s * 0.7, s));
      bush.setMatrixAt(i, m4);
    }
    bush.instanceMatrix.needsUpdate = true;
    // as birutas maiores ao longo da pista (EXTREME_SOCKS) são criadas pela partida, com as demais
    // neblina mais distante e plano de corte da câmera estendido
    this.saved = { fog: g.scene.fog ? [g.scene.fog.near, g.scene.fog.far] : null, far: g.camera.far, near: g.camera.near };
    if (g.scene.fog) { g.scene.fog.near = U ? 1600 : 900; g.scene.fog.far = U ? 11000 : 6500; }
    g.camera.far = U ? 7500 : 4000;
    g.camera.updateProjectionMatrix();
  }

  zeroOf(def) { return this.zeroSel[def.id] || loadOf(def).zero; }

  cycleZero() {
    const def = this.game.player.weapon && this.game.player.weapon.def;
    if (!def || def.melee || def.beam || def.rocket || this.zoneOf() !== 'range') return;
    const L = loadOf(def), cur = this.zeroOf(def);
    // só distâncias que a munição alcança com o ajuste da mira
    const ok = ZEROS.filter((z) => zeroAngle(L, z) !== null);
    const next = ok.find((z) => z > cur) || ok[0];
    this.zeroSel[def.id] = next;
    this.game.audio.beep(1400, 0.04, 0.12);
    this.pop(`Mira regulada para ${next.toLocaleString('pt-BR')} m`, '#cfe3ff');
    this.render();
  }

  // Torres da luneta: cada clique move o ponto de impacto 0,1 mil (e: para cima; w: para a direita).
  turn(ax, n) {
    const def = this.game.player.weapon && this.game.player.weapon.def;
    if (!def || def.melee || def.beam || def.rocket || this.zoneOf() !== 'range') return;
    const D = this.dialOf(def);
    this.auto = null; // ajuste manual: o relatório do automático deixa de valer
    if (ax === 'zero') D.e = D.w = 0;
    else D[ax] = Math.round(Math.min(DIAL[ax][1], Math.max(DIAL[ax][0], D[ax] + n * CLICK)) * 10) / 10;
    this.dial[def.id] = D;
    this.game.audio.beep(ax === 'w' ? 2100 : 1800, 0.015, 0.1);
    this.render();
  }

  // Ajuste automático (só no modo livre): escolhe o alvo apontado e regula torres e, se preciso, a
  // regulagem da mira, com a distância, o vento do momento, o giro e a rotação e curvatura da Terra.
  autoAdjust() {
    const g = this.game, def = g.player.weapon && g.player.weapon.def;
    if (this.challenge || this.ended || !def || def.melee || def.beam || def.rocket || this.zoneOf() !== 'range') return;
    const o = g.camera.position, look = g.camera.getWorldDirection(new THREE.Vector3());
    let plate = null, best = 0.06; // até 3,4° de onde se aponta
    for (const p of this.plates) {
      const a = look.angleTo(_v.set(p.x, p.cy, p.z).sub(o));
      if (a < best) { best = a; plate = p; }
    }
    const fail = (text) => { this.auto = { id: def.id, text }; this.render(); };
    if (!plate) return fail('aponte a mira para perto de um alvo e tente de novo.');
    const L = loadOf(def), T = new THREE.Vector3(plate.x, plate.cy, plate.z), w = g.wind.vector();
    const wind = { x: w.x, z: w.z }, calm = { x: 0, z: 0 }, name = `${plate.d.toLocaleString('pt-BR')} m`;
    const full = solveAim(L, o, T, wind, this.earth), still = solveAim(L, o, T, calm, this.earth), base = solveAim(L, o, T, calm, null);
    const beyond = `o alvo de ${name} está fora do alcance desta arma.`;
    if (!full || !still || !base) return fail(beyond);
    // regulagem atual se o que falta couber nas torres; senão, a maior que a munição e o alvo permitem
    let zero = this.zeroOf(def), e = full.e - (zeroAngle(L, zero) || 0) * 1000;
    if (e < DIAL.e[0] || e > DIAL.e[1]) {
      for (const z of ZEROS) {
        const a = zeroAngle(L, z);
        if (a == null) continue;
        const r = full.e - a * 1000;
        if (r >= DIAL.e[0] && r <= DIAL.e[1]) { zero = z; e = r; }
      }
    }
    if (e < DIAL.e[0] || e > DIAL.e[1] || full.w < DIAL.w[0] || full.w > DIAL.w[1]) return fail(beyond);
    const D = { e: Math.round(e * 10) / 10, w: Math.round(full.w * 10) / 10 };
    this.zeroSel[def.id] = zero;
    this.dial[def.id] = D;
    // o que cada variável pede, em mil: positivo = para cima / para a direita
    const side = (v) => (Math.abs(v) < 0.05 ? '0' : `${v > 0 ? '▶' : '◀'}${br(Math.abs(v))}`);
    const up = (v) => (Math.abs(v) < 0.05 ? '0' : `${v > 0 ? '▲' : '▼'}${br(Math.abs(v))}`);
    const spin = -(spinDrift(L, still.t) / still.d) * 1000;
    const text = `alvo de ${name}, voo de ${br(full.t)} s, mira regulada para ${zero.toLocaleString('pt-BR')} m.<br>`
      + `Gravidade e ar ${up(base.e)} · Terra ${up(still.e - base.e)} e ${side(still.w - spin)} · giro ${side(spin)} · `
      + `vento ${side(full.w - still.w)} (lado) e ${up(full.e - still.e)} (altura), em mil. Curvatura: o alvo está ${br(curveDrop(plate.d) * 100)} cm abaixo do horizonte, já na linha de mira.`;
    this.auto = { id: def.id, text };
    g.audio.beep(2400, 0.05, 0.14);
    this.render();
  }

  dialOf(def) { return this.dial[def.id] || { e: 0, w: 0 }; }

  // Tabela de tiro: quanto o projétil chega abaixo (▼) ou acima (▲) e à direita (▶) ou à esquerda (◀) do
  // centro, em mil, sem vento, já com a Terra, o giro e os cliques dados nas torres.
  dope(def) {
    const L = loadOf(def), Z = this.zeroOf(def), D = this.dialOf(def), key = `${def.id}|${Z}|${D.e}|${D.w}`;
    if (this.dopeKey !== key) {
      this.dopeKey = key;
      this.dopeRow = profile(L, (zeroAngle(L, Z) || 0) + D.e / 1000, this.distances, undefined, this.earth0).map((q, i) => {
        const d = this.distances[i].toLocaleString('pt-BR');
        if (!q || -q.y / q.d > 0.14) return `${d} m: fora de alcance`;
        const mil = (-(q.y + curveDrop(q.d)) / q.d) * 1000, side = (q.x / q.d) * 1000 + D.w;
        return `${d} m ${Math.abs(mil) < 0.05 ? '●' : `${mil > 0 ? '▼' : '▲'}${br(Math.abs(mil))}`}${Math.abs(side) < 0.05 ? '' : ` ${side > 0 ? '▶' : '◀'}${br(Math.abs(side))}`}`;
      }).join(' · ');
    }
    return this.dopeRow;
  }

  buildStalks() {
    const g = this.game;
    this.bambooMat = new THREE.MeshStandardMaterial({ map: bambooTex(), roughness: 0.6 });
    this.innerMat = new THREE.MeshStandardMaterial({ color: 0xe9e2b8, roughness: 0.8 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.85 });
    const xs = [-15, -9, -3, 3, 9, 15];
    const zs = [cellToWorld(24), cellToWorld(28)];
    for (const z of zs) for (const x of xs) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.55), wood);
      base.position.set(x, 0.07, z);
      base.castShadow = true;
      g.scene.add(base);
      this.objects.push(base);
      const mark = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 32), new THREE.MeshBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
      mark.rotation.x = -Math.PI / 2;
      mark.position.set(x, 0.16, z);
      mark.visible = false;
      g.scene.add(mark);
      this.objects.push(mark);
      const s = { x, z, r: 0.055, full: 1.75, h: 1.75, mesh: null, cap: null, mark };
      this.resetStalk(s);
      this.stalks.push(s);
    }
  }

  resetStalk(s) {
    s.h = s.full;
    s.cutCount = 0;
    this.drawStalk(s, null);
  }

  // desenha o tronco de 0,14 m até a altura h; o topo pode ter o corte inclinado (ângulo a)
  drawStalk(s, cutAngle) {
    const g = this.game;
    if (s.mesh) s.mesh.removeFromParent();
    if (s.cap) s.cap.removeFromParent();
    const len = s.h - 0.14;
    const geo = new THREE.CylinderGeometry(s.r, s.r * 1.06, len, 14, 1, false);
    geo.translate(0, 0.14 + len / 2, 0);
    s.mesh = new THREE.Mesh(geo, this.bambooMat);
    s.mesh.position.set(s.x, 0, s.z);
    s.mesh.castShadow = true;
    g.scene.add(s.mesh);
    if (cutAngle != null) {
      // face do corte (elipse clara) inclinada conforme o golpe
      const cap = new THREE.Mesh(new THREE.CircleGeometry(s.r * 1.02, 16), this.innerMat);
      cap.rotation.x = -Math.PI / 2;
      const holder = new THREE.Group();
      holder.add(cap);
      holder.position.set(s.x, s.h + 0.002, s.z);
      holder.rotation.set(0, s.cutYaw || 0, cutAngle);
      cap.scale.set(1 / Math.cos(Math.min(1.2, Math.abs(cutAngle))), 1, 1);
      g.scene.add(holder);
      s.cap = holder;
    } else s.cap = null;
  }

  dispose() {
    document.body.classList.remove('training');
    if (this.onKey) window.removeEventListener('keydown', this.onKey);
    clearInterval(this.hold);
    for (const o of this.hidden) o.visible = true;
    this.hidden = [];
    for (const f of this.puffs) f.mesh.removeFromParent();
    this.puffs = [];
    for (const b of this.bullets) b.mesh.removeFromParent();
    this.bullets = [];
    if (this.saved) {
      const g = this.game;
      if (g.scene.fog && this.saved.fog) { g.scene.fog.near = this.saved.fog[0]; g.scene.fog.far = this.saved.fog[1]; }
      g.camera.far = this.saved.far;
      g.camera.near = this.saved.near;
      g.camera.updateProjectionMatrix();
      this.saved = null;
    }
    for (const o of this.objects) o.removeFromParent();
    for (const s of this.stalks) { if (s.mesh) s.mesh.removeFromParent(); if (s.cap) s.cap.removeFromParent(); }
    for (const p of this.pieces) p.mesh.removeFromParent();
    this.objects = [];
    if (this.hud) this.hud.root.remove();
    this.hud = null;
  }

  // ---------- HUD ----------
  buildHud() {
    const root = document.createElement('div');
    root.id = 'train-hud';
    root.innerHTML = `
      <div class="tr-panel"><h4></h4><div class="tr-lines"></div><div class="tr-timer hidden"></div></div>
      <div class="tr-scope hidden"><canvas width="180" height="180"></canvas><p></p></div>
      <div class="tr-pop"></div>`;
    document.getElementById('hud').appendChild(root);
    const q = (s) => root.querySelector(s);
    // em telas pequenas de toque o painel começa recolhido, para não cobrir os controles
    const panel = q('.tr-panel');
    if (document.body.classList.contains('touch') && Math.min(window.innerWidth, window.innerHeight) < 500) panel.classList.add('tr-closed');
    q('.tr-panel h4').onpointerdown = (e) => {
      if (!document.body.classList.contains('touch')) return;
      e.preventDefault(); e.stopPropagation();
      panel.classList.toggle('tr-closed');
    };
    this.hud = { root, title: q('.tr-panel h4'), lines: q('.tr-lines'), timer: q('.tr-timer'), scope: q('.tr-scope'), canvas: q('.tr-scope canvas'), cap: q('.tr-scope p'), pop: q('.tr-pop') };
  }

  pop(text, color = '#6dff9e') {
    const el = this.hud.pop;
    el.textContent = text;
    el.style.color = color;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }

  zoneOf() {
    const p = this.game.player.pos;
    return p.z > cellToWorld(18) ? 'dojo' : 'range';
  }

  render() {
    if (!this.hud) return;
    const zone = this.zoneOf();
    this.zone = zone;
    const L = [];
    if (zone === 'range') {
      this.hud.title.textContent = 'Estande de longa distância';
      const st = this.stats;
      const acc = st.shots ? Math.round((st.hits / st.shots) * 100) : 0;
      L.push(`Disparos ${st.shots} · acertos ${st.hits} (${acc}%) · pontos ${st.points}`);
      for (const d of this.distances) { const b = st.byDist[d]; if (b) L.push(`${d.toLocaleString('pt-BR')} m: ${b.h}/${b.s} · melhor ${b.best}`); }
      const sc = WIND_SCENARIOS[this.cfg.wind] || WIND_SCENARIOS.none;
      L.push(`Vento: ${sc.label.toLowerCase()} · leia a biruta`);
      const def = this.game.player && this.game.player.weapon && this.game.player.weapon.def;
      if (def && !def.melee && !def.beam && !def.rocket) {
        L.push(`Mira regulada para ${this.zeroOf(def).toLocaleString('pt-BR')} m · <button class="tr-zero" type="button">mudar (Z)</button>`);
        const D = this.dialOf(def), n = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${br(Math.abs(v))}`;
        L.push(`Torres${document.body.classList.contains('touch') ? '' : ' (setas)'}: elevação <b>${n(D.e)}</b> · lateral <b>${n(D.w)}</b> mil <span class="tr-turn"><button type="button" data-t="e,-1" aria-label="Elevação: descer 0,1 mil">▼</button><button type="button" data-t="e,1" aria-label="Elevação: subir 0,1 mil">▲</button><button type="button" data-t="w,-1" aria-label="Lateral: 0,1 mil para a esquerda">◀</button><button type="button" data-t="w,1" aria-label="Lateral: 0,1 mil para a direita">▶</button><button type="button" data-t="zero,0">zerar</button></span>`);
        if (!this.challenge) L.push(`<button class="tr-auto" type="button">Ajuste automático${document.body.classList.contains('touch') ? '' : ' (V)'}</button>`);
        if (this.auto && this.auto.id === def.id) L.push(`Automático: ${this.auto.text}`);
        L.push(this.showDope ? `Falta corrigir sem contar o vento, em mil: ${this.dope(def)}` : 'Tabela de tiro escondida: leia o desvio no retículo.');
        if (this.ultra && !document.body.classList.contains('touch')) L.push('Curvatura: o alvo de 4.000 m fica 1,26 m abaixo do seu horizonte plano.');
      }
      if (this.spot) L.push(this.spot);
      if (this.queue && !this.ended) {
        const t = this.queue[this.qi];
        if (t) L.push(`Desafio: alvo ${this.qi + 1}/${this.queue.length} · ${t.d.toLocaleString('pt-BR')} m (marcado em laranja)`);
      } else if (!this.queue) L.push('Livre: atire à vontade. B troca de arma.');
    } else {
      const c = this.cuts;
      this.hud.title.textContent = 'Dojô · cortes em bambu';
      L.push(`Cortes ${c.total} · diagonais ${c.diag} · horizontais ${c.horiz}`);
      L.push(`Sequência ${c.combo} · melhor ${c.bestCombo}`);
      if (this.challenge && this.area === 'dojo') {
        L.push(`Pontos ${c.score} · certos ${c.good} · tipo errado ${c.wrong}`);
        if (this.want) L.push(`Corte pedido: <b>${this.want === 'diag' ? 'DIAGONAL (golpe leve)' : 'HORIZONTAL (golpe pesado)'}</b> no bambu marcado`);
      } else L.push('Golpe leve: diagonal · golpe pesado (botão direito): horizontal · mire na altura do corte');
    }
    this.hud.lines.innerHTML = L.map((x) => `<div${/^(Livre|Vento|Curvatura|[\d.]+ m: )/.test(x) ? ' class="tr-min"' : ''}>${x}</div>`).join('');
    const zb = this.hud.lines.querySelector('.tr-zero');
    if (zb) zb.onclick = (e) => { e.preventDefault(); this.cycleZero(); };
    const au = this.hud.lines.querySelector('.tr-auto');
    if (au) au.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); this.autoAdjust(); };
    // toque: um clique por vez; segurar repete em passos de 1 mil
    this.hud.lines.querySelectorAll('.tr-turn button').forEach((b) => {
      b.onpointerdown = (e) => {
        e.preventDefault(); e.stopPropagation();
        const [ax, n] = b.dataset.t.split(',');
        clearInterval(this.hold);
        const stop = () => { clearInterval(this.hold); window.removeEventListener('pointerup', stop); window.removeEventListener('pointercancel', stop); };
        window.addEventListener('pointerup', stop); window.addEventListener('pointercancel', stop);
        if (ax !== 'zero') this.hold = setInterval(() => this.turn(ax, n * 10), 260);
        this.turn(ax, +n);
      };
    });
  }

  drawScope(plate, last) {
    const c = this.hud.canvas;
    const ctx = c.getContext('2d');
    const s = c.width;
    drawFace(ctx, s);
    for (const h of plate.hits.slice(-6)) {
      const px = s / 2 + (h.dx / plate.R) * (s / 2);
      const py = s / 2 - (h.dy / plate.R) * (s / 2);
      ctx.beginPath();
      ctx.arc(px, py, h === last ? 6 : 4, 0, Math.PI * 2);
      ctx.fillStyle = h === last ? '#ffd166' : '#555';
      ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.stroke();
    }
    this.hud.scope.classList.remove('hidden');
    const cm = (v) => `${Math.abs(Math.round(v * 100))} cm`;
    const dir = [];
    if (Math.abs(last.dy) > 0.02) dir.push(`${cm(last.dy)} ${last.dy > 0 ? 'acima' : 'abaixo'}`);
    if (Math.abs(last.dx) > 0.02) dir.push(`${cm(last.dx)} à ${last.dx > 0 ? 'direita' : 'esquerda'}`);
    this.hud.cap.textContent = `${plate.d.toLocaleString('pt-BR')} m · ${last.score} pontos${dir.length ? ` · ${dir.join(', ')} do centro` : ' · no centro!'}${last.v ? ` · voo de ${br(last.t, 2)} s, chegou a ${Math.round(last.v)} m/s` : ''}`;
  }

  highlight(plate) {
    for (const p of this.plates) p.glow.visible = p === plate;
  }

  // ---------- disparos no estande ----------
  // Chamado pelo jogo para cada projétil do jogador. A mira aponta pela linha o→d; o cano fica abaixo
  // dela e inclinado para cima o suficiente para cruzá-la na distância de regulagem.
  // Devolve o ponto final só para feixes de energia (instantâneos); projéteis seguem em voo.
  fire(shooter, o, d, def) {
    const g = this.game;
    // vários chumbos de um mesmo disparo contam como um tiro
    const first = shooter.shots !== this.lastTrigger;
    this.lastTrigger = shooter.shots;
    const trig = first ? (this.trig = { hit: false, counted: false, left: 0 }) : this.trig;
    trig.left++;
    if (first && !this.ended && this.zoneOf() === 'range') { this.stats.shots++; this.render(); }
    const hl = Math.hypot(d.x, d.z) || 1e-6;
    const ray = { trig, pass: new Map(), def, back: d.z > -0.2 };
    if (def.beam) {
      _a.copy(o); _b.copy(o).addScaledVector(d, this.ultra ? 4800 : this.extreme ? 2600 : 260);
      const c = this.collide(ray, _a, _b);
      const end = new THREE.Vector3().copy(c ? c.p : _b);
      ray.t = 0; ray.L = null;
      this.finishShot(ray, c);
      return end;
    }
    const L = loadOf(def);
    const D = this.dialOf(def);
    const e = (zeroAngle(L, this.zeroOf(def)) || 0) + D.e / 1000;
    const b = Object.assign(ray, { L }, launch(o, d, L, e, D.w / 1000));
    b.mesh = new THREE.Mesh(streakGeo, streakMat);
    b.mesh.visible = false;
    b.mesh.frustumCulled = false;
    g.scene.add(b.mesh);
    this.bullets.push(b);
    return null;
  }

  // Avança os projéteis em voo; o resultado não depende da taxa de quadros.
  fly(dt) {
    const g = this.game, w = g.wind.vector();
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      let left = dt, c = null, gone = false;
      while (left > 1e-7 && !c && !gone) {
        _a.set(b.x, b.y, b.z);
        let part = Math.min(CHUNK, left);
        left -= part;
        while (part > 1e-7) { const h = Math.min(STEP, part); advance(b, b.L, w, h, this.earth); part -= h; }
        _b.set(b.x, b.y, b.z);
        c = this.collide(b, _a, _b);
        gone = b.t > 20 || b.z < this.farZ || Math.abs(b.x) > 800;
      }
      if (c || gone) {
        this.bullets.splice(i, 1);
        b.mesh.removeFromParent();
        this.finishShot(b, c);
      } else this.drawBullet(b);
    }
  }

  // risco luminoso do projétil, com espessura mínima na tela para ser visto pela luneta
  drawBullet(b) {
    const cam = this.game.camera, m = b.mesh;
    m.position.set(b.x, b.y, b.z);
    const dist = m.position.distanceTo(cam.position);
    const px = dist * Math.tan((cam.fov * Math.PI) / 360) * 0.0045;
    const sp = _v.set(b.vx, b.vy, b.vz).length();
    m.quaternion.setFromUnitVectors(_z, _v.divideScalar(sp));
    m.scale.set(Math.max(0.006, px), Math.max(0.006, px), Math.min(sp * 0.006, dist * 0.2));
    m.visible = b.t > 0.012;
  }

  // Primeiro obstáculo no trecho A→B: placa, poste do alvo, muro ou chão.
  collide(b, A, B) {
    const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) return null;
    let best = 1.0000001, out = null;
    const h = this.game.world.raycast(A.x, A.y, A.z, dx / len, dy / len, dz / len, len);
    // pista extrema: a barreira do fundo não existe; além dela só há terreno aberto
    if (h && !h.ground && !(this.extreme && h.z < RANGE.endZ + 3)) {
      best = h.t / len;
      out = { p: new THREE.Vector3(h.x, h.y, h.z), n: new THREE.Vector3(h.nx, h.ny, h.nz), mat: h.box ? h.box.mat : 'concrete' };
    }
    const ga = this.extreme ? groundY(A.z) : 0, gb = this.extreme ? groundY(B.z) : 0;
    if (B.y <= gb && A.y > ga) {
      const k = (A.y - ga) / (A.y - ga - B.y + gb);
      if (k < best) { best = k; out = { p: new THREE.Vector3(A.x + dx * k, ga + (gb - ga) * k, A.z + dz * k), n: new THREE.Vector3(0, 1, 0), mat: 'concrete', ground: true }; }
    }
    if (dz < 0) for (const p of this.plates) {
      if (A.z < p.z || B.z >= p.z) continue;
      const k = (p.z - A.z) / dz;
      if (k >= best) continue;
      const x = A.x + dx * k, y = A.y + dy * k, ox = x - p.x, oy = y - p.cy, rr = Math.hypot(ox, oy);
      b.pass.set(p, { dx: ox, dy: oy });
      if (rr <= p.R) { best = k; out = { p: new THREE.Vector3(x, y, p.z + 0.02), plate: p, dx: ox, dy: oy, r: rr }; continue; }
      const leg = 0.04 * (1 + p.R);
      if ((Math.abs(Math.abs(ox) - p.R - 0.15) < leg && y < p.hingeY + 0.1) || (Math.abs(ox) < p.R + 0.19 && Math.abs(y - p.hingeY - 0.06) < 0.04)) {
        best = k; out = { p: new THREE.Vector3(x, y, p.z + leg), n: _n, mat: 'wood' };
      }
    }
    return out;
  }

  // Fim do voo: marca o acerto ou o erro, com efeitos no ponto real do impacto.
  finishShot(b, c) {
    const g = this.game, T = b.trig;
    const v = b.L ? Math.hypot(b.vx, b.vy, b.vz) : 0;
    T.left--;
    if (c && !c.plate) {
      const dist = c.p.distanceTo(g.camera.position);
      if (b.def.beam) g.effects.energyImpact(c.p, c.n); else g.effects.impact(c.p, c.n, c.mat);
      if (dist < 40) g.audio.impact(c.p, c.mat);
      else if (c.ground) this.puff(c.p, this.ultra ? 2.4 : Math.min(1, 0.15 + dist / 700)); // poeira visível pela luneta
    }
    if (this.ended || this.area !== 'range') { if (c && c.plate) this.strike(b, c, v); return; }
    if (c && c.plate) {
      const p = c.plate, score = Math.max(1, 10 - Math.floor((c.r / p.R) * 10));
      const hit = { dx: c.dx, dy: c.dy, score, t: b.t, v };
      this.strike(b, c, v);
      p.hits.push(hit);
      this.stats.points += score;
      this.drawScope(p, hit);
      this.pop(`${p.d.toLocaleString('pt-BR')} m · ${score}`, score >= 9 ? '#ffd166' : '#6dff9e');
      this.spotter(p, hit.dx, hit.dy, score);
      if (!T.hit) {
        T.hit = T.counted = true;
        this.stats.hits++;
        g.player.hits++;
        this.addDist(p.d, true, score);
        if (this.challenge) this.challengeShot(p, score);
      }
      this.render();
      return;
    }
    if (T.hit || T.left > 0 || T.counted) return; // outro chumbo já valeu ou ainda está no ar
    T.counted = true;
    this.miss(b, c);
    if (this.challenge) this.challengeShot(null);
    this.render();
  }

  // placa atingida: balança conforme o impulso do projétil e a altura do acerto; o som viaja até o atirador
  strike(b, c, v) {
    const g = this.game, p = c.plate;
    const arm = 0.2 + p.R, M = Math.PI * p.R * p.R * PLATE_KG;
    const I = M * (arm * arm + (p.R * p.R) / 4);
    const J = b.L ? (b.L.m / 1000) * v : 2;
    p.vel += (J * (p.hingeY - c.p.y)) / I;
    g.effects.impact(c.p, _n, 'metal');
    if (p.d > 250) this.flash(c.p, p.R);
    const ring = () => g.audio.beep(Math.max(900, 2600 - p.d * 4), 0.18, Math.max(0.04, 0.3 - Math.min(p.d, 300) / 900));
    if (p.d > 40) this.after(p.d / SOUND, ring); else ring();
  }

  // Desvio do tiro no plano do alvo p. Se o chão parou o projétil pouco antes, prolonga a trajetória até lá.
  offset(b, c, p) {
    const q = b.pass.get(p);
    if (q || !c || !c.ground || !b.L) return q || null;
    const left = c.p.z - p.z;
    if (left < 0 || left > p.d * 0.03 || b.vz > -20) return null;
    const t = left / -b.vz;
    return { dx: c.p.x + b.vx * t - p.x, dy: c.p.y + b.vy * t - (G * t * t) / 2 - p.cy };
  }

  // erro: atribuído ao alvo por onde o tiro passou mais perto, ou ao que está na direção dele
  miss(b, c) {
    const lim = this.extreme ? 0.02 : 0.03;
    const o = this.game.player.pos;
    let aim = this.challenge ? this.queue[this.qi] : null;
    if (!aim && !b.back) {
      let m = Infinity;
      const ex = c ? c.p : _b.set(b.x || o.x, 0, b.z || o.z);
      const slope = (ex.x - o.x) / Math.max(1, o.z - ex.z);
      for (const p of this.plates) {
        const q = this.offset(b, c, p), side = q ? Math.abs(q.dx) / p.d : Math.abs(slope - (p.x - o.x) / (o.z - p.z));
        if (side > lim) continue;
        const e = q ? Math.hypot(q.dx, q.dy) / p.d : side + 0.01;
        if (e < m) { m = e; aim = p; }
      }
    }
    if (!aim) { this.spot = ''; return; }
    this.addDist(aim.d, false, 0);
    const reach = c ? RANGE.fireZ - c.p.z : Infinity, off = this.offset(b, c, aim);
    if (off && Math.abs(off.dy) > aim.d * 0.06) {
      this.spot = `Observador: o tiro passou muito ${off.dy > 0 ? 'acima' : 'abaixo'} do alvo de ${aim.d.toLocaleString('pt-BR')} m.`;
      this.pop('ERROU', '#ffb057');
    } else if (off) this.spotter(aim, off.dx, off.dy, null);
    else if (reach > 0 && reach < aim.d) {
      const what = c.ground ? 'tocou o chão' : 'parou num obstáculo';
      this.spot = `Observador: ${what} a ${Math.round(reach).toLocaleString('pt-BR')} m, antes do alvo de ${aim.d.toLocaleString('pt-BR')} m.`;
      this.pop(`ERROU · curto, ${what} a ${Math.round(reach).toLocaleString('pt-BR')} m`, '#ffb057');
    } else this.spot = '';
  }

  // chamada do observador: desvio em metros e em miliradianos (a unidade dos retículos)
  spotter(p, dx, dy, score) {
    const mil = (v) => br((Math.abs(v) / p.d) * 1000);
    const parts = [], min = p.d * 0.00005;
    if (Math.abs(dy) > min) parts.push(`${meters(dy)} ${dy > 0 ? 'alto' : 'baixo'} (${mil(dy)} mil)`);
    if (Math.abs(dx) > min) parts.push(`${meters(dx)} à ${dx > 0 ? 'direita' : 'esquerda'} (${mil(dx)} mil)`);
    const where = parts.length ? parts.join(', ') : 'no centro';
    this.spot = score != null ? `Observador: impacto a ${p.d.toLocaleString('pt-BR')} m, ${score} pontos, ${where}.` : `Observador: errou a ${p.d.toLocaleString('pt-BR')} m, ${where}.`;
    if (score == null) this.pop(`ERROU · ${parts.map((x) => x.split(' (')[0]).join(', ')}`, '#ffb057');
  }

  // nuvem de poeira grande o bastante para ser vista pela luneta a 2 km
  puff(pt, k = 1) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xc9b48e, transparent: true, opacity: 0.85, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), mat);
    mesh.position.copy(pt);
    this.game.scene.add(mesh);
    this.puffs.push({ mesh, life: 1.6, max: 1.6, size: 2.2 * k, rise: 1.2 });
  }

  flash(pt, R) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 1, depthWrite: false, fog: false });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), mat);
    mesh.position.copy(pt);
    this.game.scene.add(mesh);
    this.puffs.push({ mesh, life: 0.25, max: 0.25, size: R * 0.5, rise: 0 });
  }

  addDist(d, hit, score) {
    const b = this.stats.byDist[d] || (this.stats.byDist[d] = { s: 0, h: 0, best: 0, pts: 0 });
    b.s++;
    if (hit) { b.h++; b.pts += score; b.best = Math.max(b.best, score); }
  }

  challengeShot(plate, score = 0) {
    const t = this.queue[this.qi];
    if (!t) return;
    const ok = plate === t;
    t.result = ok ? score : 0;
    this.qi++;
    if (this.qi >= this.queue.length) { this.highlight(null); this.finish(); return; }
    this.highlight(this.queue[this.qi]);
  }

  // ---------- cortes no dojô ----------
  // Chamado pelo jogo quando o golpe da espada do jogador se completa.
  slice(c, pm, eye, fwd) {
    if (!c.isPlayer || this.ended) return false;
    const reach = pm.def.reach + 0.35;
    let best = null, bd = Infinity;
    for (const s of this.stalks) {
      if (s.h < 0.5) continue;
      const dx = s.x - eye.x, dz = s.z - eye.z;
      const dist = Math.hypot(dx, dz);
      if (dist > reach) continue;
      const fl = Math.hypot(fwd.x, fwd.z) || 1;
      const ang = Math.acos(Math.max(-1, Math.min(1, (dx * fwd.x + dz * fwd.z) / (dist * fl))));
      if (ang > pm.def.arc + 0.25 && dist > 0.7) continue;
      if (dist + ang < bd) { bd = dist + ang; best = s; }
    }
    if (!best) return false;
    const s = best;
    const dist = Math.hypot(s.x - eye.x, s.z - eye.z);
    const fl = Math.hypot(fwd.x, fwd.z) || 1;
    const aimY = eye.y + (fwd.y / fl) * dist;
    const cutY = Math.max(0.45, Math.min(s.h - 0.12, aimY));
    const heavy = pm.heavy;
    const dir = this.game.viewmodel.meleeDir || 1;
    const angle = heavy ? 0 : 0.62 * dir;
    const oldH = s.h;
    s.h = cutY;
    s.cutYaw = Math.atan2(s.x - eye.x, s.z - eye.z);
    s.cutCount++;
    this.drawStalk(s, angle);
    this.dropPiece(s, cutY, oldH, angle, s.cutYaw);
    const g = this.game;
    _p.set(s.x, cutY, s.z);
    g.effects.slash(_p, fwd);
    g.audio.slashHit(_p);
    g.audio.beep(heavy ? 520 : 760, 0.06, 0.12);
    // estatística e desafio
    const k = this.cuts;
    k.total++;
    if (heavy) k.horiz++; else k.diag++;
    k.combo = g.time - k.lastT < 2.5 ? k.combo + 1 : 1;
    k.lastT = g.time;
    k.bestCombo = Math.max(k.bestCombo, k.combo);
    if (this.challenge) {
      if (s === this.target) {
        const right = (this.want === 'horiz') === heavy;
        const mult = Math.min(5, k.combo);
        const pts = (right ? 100 : 40) * mult;
        k.score += pts;
        if (right) k.good++; else k.wrong++;
        this.pop(right ? `CORTE PERFEITO +${pts}` : `TIPO ERRADO +${pts}`, right ? '#ffd166' : '#ffb057');
        this.pickStalk();
      } else {
        k.score += 10;
        k.combo = 0;
        this.pop('+10 · bambu não marcado', '#cfd6de');
      }
    } else this.pop(heavy ? 'HORIZONTAL' : 'DIAGONAL', '#6dff9e');
    if (s.h < 0.6) this.after(1.6, () => this.resetStalk(s));
    this.render();
    return true;
  }

  dropPiece(s, y0, y1, angle, yaw) {
    const g = this.game;
    const len = y1 - y0;
    const geo = new THREE.CylinderGeometry(s.r, s.r, len, 12);
    const mesh = new THREE.Mesh(geo, this.bambooMat);
    mesh.castShadow = true;
    mesh.position.set(s.x, y0 + len / 2, s.z);
    g.scene.add(mesh);
    // escorrega pela face do corte e tomba
    const side = Math.sign(angle) || (Math.random() < 0.5 ? -1 : 1);
    const vx = Math.cos(yaw) * side * (angle ? 1.4 : 0.5) + Math.sin(yaw) * 0.6;
    const vz = -Math.sin(yaw) * side * (angle ? 1.4 : 0.5) + Math.cos(yaw) * 0.6;
    this.pieces.push({ mesh, len, vy: 0.5, vx, vz, spinX: rand(-3, 3), spinZ: side * rand(2, 5), life: 3.2 });
  }

  pickStalk() {
    const opts = this.stalks.filter((s) => s !== this.target && s.h > 0.9);
    this.target = pick(opts.length ? opts : this.stalks);
    this.want = Math.random() < 0.55 ? 'diag' : 'horiz';
    for (const s of this.stalks) s.mark.visible = s === this.target;
  }

  // ---------- quadro ----------
  update(dt) {
    const g = this.game;
    if (!g.active || !this.hud) return;
    for (let i = this.timers.length - 1; i >= 0; i--) if (g.time >= this.timers[i].t) { const t = this.timers.splice(i, 1)[0]; t.fn(); }
    this.fly(dt);
    // pela luneta a arma some: afastar o plano próximo dá precisão de profundidade aos quilômetros da pista
    if (this.extreme) {
      const near = g.scopeT > 0.7 ? (this.ultra ? 6 : 2) : this.saved.near;
      if (g.camera.near !== near) { g.camera.near = near; g.camera.updateProjectionMatrix(); }
    }
    // alvos balançam e voltam
    for (const p of this.plates) {
      p.vel += (-p.swing * 30 - p.vel * 3.5) * dt;
      p.swing += p.vel * dt;
      p.pivot.rotation.x = -p.swing * 0.5;
    }
    // poeira e clarões da pista extrema
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const f = this.puffs[i];
      f.life -= dt;
      const k = 1 - f.life / f.max;
      f.mesh.scale.setScalar(f.size * (0.35 + k * 0.9));
      f.mesh.position.y += f.rise * dt;
      f.mesh.material.opacity = Math.max(0, (f.life / f.max) * 0.85);
      if (f.life <= 0) { f.mesh.removeFromParent(); f.mesh.geometry.dispose(); f.mesh.material.dispose(); this.puffs.splice(i, 1); }
    }
    // pedaços de bambu caindo
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const pc = this.pieces[i];
      pc.life -= dt;
      const m = pc.mesh;
      if (m.position.y > pc.len * 0.15 + 0.05) {
        pc.vy -= G * dt;
        m.position.x += pc.vx * dt; m.position.z += pc.vz * dt; m.position.y += pc.vy * dt;
        m.rotation.x += pc.spinX * dt; m.rotation.z += pc.spinZ * dt;
      } else {
        m.position.y = 0.06;
        m.rotation.x = Math.PI / 2 * Math.sign(m.rotation.x || 1);
        pc.vx *= 0.9; pc.vz *= 0.9;
      }
      if (pc.life < 0.6) m.scale.setScalar(Math.max(0.01, pc.life / 0.6));
      if (pc.life <= 0) { m.removeFromParent(); m.geometry.dispose(); this.pieces.splice(i, 1); }
    }
    if (this.area === 'dojo' && this.challenge && !this.ended) {
      this.timeLeft -= dt;
      this.hud.timer.classList.remove('hidden');
      this.hud.timer.textContent = `TEMPO · ${Math.max(0, Math.ceil(this.timeLeft))} s`;
      if (this.target) this.target.mark.material.opacity = 0.55 + Math.sin(g.time * 8) * 0.35;
      if (this.timeLeft <= 0) this.finish();
    }
    if (this.zoneOf() !== this.zone) this.render();
  }

  // ---------- fim do desafio ----------
  finish() {
    if (this.ended) return;
    this.ended = true;
    const g = this.game;
    g.phase = 'matchEnd';
    g.phaseT = 2.6;
    g.announce('DESAFIO CONCLUÍDO', this.area === 'dojo' ? `${this.cuts.score} pontos` : `${this.challengeScore()} pontos`, 2.4, '#6dff9e', 'matchEnd', { win: true });
  }

  challengeScore() {
    // pontos do anel multiplicados pela distância (25 m vale 1×, 200 m vale 8×; na pista extrema, 500 m vale 2× e 2.000 m vale 8×; na ultra, 2.500 m vale 5× e 4.000 m vale 8×)
    return this.queue.reduce((a, p) => a + (p.result || 0) * (p.d / this.unit()), 0);
  }

  unit() { return this.ultra ? 500 : this.extreme ? 250 : 25; }

  results() {
    const g = this.game;
    const p = g.player;
    const lines = [];
    let score = 0, title, stars = 0, key;
    if (this.area === 'range') {
      const ladder = this.queue || [];
      for (const t of ladder) { const pts = (t.result || 0) * (t.d / this.unit()); lines.push([`Alvo a ${t.d.toLocaleString('pt-BR')} m (${t.x < 0 ? 'esquerda' : 'direita'})`, t.result ? `${t.result} no anel` : 'errou', pts]); score += pts; }
      title = this.extreme ? `Pista ${this.ultra ? 'ultra' : 'extrema'} · desafio de ${ladder.length} tiros` : 'Estande · desafio de 10 tiros';
      stars = this.ultra ? (score >= 340 ? 3 : score >= 170 ? 2 : score > 0 ? 1 : 0) : this.extreme ? (score >= 220 ? 3 : score >= 120 ? 2 : score > 0 ? 1 : 0) : (score >= 380 ? 3 : score >= 230 ? 2 : score > 0 ? 1 : 0);
      key = `range-${this.ultra ? 'ultra-' : this.extreme ? 'extreme-' : ''}real`;
    } else {
      const k = this.cuts;
      lines.push(['Cortes no bambu marcado, tipo certo', k.good, k.good * 100]);
      lines.push(['Cortes no bambu marcado, tipo errado', k.wrong, k.wrong * 40]);
      lines.push(['Melhor sequência', k.bestCombo, 0]);
      lines.push(['Total (com multiplicador de sequência)', k.total, k.score]);
      score = k.score;
      title = 'Dojô · desafio de 60 segundos';
      stars = score >= 2400 ? 3 : score >= 1300 ? 2 : score > 0 ? 1 : 0;
      key = `dojo-${this.cfg.weapon || 'katana'}`;
    }
    score = Math.round(score);
    const bestAll = trainingBest();
    const prev = bestAll[key] || 0;
    if (score > prev) { bestAll[key] = score; saveSettings(); }
    return {
      mode: 'range', rows: [p], title: 'DESAFIO CONCLUÍDO', subtitle: title, color: '#6dff9e', playerWon: true,
      acc: p.shots ? Math.round((p.hits / p.shots) * 100) : 0, hs: 0, time: g.time, teamScore: { A: 0, B: 0 },
      story: { training: true, success: true, lines, score, stars, best: Math.max(prev, score), isBest: score > prev, backLabel: 'Centro de treinamento', backAction: 'training' },
    };
  }
}

// risco do projétil em voo (compartilhado)
const streakGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, -0.5);
const streakMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });

// textura do bambu: verde com nós claros a cada ~35 cm
let bTex = null;
function bambooTex() {
  if (bTex) return bTex;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const ctx = c.getContext('2d');
  const grd = ctx.createLinearGradient(0, 0, 64, 0);
  grd.addColorStop(0, '#5f7d2c'); grd.addColorStop(0.5, '#8fae46'); grd.addColorStop(1, '#5a7628');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(40,60,20,${Math.random() * 0.15})`; ctx.fillRect(Math.random() * 64, 0, 1.5, 256); }
  for (const y of [40, 128, 216]) {
    ctx.fillStyle = '#c9c48a'; ctx.fillRect(0, y, 64, 5);
    ctx.fillStyle = 'rgba(40,50,20,0.5)'; ctx.fillRect(0, y + 5, 64, 2);
  }
  bTex = new THREE.CanvasTexture(c);
  bTex.wrapS = bTex.wrapT = THREE.RepeatWrapping;
  bTex.repeat.set(1, 2);
  bTex.colorSpace = THREE.SRGBColorSpace;
  return bTex;
}
