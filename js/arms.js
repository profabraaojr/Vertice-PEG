// Braços em primeira pessoa com luvas modeladas no Blender (assets/maos.bin) e, para os dois lados
// (jogador e bots), o gesto de recarga da mão esquerda.
//
// As luvas vêm no espaço da arma. A manga é um tubo de tecido que passa por punho, cotovelo e
// ombro: a mão segue a arma, o ombro fica no corpo e o cotovelo dobra para ligar os dois.
import * as THREE from 'three';
import { gunEnvironment } from './guns.js';
import { mulberry32 } from './utils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- recarga
// Tempos (fração da recarga): a mão larga o guarda-mão, pega o carregador, tira, busca outro,
// encaixa e volta. `off` é o quanto o carregador saiu; `gone`, a troca fora do quadro.
const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _p1 = V(0, 0, 0), _s1 = V(1, 1, 1), _e = new THREE.Euler();
const GUARD = V(0, 0.03, -0.285); // centro da mão no guarda-mão
const MAG = V(-0.004, -0.088, -0.142); // e no carregador
const LUG = V(0, 0.0, -0.125); // encaixe dianteiro: o carregador gira nele antes de sair
const HOLD = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.75, 0.0, 0.25, 'XYZ'));

export function reloadPose(p, out) {
  const grab = p < 0.5 ? smooth(p, 0.04, 0.2) : 1 - smooth(p, 0.7, 0.9);
  const rock = p < 0.5 ? smooth(p, 0.2, 0.29) : 1 - smooth(p, 0.6, 0.67);
  const off = p < 0.45 ? smooth(p, 0.27, 0.42) : 1 - smooth(p, 0.46, 0.62);
  // carregador: gira em torno do encaixe e desce
  _e.set(-0.42 * rock - 0.35 * off, 0, 0.25 * off);
  _r.makeRotationFromEuler(_e);
  out.mag.makeTranslation(LUG.x - 0.10 * off, LUG.y - 0.36 * off, LUG.z + 0.13 * off).multiply(_r).multiply(_m.makeTranslation(-LUG.x, -LUG.y, -LUG.z));
  // mão: do guarda-mão ao carregador, abrindo um arco por baixo e pela esquerda
  _q1.copy(_q0.identity()).slerp(HOLD, grab);
  const arc = Math.sin(grab * Math.PI);
  _p1.copy(GUARD).lerp(MAG, grab).add(_s1.set(-0.05 * arc, -0.05 * arc, 0.01 * arc));
  _s1.set(1, 1, 1);
  out.hand.compose(_p1, _q1, _s1).multiply(_m.makeTranslation(-GUARD.x, -GUARD.y, -GUARD.z));
  if (grab > 0.999) out.hand.premultiply(out.mag);
  // tranco ao encaixar e inclinação da arma enquanto a mão trabalha
  out.knock = Math.max(0, 1 - Math.abs(p - 0.665) / 0.045);
  out.tilt = smooth(p, 0.0, 0.16) * (1 - smooth(p, 0.74, 0.95));
  return out;
}
export const newReload = () => ({ hand: new THREE.Matrix4(), mag: new THREE.Matrix4(), knock: 0, tilt: 0 });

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
  const out = { wrist: { e: V(...meta.w.e), d: V(...meta.w.d) }, mesh: {} };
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

class Sleeve {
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

  // punho, direção de saída da luva, ombro e lado para onde o cotovelo abre
  update(wrist, cuff, shoulder, pole) {
    _d.copy(shoulder).sub(wrist);
    const L = Math.min(_d.length(), (UPPER + FORE) * 0.995);
    _d.normalize();
    const x = (FORE * FORE - UPPER * UPPER + L * L) / (2 * L);
    const h = Math.sqrt(Math.max(0, FORE * FORE - x * x));
    _n.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
    const elbow = _a.copy(wrist).addScaledVector(_d, x).addScaledVector(_n, h);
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
const CUFF = { e: V(-0.39, -0.45, 0.8), d: V(0.61, -0.68, 0.41) };
export class Arms {
  constructor(gloves, material) {
    this.gloves = gloves;
    this.cloth = material;
    this.hand = { e: gloves.mesh.e(), d: gloves.mesh.d() };
    this.sleeve = { e: new Sleeve(material, 11), d: new Sleeve(material, 23) };
    this.sleeves = new THREE.Group();
    this.sleeves.add(this.sleeve.e.mesh, this.sleeve.d.mesh);
    this.shoulder = { e: V(-0.2, -0.34, 0.12), d: V(0.24, -0.34, 0.16) };
    this.pole = { e: V(-0.55, -0.8, 0.1), d: V(0.8, -0.6, 0) };
  }

  // toCam: matriz arma -> câmera; hand: matriz da mão esquerda no espaço da arma
  update(toCam, hand) {
    this.hand.e.matrix.copy(hand);
    for (const k of ['e', 'd']) {
      _m.copy(toCam);
      if (k === 'e') _m.multiply(hand);
      const w = this._w || (this._w = V()), c = this._c || (this._c = V());
      w.copy(this.gloves.wrist[k]).applyMatrix4(_m);
      c.copy(CUFF[k]).transformDirection(_m);
      w.addScaledVector(c, 0.012);
      this.sleeve[k].update(w, c, this.shoulder[k], this.pole[k]);
    }
  }
}
