// Comandante: personagem jogável com malha própria (cabeça esculpida, farda, colete e luvas).
//
// A geometria (assets/comandante.bin) e a textura da cabeça (assets/comandante.jpg) só são baixadas
// quando o personagem aparece. Enquanto carregam, o corpo fica invisível por instantes.
// Capacetes, capuz e máscaras ficam em assets/equipamentos.bin, baixado só quando alguém usa um deles.
// Formato do .bin: 4 bytes com o tamanho do cabeçalho, cabeçalho JSON e os blocos de dados.
//
// O esqueleto é plano: os ossos são filhos diretos de `body`, e as pernas usam cinemática inversa,
// com os pés presos ao chão. A classe tem a mesma interface de CharacterModel (models.js).
import * as THREE from 'three';
import { buildGun } from './guns.js';
import { camoTexture, lookColors } from './profiles.js';
import { damp } from './utils.js';

const SRC = { bin: 'assets/comandante.bin', tex: 'assets/comandante.jpg', kit: 'assets/equipamentos.bin' };
const GEAR_MAT = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.05 });
const V = (a) => new THREE.Vector3(...a);

async function fetchBin(url) {
  if (url.startsWith('data:')) { // versão em arquivo único
    const s = atob(url.slice(url.indexOf(',') + 1));
    const u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u.buffer;
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.arrayBuffer();
}

function parse(buf) {
  const hl = new DataView(buf).getUint32(0, true);
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const base = 4 + hl;
  const arr = (T, [o, n]) => new T(buf, base + o, n);
  const geo = {};
  for (const [name, m] of Object.entries(meta.geo)) {
    const g = new THREE.BufferGeometry();
    const q = arr(Uint16Array, m.p);
    const pos = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) pos[i] = m.lo[i % 3] + q[i] * m.sc;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(arr(Int8Array, m.nn), 3, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(arr(Uint8Array, m.si), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(arr(Uint8Array, m.sw), 4, true));
    if (m.u) {
      const uq = arr(Uint16Array, m.u);
      const uv = new Float32Array(uq.length);
      for (let i = 0; i < uv.length; i++) uv[i] = uq[i] * m.us;
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    if (m.c) g.setAttribute('color', new THREE.BufferAttribute(arr(Uint8Array, m.c), 3, true));
    g.setIndex(new THREE.BufferAttribute(arr(Uint16Array, m.f), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.6);
    geo[name] = g;
  }
  if (meta.head) { meta.head.d = arr(Int16Array, meta.head.d); meta.head.k = arr(Uint8Array, meta.head.k); }
  return { meta, geo };
}

let loading = null;
export function loadHero() {
  if (!loading) {
    loading = Promise.all([fetchBin(SRC.bin).then(parse), new THREE.TextureLoader().loadAsync(SRC.tex)]).then(([d, tex]) => {
      tex.flipY = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return { ...d, headMat: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.68, side: THREE.DoubleSide }), gearMat: GEAR_MAT() };
    }).catch((e) => { loading = null; throw e; }); // sem rede: tenta de novo na próxima vez
  }
  return loading;
}

// ---------- equipamento de cabeça e rosto ----------
let kitLoading = null;
function loadKit() {
  if (!kitLoading) kitLoading = fetchBin(SRC.kit).then(parse).catch((e) => { kitLoading = null; throw e; });
  return kitLoading;
}

// O que cada peça exige da cabeça. cachos: esconde os fios soltos do topo; cabelo: achata o cabelo;
// orelha: encosta as orelhas; barba: achata a barba e esconde os fios.
const FIT = {
  tatico: { cachos: 1, cabelo: 1 }, classico: { cachos: 1, cabelo: 1 },
  antidist: { cachos: 1, cabelo: 1, orelha: 1, barba: 1 }, fleece: { cachos: 1, cabelo: 1, orelha: 1, barba: 1 },
  balaclava: { cachos: 1, cabelo: 1, orelha: 1, barba: 1 }, tela: { cachos: 1, cabelo: 1, orelha: 1, barba: 1 },
  gas: { barba: 1 },
};

const headCache = new Map();
function fittedHead(base, h, worn) {
  const fit = Object.assign({}, ...worn.map((w) => FIT[w]));
  const key = ['cachos', 'cabelo', 'orelha', 'barba'].map((k) => (fit[k] ? 1 : 0)).join('');
  if (headCache.has(key)) return headCache.get(key);
  const g = base.clone();
  const on = [0, fit.cabelo, fit.barba, fit.orelha];
  const pos = g.attributes.position.array;
  for (let i = 0; i < h.n; i++) if (on[h.k[i]]) for (let a = 0; a < 3; a++) pos[i * 3 + a] += h.d[i * 3 + a] * h.sc;
  const keep = [];
  const ix = base.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const v = ix[i];
    if (v >= h.cab ? !fit.barba : v >= h.n ? !fit.cachos : true) keep.push(v, ix[i + 1], ix[i + 2]);
  }
  g.setIndex(keep);
  g.boundingSphere = base.boundingSphere;
  headCache.set(key, g);
  return g;
}

