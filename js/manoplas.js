// Manoplas Fulgor: punhos de armadura modelados no Blender (assets/manoplas.*).
//
// O arquivo traz só a manopla direita, em duas versões (a = quem joga, b = bots); a esquerda é o
// espelho. Espaço da peça: punho na origem, -z para os nós dos dedos, +y para o dorso da mão.
// Cada manopla cobre a mão e o antebraço inteiro, por isso a pose é dada pelo punho e pelo cotovelo.
import * as THREE from 'three';
import { gunEnvironment } from './guns.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const step = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TIP = [0, 0.008, -0.15]; // de onde o feixe sai, à frente dos nós
export const FOREARM = 0.27;

let loading = null, ready = null;
export function loadFists() {
  if (!loading) {
    const tex = (src, srgb) => new THREE.TextureLoader().loadAsync(src).then((t) => {
      t.flipY = false; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    });
    loading = Promise.all([
      fetch('assets/manoplas.bin').then((r) => { if (!r.ok) throw new Error(`manoplas.bin: ${r.status}`); return r.arrayBuffer(); }),
      tex('assets/manoplas_cor.webp', true), tex('assets/manoplas_relevo.webp'), tex('assets/manoplas_orm.webp'),
    ]).then(parse).then((x) => (ready = x)).catch((e) => { loading = null; throw e; });
  }
  return loading;
}

function parse([buf, map, normalMap, orm]) {
  const hl = new DataView(buf).getUint32(0, true);
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const arr = (T, [o, n]) => new T(buf, 4 + hl + o, n);
  const geo = {};
  for (const [k, m] of Object.entries(meta)) {
    const g = geo[k] = new THREE.BufferGeometry();
    const q = arr(Uint16Array, m.p), pos = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) pos[i] = m.lo[i % 3] + q[i] * m.sc;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(arr(Int8Array, m.n), 3, true));
    if (m.t) g.setAttribute('uv', new THREE.BufferAttribute(arr(Uint16Array, m.t), 2, true));
    if (m.c) { // sombra dos vãos, um valor por vértice
      const c = arr(Uint8Array, m.c), rgb = new Uint8Array(c.length * 3);
      for (let i = 0; i < rgb.length; i++) rgb[i] = c[Math.floor(i / 3)];
      g.setAttribute('color', new THREE.BufferAttribute(rgb, 3, true));
    }
    g.setIndex(new THREE.BufferAttribute(arr(Uint16Array, m.f), 1));
    g.computeBoundingSphere();
  }
  const metal = new THREE.MeshStandardMaterial({
    color: 0x9a9da6, map, normalMap, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 0.85, vertexColors: true,
    side: THREE.DoubleSide, envMap: gunEnvironment(), envMapIntensity: 1.1,
  });
  return { geo, metal };
}

// Preenche `out` (ver buildGun): sides[0] esquerda, sides[1] direita, muzzles, glow(i, força).
export function buildFists(out, group, accent, light) {
  const hue = new THREE.Color(accent);
  const mats = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: hue }));
  out.sides = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.matrixAutoUpdate = false;
    placeFist(g.matrix, V(s * 0.1, 0, 0), V(s * 0.12, 0, 1), V(0, 1, 0), s);
    group.add(g);
    return g;
  });
  out.muzzles = out.sides.map((g) => { const m = new THREE.Object3D(); m.position.set(...TIP); g.add(m); return m; });
  out.muzzle = out.muzzles[1];
  out.sightY = 0;
  out.flashScale = 0.16;
  out.glow = (i, k) => mats[i].color.copy(hue).lerp(WHITE, Math.min(0.75, Math.max(0, k - 0.8) * 0.5)).multiplyScalar(k);
  out.glow(0, 0.7); out.glow(1, 0.7);
  const fill = ({ geo, metal }) => {
    const k = light ? 'b' : 'a';
    out.sides.forEach((g, i) => {
      for (const m of [new THREE.Mesh(geo[k], metal), new THREE.Mesh(geo[`${k}g`], mats[i])]) { m.castShadow = !!light && m.material === metal; m.frustumCulled = !!light; g.add(m); }
    });
  };
  if (ready) fill(ready);
  else {
    const wait = (n) => loadFists().then(fill).catch((e) => {
      if (n >= 5) { console.warn('Manoplas: modelo não carregou', e); return undefined; }
      return new Promise((r) => { setTimeout(r, 1500 * (n + 1)); }).then(() => wait(n + 1));
    });
    out.ready = wait(0);
  }
}
const WHITE = new THREE.Color(1, 1, 1);

const _x = V(), _y = V(), _z = V(), _s = new THREE.Matrix4();
// matriz da manopla: punho, direção do cotovelo, lado para onde o dorso olha, lado (-1 esq., 1 dir.)
export function placeFist(m, wrist, back, up, side, scale = 1) {
  _z.copy(back).normalize();
  _x.crossVectors(up, _z).normalize();
  _y.crossVectors(_z, _x);
  return m.makeBasis(_x, _y, _z).setPosition(wrist).multiply(_s.makeScale(side * scale, scale, scale));
}