const texCache = new Map();
function canvasTex(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}
const meshTex = () => {
  const t = canvasTex('tela', 64, 64, (x) => {
    x.fillStyle = '#3c3e42'; x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#0a0b0c';
    for (let j = 0; j < 8; j++) for (let i = -1; i < 8; i++) { x.beginPath(); x.ellipse(i * 8 + (j % 2 ? 8 : 4), j * 8 + 4, 2.7, 2.2, 0, 0, 7); x.fill(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const swatTex = () => canvasTex('swat', 512, 128, (x) => {
  x.fillStyle = '#e9ecef'; x.font = '900 104px Arial, Helvetica, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('S.W.A.T.', 256, 68, 490);
});

function kitMaterial(part, hex) {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const [name, kind] = part.split('_');
  const cloth = name === 'balaclava' || name === 'fleece' || name === 'tela';
  if (kind === 'g') return std({ color: 0x20282e, roughness: 0.08, metalness: 0.2, transparent: true, opacity: name === 'gas' ? 0.42 : 0.3, depthWrite: false, side: THREE.DoubleSide });
  if (kind === 's') return std({ map: swatTex(), roughness: 0.7, transparent: true, alphaTest: 0.35 });
  if (kind === 'm') return std({ map: meshTex(), vertexColors: true, roughness: 0.95 });
  const color = new THREE.Color(kind === 'p' || name === 'gas' ? 0x2b2d31 : hex);
  if (hex === 0x18191c && kind === 'c' && name !== 'gas') color.setHex(0x232529); // preto com relevo legível
  if (kind === 'c') color.multiplyScalar(1.3); // a oclusão gravada nos vértices vai até 1/1,3
  return std({ color, vertexColors: true, roughness: cloth ? 0.96 : 0.58, metalness: cloth ? 0 : 0.08 });
}

const BONES = ['pel', 'upp', 'aim', 'head', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'];
const _d = new THREE.Vector3(), _h = new THREE.Vector3(), _a = new THREE.Vector3(), _k = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion();

export class HeroModel {
  constructor(color, look) {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.color = color;
    this.look = look;
    this.ready = false;
    this.phase = Math.random() * 6;
    this.move = 0;
    this.deathT = 0;
    this.deathSide = Math.random() < 0.5 ? -1 : 1;
    // a arma existe desde já: a origem do tiro não depende do carregamento
    this.aim = new THREE.Group();
    this.aim.position.set(0, 1.42, -0.03);
    this.body.add(this.aim);
    this.gunHolder = new THREE.Group();
    this.aim.add(this.gunHolder);
    this.gun = null;
    this.setGrip('r', { r: [0.096, 1.448, -0.392], p: [0.055, 1.455, -0.49] });
    const worn = this.worn = [look.head, look.face === 'tela' ? 'balaclava' : null, look.face].filter((k) => FIT[k]);
    // sem o arquivo dos equipamentos, o personagem aparece de cabeça descoberta
    const kit = worn.length ? loadKit().catch((e) => { console.warn('Equipamentos: modelo não carregou', e); return null; }) : null;
    this.whenReady = Promise.all([loadHero(), kit]).then(([d, k]) => { this.build(d, k); return true; }).catch((e) => { console.warn('Comandante: modelo não carregou', e); return false; });
  }

  setGrip(k, gun) {
    this.grip = k;
    if (gun) this.gunPos = gun;
    const g = this.gunPos[k];
    this.gunHolder.position.set(g[0], g[1] - 1.42, g[2] + 0.03);
    if (this.arms) for (const [key, list] of Object.entries(this.arms)) for (const m of list) m.visible = key === k;
  }

  build({ meta, geo, headMat, gearMat }, kit) {
    const J = this.J = Object.fromEntries(Object.entries(meta.j).map(([k, v]) => [k, V(v)]));
    const b = this.b = {};
    for (const n of BONES) b[n] = n === 'aim' ? this.aim : new THREE.Object3D();
    b.pel.position.set(0, 0.95, 0.05);
    b.upp.position.copy(b.pel.position);
    b.head.position.copy(J.neck);
    for (const s of ['L', 'R']) { b[`th${s}`].position.copy(J[`hip${s}`]); b[`sh${s}`].position.copy(J[`knee${s}`]); b[`ft${s}`].position.copy(J[`ank${s}`]); }
    this.rest = Object.fromEntries(BONES.map((n) => [n, b[n].position.clone()]));
    this.restAim = new THREE.Vector3(0, 1.42, -0.03);
    this.rest.aim = this.restAim;
    for (const n of BONES) if (n !== 'aim') this.body.add(b[n]);
    // matriz inversa de repouso: os ossos nascem sem rotação
    const inv = BONES.map((n) => new THREE.Matrix4().makeTranslation(-this.rest[n].x, -this.rest[n].y, -this.rest[n].z));
    this.skeleton = new THREE.Skeleton(BONES.map((n) => b[n]), inv);
    const fabric = new THREE.MeshStandardMaterial({ map: camoTexture(this.look.camo), roughness: 0.95 });
    this.fabric = fabric;
    const vest = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.color).multiplyScalar(0.62), roughness: 0.85 });
    const mesh = (g, m) => {
      const src = typeof g === 'string' ? geo[g] : g;
      const s = new THREE.SkinnedMesh(src, m);
      s.boundingSphere = src.boundingSphere;
      s.castShadow = true;
      s.bind(this.skeleton, new THREE.Matrix4());
      this.body.add(s);
      return s;
    };
    mesh('calca', fabric); mesh('colete', vest); mesh('equip', gearMat); mesh(kit ? fittedHead(geo.cabeca, kit.meta.head, this.worn) : geo.cabeca, headMat);
    if (kit) this.wear(kit, mesh);
    this.arms = { r: [mesh('gandola_r', fabric), mesh('luvas_r', gearMat)], p: [mesh('gandola_p', fabric), mesh('luvas_p', gearMat)] };
    this.len = {};
    for (const s of ['L', 'R']) this.len[s] = [J[`hip${s}`].distanceTo(J[`knee${s}`]), J[`knee${s}`].distanceTo(J[`ank${s}`])];
    this.setGrip(this.grip, meta.gun);
    this.ready = true;
  }

  // veste capacete, capuz e máscaras; acompanham a cabeça e a gola segue o tronco
  wear(kit, mesh) {
    const hex = lookColors(this.look).gear;
    for (const part of Object.keys(kit.geo)) {
      const [name, kind] = part.split('_');
      if (!this.worn.includes(name) || (kind === 's' && !this.look.swat)) continue;
      const m = mesh(kit.geo[part], kitMaterial(part, hex));
      if (kind === 'g' || kind === 's') m.castShadow = false;
    }
  }

  setWeapon(def) {
    if (this.gunDef === def) return;
    this.gunDef = def;
    if (this.gun) this.gunHolder.remove(this.gun.group);
    this.gun = buildGun(def);
    const t = def.model.type;
    const blade = t === 'katana' || t === 'nodachi';
    this.gun.group.rotation.set(blade ? 0.9 : 0, 0, 0);
    if (t === 'gauntlet') this.gun.group.position.set(-0.055, 0, 0.1);
    this.gun.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.gunHolder.add(this.gun.group);
    this.setGrip(blade || t === 'gauntlet' || def.slot === 'secondary' ? 'p' : 'r');
  }

  swing() { this.swingT = 0; }

  muzzleWorld(out) {
    if (!this.gun) return this.root.getWorldPosition(out);
    return this.gun.muzzle.getWorldPosition(out);
  }

  // Posiciona uma perna: quadril em `hip`, tornozelo em `ank`, joelho dobrando para a frente.
  leg(s, hip, ank, toe) {
    const b = this.b, J = this.J, [l1, l2] = this.len[s];
    _d.copy(ank).sub(hip);
    const L = Math.min(_d.length(), (l1 + l2) * 0.998);
    _d.normalize();
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
    const h = Math.sqrt(Math.max(l1 * l1 - x * x, 0));
    _p.set(s === 'R' ? 0.35 : -0.12, 0, -1);
    _p.addScaledVector(_d, -_p.dot(_d)).normalize();
    _k.copy(hip).addScaledVector(_d, x).addScaledVector(_p, h);
    b[`th${s}`].position.copy(hip);
    b[`th${s}`].quaternion.setFromUnitVectors(_h.copy(J[`knee${s}`]).sub(J[`hip${s}`]).normalize(), _a.copy(_k).sub(hip).normalize());
    b[`sh${s}`].position.copy(_k);
    _p.copy(hip).addScaledVector(_d, L); // tornozelo alcançável
    b[`sh${s}`].quaternion.setFromUnitVectors(_h.copy(J[`ank${s}`]).sub(J[`knee${s}`]).normalize(), _a.copy(_p).sub(_k).normalize());
    b[`ft${s}`].position.copy(_p);
    b[`ft${s}`].rotation.set(toe, 0, 0);
  }

  update(dt, c) {
    const r = this.root;
    r.position.copy(c.pos);
    r.rotation.y = c.yaw;
    if (!c.alive) {
      this.deathT = Math.min(1, this.deathT + dt * 3);
      const e = 1 - Math.pow(1 - this.deathT, 3);
      this.body.rotation.x = e * (Math.PI / 2 - 0.05);
      this.body.rotation.z = e * 0.25 * this.deathSide;
      this.body.position.y = e * 0.16;
      return;
    }
    this.deathT = 0;
    this.body.rotation.set(0, 0, 0);
    this.body.position.y = 0;
    let swingYaw = 0, swingPitch = 0;
    if (this.swingT !== undefined && this.swingT < 1) {
      this.swingT = Math.min(1, this.swingT + dt / 0.35);
      const k = Math.sin(this.swingT * Math.PI);
      swingYaw = (0.9 - this.swingT * 1.8) * k;
      swingPitch = -0.6 * k;
    }
    const pitch = c.pitch;
    if (!this.ready) { this.aim.rotation.set(pitch, 0, 0); return; }

    const b = this.b, J = this.J, R = this.rest, ct = c.crouchT;
    const speed = Math.hypot(c.vel.x, c.vel.z);
    this.move = damp(this.move, Math.min(1, speed / 3.2), 9, dt);
    const mv = this.move;
    this.phase += dt * (2.6 + speed * 1.55) * Math.min(1, speed);
    // direção do passo no espaço do corpo (andar de lado e de costas)
    const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
    const dx = speed > 0.05 ? (c.vel.x * cs - c.vel.z * sn) / speed : 0;
    const dz = speed > 0.05 ? (c.vel.x * sn + c.vel.z * cs) / speed : 0;
    const drop = ct * 0.36 + mv * 0.035 + Math.abs(Math.sin(this.phase)) * 0.025 * mv;
    const lean = ct * 0.16 + mv * 0.05;

    b.pel.position.copy(R.pel); b.pel.position.y -= drop;
    b.pel.rotation.x = -lean * 0.4;
    b.upp.position.copy(b.pel.position);
    b.upp.rotation.x = -lean - pitch * -0.12;
    // cabeça e braços acompanham o tronco e a mira
    _p.copy(R.aim).sub(R.upp).applyQuaternion(b.upp.quaternion).add(b.upp.position);
    b.aim.position.copy(_p);
    b.aim.rotation.set(pitch + swingPitch, swingYaw, 0);
    _p.copy(R.head).sub(R.upp).applyQuaternion(b.upp.quaternion).add(b.upp.position);
    b.head.position.copy(_p);
    b.head.rotation.set(pitch * 0.75, 0, 0);

    const stride = Math.min(0.34, 0.12 + speed * 0.055) * mv;
    for (const s of ['L', 'R']) {
      const ph = this.phase + (s === 'L' ? 0 : Math.PI);
      const hip = this[`_hip${s}`] || (this[`_hip${s}`] = new THREE.Vector3());
      const ank = this[`_ank${s}`] || (this[`_ank${s}`] = new THREE.Vector3());
      hip.copy(J[`hip${s}`]).sub(R.pel).applyQuaternion(b.pel.quaternion).add(b.pel.position);
      const a0 = J[`ank${s}`];
      const back = s === 'R' ? 1 : -1; // parado, a perna direita fica atrás; andando, os pés voltam para baixo do quadril
      ank.set(a0.x + dx * Math.sin(ph) * stride, a0.y, a0.z * (1 - mv * 0.8) + 0.02 * mv + dz * Math.sin(ph) * stride + ct * back * 0.05);
      const lift = Math.max(0, -Math.cos(ph)) * mv;
      ank.y += lift * 0.13;
      this.leg(s, hip, ank, -lift * 0.35);
    }
  }
}