// Recarga: os punhos se juntam, batem um no outro (0,35, junto com o som), seguram a carga e abrem.
export function chargePose(p) {
  const join = step(p, 0, 0.24) * (1 - step(p, 0.86, 1));
  const wind = step(p, 0.18, 0.29) * (1 - step(p, 0.31, 0.35)); // afasta antes de bater
  const hit = p > 0.35 ? Math.exp(-(p - 0.35) * 26) : 0;
  const charge = p > 0.35 ? step(p, 0.35, 0.92) : 0;
  return { join, gap: 0.075 * wind + 0.012 * hit * Math.abs(Math.cos((p - 0.35) * 60)), hit, charge, shake: charge * join };
}

// ---------------------------------------------------------------- visão de quem joga
// Poses no espaço da câmera, para a mão direita: punho, direção do cotovelo e dorso.
const REST = { w: V(0.172, -0.100, -0.50), b: V(0.32, -0.46, 0.84), u: V(-0.22, 1, 0.15) };
const AIM = { w: V(0.125, -0.085, -0.50), b: V(0.34, -0.40, 0.86), u: V(-0.30, 1, 0.1) };
const JAB = { w: V(0.085, -0.070, -0.62), b: V(0.26, -0.30, 0.92), u: V(-0.35, 1, 0.1) };
const RUN = { w: V(0.19, -0.17, -0.38), b: V(0.25, -0.75, 0.55), u: V(-0.55, 0.6, 0.5) };
const CLASH = { w: V(0.121, -0.070, -0.46), b: V(1, -0.42, 0.12), u: V(0.10, 0.75, 0.65) };
const _w = V(), _b = V(), _u = V(), _c = V(), _e = V(), _sh = V();
const mix = (P, k, x = 1) => { _w.lerp(_c.set(P.w.x * x, P.w.y, P.w.z), k); _b.lerp(P.b, k); _u.lerp(P.u, k); };

export class FistArms {
  // sleeves: duas mangas (Sleeve) na ordem esquerda, direita
  constructor(gun, sleeves, cloth) {
    this.gun = gun;
    this.sleeve = sleeves;
    this.cloth = cloth;
    this.sleeves = new THREE.Group();
    this.sleeves.add(sleeves[0].mesh, sleeves[1].mesh);
    this.jab = [9, 9]; // segundos desde o último golpe de cada mão
    this.t = 0;
    this.power = 0.7;
  }

  punch(i) { this.jab[i] = 0; }

  // toCam: do suporte da arma para a câmera; tall: 0 tela deitada, 1 em pé
  update(dt, toCam, s, tall) {
    this.t += dt;
    const p = s.reload == null ? 0 : s.reload, R = chargePose(p);
    const run = (s.sprintBlend || 0) * (1 - R.join), ads = s.ads * (1 - R.join);
    const rest = s.empty && !p ? 0.12 : 0.7;
    this.power += (rest - this.power) * Math.min(1, dt * 6);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      this.jab[i] += dt;
      const j = this.jab[i], hit = (j < 0.03 ? j / 0.03 : Math.exp(-(j - 0.03) * 13)) * (1 - R.join);
      _w.copy(REST.w); _b.copy(REST.b); _u.copy(REST.u);
      if (!i) _w.z += 0.035; // a esquerda guarda um pouco atrás
      _w.x *= 1 - 0.42 * tall; _w.z -= 0.09 * tall; _w.y -= 0.015 * tall;
      mix(AIM, ads, 1 - 0.3 * tall);
      mix(RUN, run, 1 - 0.35 * tall);
      if (run) { const a = Math.sin(this.t * 9 + i * Math.PI) * run; _w.z += 0.05 * a; _w.y += 0.02 * a; }
      mix(JAB, hit, 1 - 0.25 * tall);
      mix(CLASH, R.join);
      _w.x += R.gap;
      _w.y += Math.sin(this.t * 1.7 + i * 2.1) * 0.002 + R.hit * 0.008;
      if (R.shake) { _w.x += Math.sin(this.t * 71 + i) * 0.0009 * R.shake; _w.y += Math.sin(this.t * 83 + i * 2) * 0.0009 * R.shake; }
      _w.x *= side; _b.x *= side; _u.x *= side;
      placeFist(this.gun.sides[i].matrix, _w, _b, _u, side);
      this.gun.sides[i].matrixWorldNeedsUpdate = true;
      this.gun.glow(i, Math.max(this.power, 0.7 + 1.6 * hit, R.join * (0.25 + 2.2 * R.charge + 2.4 * R.hit)));
      // manga: do interior da manopla ao cotovelo e daí ao ombro, que não acompanha o balanço
      _b.normalize();
      _e.copy(_w).addScaledVector(_b, FOREARM + 0.07).applyMatrix4(toCam);
      _w.addScaledVector(_b, 0.215).applyMatrix4(toCam);
      _b.transformDirection(toCam);
      _sh.set(side * (0.24 - 0.05 * tall), -0.4, 0.14);
      this.sleeve[i].update(_w, _b, _sh, _u, _e);
    }
  }
}
