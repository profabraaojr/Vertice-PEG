// Personagens com corpo humano, modelados no Blender: soldados, Comandante, agentes da SWAT,
// criminosos da Crakem e civis. Todos usam o mesmo esqueleto e trocam de peças.
//
// Arquivos (baixados só quando fazem falta):
//   corpo.bin        farda, colete, equipamento, braços armados e a sigla SWAT
//   civis.bin        moletom, jaqueta, camisa, jeans, tênis e braços rendidos, algemados e soltos
//   rostos.bin       quatro rostos e os cabelos; rosto_*.jpg são as texturas de pele
//   comandante.*     cabeça do Comandante
//   equipamentos.bin capacetes, capuz e máscaras
// Formato do .bin: 4 bytes com o tamanho do cabeçalho, cabeçalho JSON e os blocos de dados.
// Peças com "~" no nome são a versão leve, usada de longe.
//
// O esqueleto é plano: os ossos são filhos diretos de `body`, e as pernas usam cinemática inversa,
// com os pés presos ao chão. Sem rede, uma silhueta simples ocupa o lugar até o modelo chegar.
import { fallPose, standUp } from './mortes.js';
import * as THREE from 'three';
import { buildGun } from './guns.js';
import { camoTexture, lookColors, defaultLook } from './profiles.js';
import { damp, lerp } from './utils.js';
import { Gait, partArms } from './andar.js';
import { placeFist, chargePose } from './manoplas.js';
import { reloadPose, newReload, moveParts, bodyHands, GESTURES } from './arms.js';

const SRC = {
  corpo: 'assets/corpo.bin', civis: 'assets/civis.bin', rostos: 'assets/rostos.bin', kit: 'assets/equipamentos.bin',
  comandante: 'assets/comandante.bin', pele_comandante: 'assets/comandante.jpg',
  pele_m1: 'assets/rosto_m1.jpg', pele_m2: 'assets/rosto_m2.jpg', pele_f1: 'assets/rosto_f1.jpg', pele_f2: 'assets/rosto_f2.jpg',
};
const std = (o) => new THREE.MeshStandardMaterial(o);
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

function reindex(src, index) {
  const g = new THREE.BufferGeometry();
  for (const k of Object.keys(src.attributes)) g.setAttribute(k, src.attributes[k]);
  g.setIndex(index);
  g.boundingSphere = src.boundingSphere;
  return g;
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
    if (m.f2) geo[`${name}~`] = reindex(g, new THREE.BufferAttribute(arr(Uint16Array, m.f2), 1)); // versão leve: mesmos vértices, menos triângulos
  }
  for (const h of [meta.head, ...Object.values(meta.heads || {})]) if (h) { h.d = arr(Int16Array, h.d); h.k = arr(Uint8Array, h.k); }
  return { meta, geo };
}

const loads = new Map();
function once(key, start) {
  if (!loads.has(key)) loads.set(key, start().catch((e) => { loads.delete(key); throw e; })); // sem rede: tenta de novo depois
  return loads.get(key);
}
const bin = (k) => once(k, () => fetchBin(SRC[k]).then(parse).then((f) => { if (k === 'civis' || k === 'corpo') partArms(f.geo, BONES); return f; }));
const skinTex = (k) => once(`pele_${k}`, () => new THREE.TextureLoader().loadAsync(SRC[`pele_${k}`]).then((t) => {
  t.flipY = false;
  t.colorSpace = k === 'comandante' ? THREE.SRGBColorSpace : THREE.NoColorSpace; // nos rostos, os canais são máscaras
  t.anisotropy = 4;
  return t;
}));
export function preloadCharacters() {
  for (const p of [bin('corpo'), bin('rostos'), bin('kit'), ...['m1', 'm2', 'f1', 'f2'].map(skinTex)]) p.catch(() => {});
}

// ---------- materiais compartilhados ----------
const mats = new Map();
function shared(key, make) {
  if (!mats.has(key)) mats.set(key, make());
  return mats.get(key);
}
const cloth = (hex, k = 1) => shared(`pano${hex}|${k}`, () => std({ color: new THREE.Color(hex).multiplyScalar(k), vertexColors: true, roughness: 0.92 }));
const camo = (id) => shared(`camo${id}`, () => std({ map: camoTexture(id), vertexColors: true, roughness: 0.95 }));
const gearMat = (hex = 0xffffff) => shared(`equip${hex}`, () => std({ color: hex, vertexColors: true, roughness: 0.8, metalness: 0.05 }));

// Pele: a textura guarda luminância (R), vermelhidão (G) e fios (B); as cores vêm do perfil.
function skinMat(tex, face, c) {
  return shared(`pele${face}|${c.skin}|${c.hair}|${c.eyes}`, () => {
    const m = std({ map: tex, roughness: 0.62, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.uniforms.uSkin = { value: new THREE.Color(c.skin) };
      s.uniforms.uHair = { value: new THREE.Color(c.hair) };
      s.uniforms.uEye = { value: new THREE.Color(c.eyes) };
      s.fragmentShader = `uniform vec3 uSkin; uniform vec3 uHair; uniform vec3 uEye;\n${s.fragmentShader}`.replace('#include <map_fragment>', `
        vec3 tk = texture2D(map, vMapUv).rgb;
        if (vMapUv.y > 0.875 && vMapUv.x < 0.126) {
          vec3 e = pow(tk.r, 2.2) * vec3(0.92, 0.87, 0.84) * (1.0 - tk.g * vec3(0.0, 0.4, 0.4));
          diffuseColor.rgb = mix(e, uEye * 1.25 * pow(tk.r, 1.5), tk.b);
        } else {
          vec3 p = uSkin * pow(tk.r / 0.8, 2.2) * (1.0 - tk.g * vec3(-0.1, 0.42, 0.4));
          diffuseColor.rgb = mix(p, uHair * (0.35 + 0.9 * tk.r), tk.b);
        }`);
    };
    m.customProgramCacheKey = () => 'pele';
    return m;
  });
}
const strandTex = () => canvasTex('fios', 256, 256, (x) => {
  x.fillStyle = '#7a7a7a'; x.fillRect(0, 0, 256, 256);
  let r = 7;
  const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  for (let i = 0; i < 1500; i++) {
    const v = Math.round(70 + rnd() * 185), px = Math.floor(rnd() * 256), y = rnd() * 256, l = 60 + rnd() * 190;
    x.fillStyle = `rgba(${v},${v},${v},0.6)`;
    x.fillRect(px, y, 1, l); x.fillRect(px, y - 256, 1, l);
  }
});
const hairMat = (hex) => shared(`cabelo${hex}`, () => {
  const t = strandTex();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return std({ color: new THREE.Color(hex).multiplyScalar(1.9), map: t, vertexColors: true, roughness: 0.55, side: THREE.DoubleSide });
});

// ---------- equipamento de cabeça e rosto ----------
// O que cada peça exige da cabeça. cachos: esconde os fios soltos do topo; cabelo: achata o cabelo;
// orelha: encosta as orelhas; barba: achata a barba e esconde os fios.
const FIT = {
  tatico: { cachos: 1, cabelo: 1 }, classico: { cachos: 1, cabelo: 1 },
  antidist: { cachos: 1, cabelo: 1, orelha: 1, barba: 1 }, fleece: { cachos: 1, cabelo: 1, orelha: 1, barba: 1 },
  balaclava: { cachos: 1, cabelo: 1, orelha: 1, barba: 1 }, tela: { cachos: 1, cabelo: 1, orelha: 1, barba: 1 },
  gas: { barba: 1 },
};

const headCache = new Map();
// devolve a cabeça completa e a leve, já com orelhas, cabelo e barba acomodados
function fittedHead(id, base, light, h, worn) {
  const fit = Object.assign({}, ...worn.map((w) => FIT[w]));
  const key = id + ['cachos', 'cabelo', 'orelha', 'barba'].map((k) => (fit[k] ? 1 : 0)).join('');
  if (headCache.has(key)) return headCache.get(key);
  const g = base.clone();
  const on = [0, fit.cabelo, fit.barba, fit.orelha];
  const pos = g.attributes.position.array;
  for (let i = 0; i < h.n; i++) if (on[h.k[i]]) for (let a = 0; a < 3; a++) pos[i * 3 + a] += h.d[i * 3 + a] * h.sc;
  const shown = (ix) => {
    const keep = [];
    for (let i = 0; i < ix.length; i += 3) {
      const v = ix[i];
      if (v >= h.cab ? !fit.barba : v >= h.n ? !fit.cachos : true) keep.push(v, ix[i + 1], ix[i + 2]);
    }
    return new THREE.BufferAttribute(new Uint16Array(keep), 1);
  };
  g.setIndex(shown(base.index.array));
  g.boundingSphere = base.boundingSphere;
  const pair = [g, light ? reindex(g, shown(light.index.array)) : null];
  headCache.set(key, pair);
  return pair;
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
const swatTex = (text = 'S.W.A.T.') => canvasTex(text, 512, 128, (x) => {
  x.fillStyle = '#e9ecef'; x.font = '900 118px Arial, Helvetica, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 256, 68, 490);
});
const labelMat = (text) => shared(`sigla${text}`, () => std({ map: swatTex(text), roughness: 0.7, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));

const kitMaterial = (part, hex) => shared(`kit${part}|${hex}`, () => makeKitMaterial(part, hex));
function makeKitMaterial(part, hex) {
  const [name, kind] = part.split('_');
  const fabric = name === 'balaclava' || name === 'fleece' || name === 'tela';
  if (kind === 'g') return std({ color: 0x20282e, roughness: 0.08, metalness: 0.2, transparent: true, opacity: name === 'gas' ? 0.42 : 0.3, depthWrite: false, side: THREE.DoubleSide });
  if (kind === 's') return labelMat('S.W.A.T.');
  if (kind === 'm') return std({ map: meshTex(), vertexColors: true, roughness: 0.95 });
  const color = new THREE.Color(kind === 'p' || name === 'gas' ? 0x2b2d31 : hex);
  if (hex === 0x18191c && kind === 'c' && name !== 'gas') color.setHex(0x232529); // preto com relevo legível
  if (kind === 'c') color.multiplyScalar(1.3); // a oclusão gravada nos vértices vai até 1/1,3
  return std({ color, vertexColors: true, roughness: fabric ? 0.96 : 0.58, metalness: fabric ? 0 : 0.08 });
}

const BONES = ['pel', 'upp', 'aim', 'head', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR'];
const _d = new THREE.Vector3(), _h = new THREE.Vector3(), _a = new THREE.Vector3(), _k = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion();

const GUN = { r: [0.096, 1.448, -0.392], p: [0.055, 1.455, -0.49] };
const _n = new THREE.Vector3();
const SQUARE = { upp: 0.663, pel: 0.314 }; // desfaz a postura de tiro: peito e quadril de frente
const CRIM = [0x3a3c41, 0x3d3a34, 0x2f3947]; // moletons da Crakem

// Pegada natural, por tipo de arma. Deslocamentos em relação à pose modelada: `up` = pronta para
// atirar (fuzis no ombro com o rosto na coronha); `low` = arma cruzada diante do peito ao patrulhar.
const LOW = { pos: [0.075, -0.2, 0.13], rot: [-0.62, 0.72, 0.22], head: [0, 0, 0.01], tilt: [0, 0, 0.1] };
// dy: altura da linha de mira; dz: coronha mais longa pede a arma mais à frente
const rifle = (dy = 0, dz = 0) => ({
  up: { pos: [-0.012, 0.028 + dy, 0.035 + dz], rot: [0, 0, 0.06], head: [0.018, -0.03, -0.03], tilt: [-0.1, 0.02, -0.16] },
  low: { ...LOW, pos: [0.075, -0.2, 0.13 + dz * 0.5] },
});
const NONE = [0, 0, 0];
const ELBOW = { L: new THREE.Vector3(-0.35, -1, 0.1), R: new THREE.Vector3(0.45, -1, 0.1) }; // na guarda, cotovelos baixos
const GUARD = { // manoplas: guarda de boxe, punhos baixos ao patrulhar e a batida da recarga (mão direita)
  up: [[0.115, 1.40, -0.41], [0.13, 1.42, -0.47]], low: [[0.20, 1.17, -0.30], [0.20, 1.19, -0.33]],
  jab: [0.055, 1.435, -0.60], clash: [0.150, 1.31, -0.33],
};
const side = { up: { pos: [-0.01, 0.012, 0], rot: NONE, head: [0, -0.012, -0.01], tilt: [-0.05, 0, -0.03] }, low: { pos: [-0.01, -0.2, 0.13], rot: [-0.72, 0.12, 0], head: NONE, tilt: NONE } };
const hipUp = { pos: [0.05, -0.33, 0.17], rot: [0.02, 0.04, 0], head: NONE, tilt: [0.02, 0, 0] };
const HOLD = {
  bullpup: rifle(0.01), ar: rifle(), ar2: rifle(-0.012, -0.01), smg: rifle(0.008, -0.07), shotgun: rifle(0.018),
  sniper: rifle(-0.014), svd: rifle(-0.01), spectre: rifle(-0.018), lr50: rifle(-0.034, -0.03), m82: rifle(-0.034, -0.06),
  cometa: rifle(-0.045, -0.1), pipoca: rifle(-0.05, -0.12), jujuba: rifle(-0.03), pirueta: rifle(-0.045, -0.08),
  // no quadril, com os canos abaixo das mãos; ao patrulhar, a boca só baixa um pouco
  minigun: { up: hipUp, low: { ...hipUp, pos: [0.05, -0.36, 0.17], rot: [-0.18, 0.1, 0] } },
  // tubo apoiado sobre o ombro direito
  launcher: { up: { pos: [0.066, 0.036, 0.09], rot: NONE, head: [-0.012, -0.01, 0], tilt: [-0.03, 0, -0.1] }, low: { pos: [0.07, 0.0, 0.11], rot: [0.32, 0.12, 0], head: [-0.012, 0, 0], tilt: [0, 0, 0.04] } },
  pistol: side, revolver: side,
};
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _e = new THREE.Euler();
const _inv = new THREE.Matrix4(), _sh = new THREE.Vector3(), _el = new THREE.Vector3(), _wr = new THREE.Vector3(), _v = new THREE.Vector3();
const _q2 = new THREE.Quaternion(), _X = new THREE.Vector3(1, 0, 0), _one = new THREE.Vector3(1, 1, 1);
const TOE = { L: 0.14, R: 0.5 }; // alinha os pés, modelados na base de tiro, com o rumo do corpo
const CASE = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0))); // maleta em pé: alça para cima, de lado para o corpo
const POLE = { L: new THREE.Vector3(-0.45, -0.9, 0.05), R: new THREE.Vector3(0.85, -0.55, 0.1) }; // para onde os cotovelos abrem

// Silhueta de reserva, só enquanto o modelo não chega.
let standIn = null;
function placeholder() {
  if (!standIn) standIn = new THREE.CapsuleGeometry(0.24, 1.3, 4, 10).translate(0, 0.89, 0);
  return new THREE.Mesh(standIn, cloth(0x2a2d31));
}

export class HeroModel {
  // style (modo história): { kind: 'swat' | 'crim' | 'civil', leader, marksman, shirt, pants }
  constructor(color, look, style = null) {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.color = color;
    this.style = style;
    this.kind = style ? style.kind : 'soldado';
    look = look ? { ...look } : { ...defaultLook('Jogador'), head: 'tatico', face: 'balaclava' };
    if (this.kind !== 'soldado') {
      const v = Math.random();
      Object.assign(look, { hero: 'none', swat: false, head: 'none', face: 'none' });
      if (this.kind === 'swat') Object.assign(look, { ...defaultLook(`swat${v}`), head: 'tatico', face: 'balaclava', gear: 'g1', swat: true });
      if (this.kind === 'crim') Object.assign(look, { ...defaultLook(`crim${v}`), face: style.leader ? 'none' : 'balaclava', gear: 'g1' }, style.leader ? { rosto: 'm2', hair: 'raspado', hairColor: 'h1' } : null);
    }
    this.look = look;
    this.hero = this.kind === 'soldado' && look.hero === 'comandante';
    this.ready = false;
    this.gait = new Gait();
    this.phase = 0;
    this.move = 0;
    this.deathT = 0;
    this.poseT = 0;
    this.deathSide = Math.random() < 0.5 ? -1 : 1;
    this.lod = []; // pares [peça completa, peça leve]
    this.far = false;
    // a arma existe desde já: a origem do tiro não depende do carregamento
    this.aim = new THREE.Group();
    this.aim.position.set(0, 1.42, -0.03);
    this.body.add(this.aim);
    this.gunHolder = new THREE.Group();
    this.aim.add(this.gunHolder);
    this.gun = null;
    this.gunPos = GUN;
    this.setGrip(this.kind === 'civil' ? 'b' : 'r');
    const worn = this.worn = [look.head, look.face === 'tela' ? 'balaclava' : null, look.face].filter((k) => FIT[k]);
    this.whenReady = this.load(worn.length > 0);
  }

  async load(gear) {
    const street = this.kind === 'crim' || this.kind === 'civil';
    const face = this.hero ? 'comandante' : this.look.rosto || 'm1';
    // conexão lenta: a silhueta aparece até o corpo chegar, para ninguém ficar invisível
    const wait = setTimeout(() => this.showTemp(), 250);
    for (let n = 0; ; n++) {
      try {
        const [corpo, civis, head, tex, kit] = await Promise.all([
          bin('corpo'), street ? bin('civis') : null, bin(this.hero ? 'comandante' : 'rostos'), skinTex(face),
          // sem o arquivo dos equipamentos, o personagem aparece de cabeça descoberta
          gear ? bin('kit').catch((e) => { console.warn('Equipamentos: modelo não carregou', e); return null; }) : null,
        ]);
        this.build(corpo, civis, head, tex, kit, face);
        clearTimeout(wait);
        if (this.temp) { this.body.remove(this.temp); this.temp = null; }
        return true;
      } catch (e) {
        console.warn('Personagem: modelo não carregou', e);
        this.showTemp();
        if (n >= 5) return false;
        await new Promise((r) => { setTimeout(r, 1500 * (n + 1)); });
      }
    }
  }

  showTemp() {
    if (this.temp || this.ready) return;
    this.temp = placeholder();
    this.body.add(this.temp);
  }

  // braços: r (fuzil), p (pistola ou lâmina), u (mãos ao alto), c (algemado), b (soltos)
  setGrip(k) {
    this.grip = k;
    const g = this.gunPos[k];
    if (g) this.gunHolder.position.set(g[0], g[1] - 1.42, g[2] + 0.03);
    this.gunHolder.visible = !!g;
    if (this.fists) this.gun.group.visible = k === this.armed;
    if (this.b) for (const s of ['L', 'R']) for (const n of ['fa', 'ha']) this.b[n + s].scale.setScalar(this.fists && k === this.armed ? (n === 'fa' ? 0.66 : 0.25) : 1);
    this.showParts();
  }

  showParts() {
    const fists = this.fists && this.grip === this.armed; // as manoplas tomam o lugar das luvas
    for (const [hi, lo, arm, glove] of this.lod) {
      const on = (!arm || arm === this.grip) && !(glove && fists);
      hi.visible = on && !(lo && this.far);
      if (lo) lo.visible = on && this.far;
    }
  }

  build(corpo, civis, head, tex, kit, face) {
    const J = this.J = Object.fromEntries(Object.entries(corpo.meta.j).map(([k, v]) => [k, V(v)]));
    const b = this.b = {};
    for (const n of BONES) b[n] = n === 'aim' ? this.aim : new THREE.Object3D();
    b.pel.position.set(0, 0.95, 0.05);
    b.upp.position.copy(b.pel.position);
    b.head.position.copy(J.neck);
    for (const s of ['L', 'R']) { b[`th${s}`].position.copy(J[`hip${s}`]); b[`sh${s}`].position.copy(J[`knee${s}`]); b[`ft${s}`].position.copy(J[`ank${s}`]); }
    this.rest = Object.fromEntries(BONES.map((n) => [n, b[n].position.clone()]));
    this.rest.aim = new THREE.Vector3(0, 1.42, -0.03);
    for (const n of BONES) if (n !== 'aim') this.body.add(b[n]);
    // os braços foram modelados em duas poses (r e p); cada uma tem as suas juntas de repouso
    this.armRest = Object.fromEntries(Object.entries({ ...corpo.meta.arm, ...(civis && civis.meta.arm) }).map(([k, a]) => [k, {
      uaL: J.shL, faL: V(a.eL), haL: V(a.wL), uaR: J.shR, faR: V(a.eR), haR: V(a.wR),
    }]));
    // matriz inversa de repouso: os ossos nascem sem rotação
    const skeleton = (k) => new THREE.Skeleton(BONES.map((n) => b[n]), BONES.map((n) => {
      const p = this.armRest[k][n] || this.rest[n];
      return new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z);
    }));
    const skel = { r: skeleton('r'), p: skeleton('p') };
    if (this.armRest.b) skel.b = skeleton('b');
    const mesh = (src, m, arm) => {
      const s = new THREE.SkinnedMesh(src, m);
      s.boundingSphere = src.boundingSphere;
      s.castShadow = true;
      s.bind(skel[arm] || skel.r, new THREE.Matrix4());
      this.body.add(s);
      return s;
    };
    const pair = (src, lo, m, arm = null) => {
      const p = [mesh(src, m, arm), lo ? mesh(lo, m, arm) : null, arm];
      this.lod.push(p);
      return p;
    };
    const part = (file, name, m, arm) => { const p = pair(file.geo[name], file.geo[`${name}~`], m, arm); p[3] = name.startsWith('luvas'); return p; };
    const { look, style } = this;
    const c = lookColors(look);
    const st = style || {};
    if (this.kind === 'soldado' || this.kind === 'swat') {
      const swat = this.kind === 'swat';
      const fabric = swat ? cloth(0x27313f) : camo(look.camo);
      const gear = swat ? gearMat(0x6a7078) : gearMat();
      part(corpo, 'calca', fabric);
      part(corpo, 'colete', swat ? cloth(0x1b1f25) : cloth(this.color, 0.72));
      part(corpo, 'equip', gear);
      if (look.swat && !this.hero) part(corpo, 'sigla', labelMat('SWAT'));
      else { part(corpo, 'mochila', gear); if (this.hero) part(corpo, 'antena', gear); }
      for (const k of ['r', 'p']) { part(corpo, `gandola_${k}`, fabric, k); part(corpo, `luvas_${k}`, gear, k); }
    } else {
      const crim = this.kind === 'crim';
      part(civis, 'jeans', cloth(st.pants || [0x3c4d6b, 0x2c3340, 0x4a4a46][Math.floor(Math.random() * 3)], 1.25));
      part(civis, 'tenis', gearMat());
      if (crim) {
        const top = st.leader ? 'jaqueta' : 'moletom';
        const m = st.leader ? cloth(0x7a1c1c) : cloth(CRIM[Math.floor(Math.random() * CRIM.length)]);
        for (const k of ['r', 'p', 'u', 'c']) {
          part(civis, `${top}_${k}`, m, k);
          part(civis, `faixa_${k}`, gearMat(), k);
          part(k === 'u' || k === 'c' ? civis : corpo, `luvas_${k}`, gearMat(), k);
        }
        // o atirador usa colete vermelho; os demais, bandoleira de carregadores
        if (st.marksman) part(civis, 'colete', cloth(0xb8242c)); else if (!st.leader) part(civis, 'rig', gearMat());
      } else {
        for (const k of ['b', 'c']) { part(civis, `camisa_${k}`, cloth(st.shirt || 0x8a9bb0), k); part(civis, `maos_${k}`, shared(`mao${c.skin}`, () => std({ color: c.skin, vertexColors: true, roughness: 0.65 })), k); }
      }
      part(civis, 'algema', shared('algema', () => std({ vertexColors: true, roughness: 0.3, metalness: 0.8 })), 'c');
    }
    // cabeça: com capacete ou máscara, orelhas, cabelo e barba se acomodam
    const hn = this.hero ? 'cabeca' : `rosto_${face}`;
    const hg = [head.geo[hn], head.geo[`${hn}~`]];
    const fit = this.hero ? kit && kit.meta.head : head.meta.heads[face];
    const skin = this.hero ? shared('comandante', () => std({ map: tex, roughness: 0.68, side: THREE.DoubleSide })) : skinMat(tex, face, c);
    pair(...(kit && fit ? fittedHead(face, ...hg, fit, this.worn) : hg), skin);
    if (!this.hero) for (const h of this.hairParts(kit)) part(head, `cab_${h}`, hairMat(c.hair));
    if (kit) this.wear(kit, part);
    this.len = {};
    for (const s of ['L', 'R']) this.len[s] = [J[`hip${s}`].distanceTo(J[`knee${s}`]), J[`knee${s}`].distanceTo(J[`ank${s}`])];
    this.gunPos = corpo.meta.gun;
    this.setGrip(this.grip);
    this.ready = true;
  }

  // Cabelo solto aparece inteiro sem capacete; sob capacete aberto, só o rabo de cavalo e as tranças.
  hairParts(kit) {
    const { hair } = this.look;
    const cover = kit ? this.worn : [];
    if (cover.some((w) => w === 'fleece' || w === 'balaclava' || w === 'antidist')) return [];
    const tail = { rabo: 'rabo_b', trancas: 'trancas_b', coque: 'coque_b' }[hair];
    if (cover.includes('tatico') || cover.includes('classico')) return tail && hair !== 'coque' ? [tail] : [];
    if (hair === 'raspado') return [];
    return tail ? ['preso', tail] : [['curto', 'topete', 'cacheado', 'longo'].includes(hair) ? hair : 'curto'];
  }

  // veste capacete, capuz e máscaras; acompanham a cabeça e a gola segue o tronco
  wear(kit, add) {
    const hex = lookColors(this.look).gear;
    for (const part of Object.keys(kit.geo)) {
      const [name, kind] = part.split('_');
      if (part.endsWith('~') || !this.worn.includes(name) || (kind === 's' && !this.look.swat)) continue;
      const [m] = add(kit, part, kitMaterial(part, hex));
      if (kind === 'g' || kind === 's') m.castShadow = false;
    }
  }

  setWeapon(def) {
    if (this.gunDef === def) return;
    this.gunDef = def;
    if (this.gun) this.gun.group.removeFromParent();
    this.dropped = null;
    this.gun = buildGun(def, true);
    this.fists = def.model.type === 'gauntlet';
    const t = def.model.type;
    const blade = t === 'katana' || t === 'nodachi', knife = t === 'knife';
    this.gun.group.rotation.set(blade ? 0.9 : 0, 0, 0);
    this.gun.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    (this.fists ? this.body : this.gunHolder).add(this.gun.group);
    this.fit = GESTURES[t] && !GESTURES[t].one ? bodyHands(t) : null;
    this.armed = this.fists ? 'r' : blade || knife || def.slot === 'secondary' ? 'p' : 'r';
    if (this.gunPos[this.grip]) this.setGrip(this.armed);
  }

  swing() { this.swingT = 0; }

  muzzleWorld(out) {
    if (!this.gun) return this.root.getWorldPosition(out);
    return this.gun.muzzle.getWorldPosition(out);
  }

  // Posiciona uma perna: quadril em `hip`, tornozelo em `ank`, joelho dobrando para a frente.
  // `turn` gira o pé, e a canela e a coxa o acompanham; `face` é o rumo do quadril; `loose`, o quanto anda.
  leg(s, hip, ank, toe, turn = 0, face = 0, loose = 0) {
    const b = this.b, J = this.J, [l1, l2] = this.len[s];
    _d.copy(ank).sub(hip);
    const L = Math.min(_d.length(), (l1 + l2) * 0.998);
    _d.normalize();
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
    const h = Math.sqrt(Math.max(l1 * l1 - x * x, 0));
    _p.set(lerp(s === 'R' ? 0.35 : -0.12, (s === 'R' ? 0.06 : -0.06) - Math.sin(face), loose), 0, -1);
    _p.addScaledVector(_d, -_p.dot(_d)).normalize();
    _k.copy(hip).addScaledVector(_d, x).addScaledVector(_p, h);
    b[`th${s}`].position.copy(hip);
    b[`th${s}`].quaternion.setFromUnitVectors(_h.copy(J[`knee${s}`]).sub(J[`hip${s}`]).normalize(), _a.copy(_k).sub(hip).normalize());
    if (turn) b[`th${s}`].quaternion.multiply(_q.setFromAxisAngle(_h, -turn * 0.45));
    b[`sh${s}`].position.copy(_k);
    _p.copy(hip).addScaledVector(_d, L); // tornozelo alcançável
    b[`sh${s}`].quaternion.setFromUnitVectors(_h.copy(J[`ank${s}`]).sub(J[`knee${s}`]).normalize(), _a.copy(_p).sub(_k).normalize());
    if (turn) b[`sh${s}`].quaternion.multiply(_q.setFromAxisAngle(_h, -turn * 0.85));
    b[`ft${s}`].position.copy(_p);
    b[`ft${s}`].rotation.set(toe, turn, 0, 'YXZ');
  }

  update(dt, c) {
    const r = this.root;
    r.position.copy(c.pos);
    r.rotation.y = c.yaw;
    // de longe, as peças leves bastam
    const far = !c.near && r.position.distanceTo(HeroModel.eye) * HeroModel.zoom > (this.far ? 11 : 12.5);
    if (far !== this.far) { this.far = far; this.showParts(); }
    if (!c.alive) { this.fallen = c; this.fall(dt); return; }
    if (this.fallD) standUp(this, c);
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
    // braços de acordo com a situação: armado, mãos ao alto, algemado ou soltos
    const pose = c.pose || null;
    const kneel = pose === 'cuffed' || pose === 'kneel';
    const grip = kneel ? 'c' : pose === 'surrender' ? 'u' : c.carry ? 'p' : this.kind === 'civil' ? 'b' : this.armed || 'r';
    if (grip !== this.grip) this.setGrip(grip);
    if (!this.gunPos[grip]) { this.unarmed(dt, c, kneel); return; }
    this.poseT = 0;

    const b = this.b, R = this.rest, ct = c.crouchT, G = this.gait;
    const type = this.gunDef && this.gunDef.model.type;
    const load = c.carry ? 0.35 : this.gunDef ? Math.min(1, Math.max(0, (1 - (this.gunDef.speed || 1)) / 0.34)) : 0;
    this.pace(dt, c, load);
    const mv = G.mv;
    if (c.carry) { this.carrying(dt, c, load); return; }
    // braços livres: lâmina baixa ao andar, com a outra mão solta
    const busy = this.busy(c), blade = !HOLD[type] && !this.fists;
    this.free = damp(this.free || 0, blade && !busy && mv > 0.2 && !(this.swingT < 1) ? 1 : 0, busy ? 14 : 6, dt);
    const lean = ct * 0.16 + G.lean;
    b.pel.position.copy(R.pel).add(G.pos); b.pel.position.y -= ct * 0.36;
    b.pel.rotation.set(-lean * 0.4, SQUARE.pel * mv + G.hip + G.twist, G.roll);
    b.upp.position.copy(b.pel.position);
    // o peito vai contra o quadril; com a arma baixa, os ombros se abrem para a frente
    const low = blade ? this.free : (1 - (this.raise ?? 1)) * mv * 0.4;
    b.upp.rotation.set(-lean - pitch * -0.12, SQUARE.upp * low - G.twist * 0.6, -G.roll * 0.5 - G.tilt);
    // cabeça e braços acompanham o tronco e a mira
    _p.copy(R.aim).sub(R.upp).applyQuaternion(b.upp.quaternion).add(b.upp.position);
    b.aim.position.copy(_p);
    b.aim.rotation.set(pitch + swingPitch, swingYaw, 0);
    _p.copy(R.head).sub(R.upp).applyQuaternion(b.upp.quaternion).add(b.upp.position);
    b.head.position.copy(_p);
    b.head.rotation.set(pitch * 0.75, 0, 0);
    this.holdGun(dt, c, grip);
    if (this.free > 0.01) this.trailBlade();
    this.stepLegs(ct, mv, 0);
  }

  busy(c) {
    // quem joga em rede baixa a arma ao correr
    if (c.isRemote && this.gait.v > 5) return false;
    return c.lowReady === undefined ? c.state !== 'roam' : !c.lowReady;
  }

  pace(dt, c, load) {
    this.gait.step(dt, c, load);
    this.phase = this.gait.t * Math.PI * 2;
    this.move = this.gait.mv;
  }

  // Pés: parados, na base de repouso; andando, sob o quadril, no rumo do movimento.
  // `square` desfaz a base de tiro de quem está sem arma; `down` ajoelha.
  stepLegs(ct, mv, square, down = 0) {
    const b = this.b, J = this.J, R = this.rest, G = this.gait;
    const w = lerp(0.088, 0.058, G.run), k = Math.max(mv, square);
    for (const s of ['L', 'R']) {
      const sd = s === 'R' ? 1 : -1, F = G.foot[s], a0 = J[`ank${s}`];
      const hip = this[`_hip${s}`] || (this[`_hip${s}`] = new THREE.Vector3());
      const ank = this[`_ank${s}`] || (this[`_ank${s}`] = new THREE.Vector3());
      hip.copy(J[`hip${s}`]).sub(R.pel).applyQuaternion(b.pel.quaternion).add(b.pel.position);
      const sx = lerp(a0.x, sd * 0.115, square), sz = lerp(a0.z, 0.05 + sd * 0.03, square) + ct * sd * 0.05 * (1 - mv);
      ank.set(
        lerp(sx, sd * w * Math.cos(G.hip), mv) + G.dx * F.s,
        a0.y + F.y,
        lerp(sz, 0.04 - sd * w * Math.sin(G.hip), mv) + G.dz * F.s,
      );
      if (down) { ank.x = lerp(ank.x, sd * 0.13, down); ank.y = lerp(ank.y, 0.1, down); ank.z = lerp(ank.z, 0.4, down); }
      this.leg(s, hip, ank, -F.pitch - down * 1.25, TOE[s] * k * (1 - down) + G.hip, G.hip, mv * (1 - down));
    }
  }

  // Braço solto, a partir da pose modelada: ombro e cotovelo giram no plano do andar.
  // `k` mistura com a posição atual; `wrist` dobra o punho.
  hang(s, rest, sh, el, k = 1, wrist = 0) {
    const b = this.b, R = this.rest, ua = b[`ua${s}`], fa = b[`fa${s}`], ha = b[`ha${s}`], sd = s === 'R' ? 1 : -1;
    const baked = rest === this.armRest.b;
    _sh.copy(rest[`ua${s}`]).sub(R.upp).applyQuaternion(b.upp.quaternion).add(b.upp.position);
    const set = (bone, from, to, ang, out) => {
      if (baked) _q.copy(b.upp.quaternion); // já modelado caído ao lado do corpo
      else _q.setFromUnitVectors(_h.copy(rest[to]).sub(rest[from]).normalize(), _a.set(sd * out, -1, 0).normalize());
      _q.premultiply(_q2.setFromAxisAngle(_X, ang));
      bone.quaternion.slerp(_q, k);
    };
    set(ua, `ua${s}`, `fa${s}`, sh, 0.17);
    set(fa, `fa${s}`, `ha${s}`, sh + el, 0.05);
    ua.position.copy(_sh);
    fa.position.copy(rest[`fa${s}`]).sub(rest[`ua${s}`]).applyQuaternion(ua.quaternion).add(_sh);
    ha.position.copy(rest[`ha${s}`]).sub(rest[`fa${s}`]).applyQuaternion(fa.quaternion).add(fa.position);
    ha.quaternion.slerp(_q.copy(fa.quaternion).premultiply(_q2.setFromAxisAngle(_X, wrist)), k);
  }

  // Lâmina na mão direita, baixa, enquanto os braços balançam.
  trailBlade() {
    const b = this.b, G = this.gait, rest = this.armRest[this.grip], k = this.free, g = this.gunPos[this.grip];
    const long = this.gunDef.model.type !== 'knife';
    const r = G.arm('R', long ? 0.55 : 0), l = G.arm('L');
    this.hang('L', rest, l.sh, l.el, k);
    this.hang('R', rest, r.sh, r.el + (long ? 0.35 : 0), k, long ? 0.75 : 0.3);
    // a lâmina segue a mão
    b.aim.updateMatrix();
    _m.compose(b.haR.position, b.haR.quaternion, _one).multiply(_inv.makeTranslation(g[0] - rest.haR.x, g[1] - rest.haR.y, g[2] - rest.haR.z));
    _m2.copy(b.aim.matrix).invert().multiply(_m);
    _m2.decompose(this.gunHolder.position, this.gunHolder.quaternion, _v);
  }

  // Carregando algo numa das mãos: arma presa às costas, um braço com a carga e o outro solto.
  // c.carry = { obj, grip: [x, y, z] } com a alça do objeto; ele continua solto na cena.
  carrying(dt, c, load) {
    const b = this.b, R = this.rest, G = this.gait, ct = c.crouchT, rest = this.armRest[this.grip];
    this.breath = (this.breath || 0) + dt;
    b.pel.position.copy(R.pel).add(G.pos); b.pel.position.y -= ct * 0.36;
    this.square(1, -G.lean - ct * 0.16 + Math.sin(this.breath * 1.7) * 0.006, (c.pitch || 0) * 0.5);
    b.pel.rotation.y += G.hip + G.twist; b.pel.rotation.z = G.roll;
    // o tronco pende para o lado oposto ao do peso
    _e.set(b.upp.rotation.x, b.upp.rotation.y - G.twist * 0.7, 0.05 - G.roll * 0.5);
    b.upp.quaternion.setFromEuler(_e);
    b.aim.quaternion.copy(b.upp.quaternion);
    const l = G.arm('L'), r = G.arm('R', 0.7);
    this.hang('L', rest, l.sh, l.el);
    this.hang('R', rest, r.sh, 0.08);
    // fuzil atravessado nas costas, com a coronha para cima
    b.aim.updateMatrix();
    _m.makeRotationFromEuler(_e.set(-1.15, Math.PI / 2, 0, 'YXZ'));
    _m.setPosition(-0.1, 1.2 + G.pos.y - ct * 0.36, 0.2);
    _m2.copy(b.aim.matrix).invert().multiply(_m).decompose(this.gunHolder.position, this.gunHolder.quaternion, _v);
    const { obj, grip: [gx, gy, gz] } = c.carry;
    this.body.updateWorldMatrix(true, false);
    // centro do punho fechado; a carga pende na vertical e oscila de leve
    _v.set(0.06, 1.392, -0.455).sub(rest.haR).applyQuaternion(b.haR.quaternion).add(b.haR.position);
    obj.quaternion.setFromEuler(_e.set(r.sh * 0.35, c.yaw, this.gait.side * 0.03, 'YXZ')).multiply(CASE);
    obj.position.copy(_v).applyMatrix4(this.body.matrixWorld).sub(_a.set(gx, gy, gz).multiply(obj.scale).applyQuaternion(obj.quaternion));
    this.stepLegs(ct, G.mv, 1);
  }

  // Arma e braços: a arma sobe ao ombro ou descansa no peito, e os braços a acompanham.
  holdGun(dt, c, grip) {
    if (this.fists && grip === this.armed) { this.guard(dt, c); return; }
    const b = this.b, g = this.gunPos[grip], type = this.gunDef && this.gunDef.model.type, h = grip === this.armed && type ? HOLD[type] : null;
    const w = c.weapon, rel = this.rel || (this.rel = newReload());
    this.gunHolder.position.set(g[0], g[1] - 1.42, g[2] + 0.03);
    this.gunHolder.quaternion.identity();
    if (h) {
      // baixa ao patrulhar; sobe ao ver alguém, ao procurar e ao recarregar
      const busy = this.busy(c);
      const loading = w && w.reloading ? w.reloadProgress : 0;
      this.raise = damp(this.raise === undefined ? 1 : this.raise, busy ? 1 : 0, busy ? 13 : 5, dt || 0);
      // ferrolho e telha acompanham o tiro
      const act = GESTURES[type].bolt || GESTURES[type].pump, cyc = act && w && w.mag > 0 && w.sinceShot != null ? Math.min(1, w.sinceShot / (this.gunDef.cycle || 0.7)) : 1;
      reloadPose(loading, rel, type, cyc);
      const hung = type === 'minigun';
      const k = this.raise * (1 - (hung || type === 'launcher' ? 0.15 : 0.55) * rel.tilt), l = 1 - k; // na recarga, a arma desce um pouco do rosto
      const mix = (a, q) => a[q] * k;
      const { up, low } = h;
      // a arma balança com o passo: pouco na mira, mais quando está baixa ou pesa
      const heavy = hung || type === 'launcher' ? 1 : 0;
      const sway = Math.sin(this.phase) * (0.012 + 0.04 * l + 0.02 * heavy) * this.move;
      const dip = Math.cos(this.phase * 2 + 0.9) * (0.003 + 0.012 * l + 0.006 * heavy) * this.move;
      this.gunHolder.position.x += mix(up.pos, 0) + low.pos[0] * l + sway * 0.35;
      this.gunHolder.position.y += mix(up.pos, 1) + low.pos[1] * l + dip;
      this.gunHolder.position.z += mix(up.pos, 2) + low.pos[2] * l;
      _e.set(mix(up.rot, 0) + low.rot[0] * l + 0.05 * rel.knock + (hung ? 0 : 0.45) * rel.tilt + dip * 1.5, mix(up.rot, 1) + low.rot[1] * l + sway - (hung ? 0 : 0.35) * rel.tilt * this.raise, mix(up.rot, 2) + low.rot[2] * l + sway * 0.8 - (hung ? 0 : 0.35) * rel.tilt);
      if (type === 'launcher') { // traz a boca do tubo para perto, ao alcance da mão
        _e.x -= 0.75 * rel.tilt; _e.y += 0.75 * rel.tilt;
        this.gunHolder.position.x += 0.1 * rel.tilt; this.gunHolder.position.y -= 0.14 * rel.tilt; this.gunHolder.position.z += 0.2 * rel.tilt;
      }
      this.gunHolder.quaternion.setFromEuler(_e);
      _v.set(mix(up.head, 0) + low.head[0] * l, mix(up.head, 1) + low.head[1] * l, mix(up.head, 2) + low.head[2] * l);
      b.head.position.add(_v);
      b.head.rotation.x += mix(up.tilt, 0) + low.tilt[0] * l - 0.22 * rel.tilt;
      b.head.rotation.y += mix(up.tilt, 1) + low.tilt[1] * l;
      b.head.rotation.z += mix(up.tilt, 2) + low.tilt[2] * l;
      if (this.gun) moveParts(this.gun, type, rel, loading > 0);
    }
    // mãos presas à arma: transformação da arma em relação à pose modelada
    b.aim.updateMatrix();
    this.gunHolder.updateMatrix();
    _m.multiplyMatrices(b.aim.matrix, this.gunHolder.matrix);
    const G = _v.set(-g[0], -g[1], -g[2]);
    for (const s of ['R', 'L']) {
      _m2.copy(_m);
      if (h) _m2.multiply(s === 'L' ? rel.hand : rel.right).multiply(this.fit[s]);
      _m2.multiply(_inv.makeTranslation(G.x, G.y, G.z)); // leva da pose de repouso à atual
      this.armTo(s, this.armRest[grip], _m2);
    }
  }

  // Manoplas: cada punho tem o seu alvo; o antebraço de metal segue do punho ao cotovelo.
  guard(dt, c) {
    const b = this.b, w = c.weapon, rest = this.armRest[this.armed];
    const busy = c.pos ? this.busy(c) : !c.lowReady;
    const R = chargePose(w && w.reloading ? w.reloadProgress : 0);
    this.raise = damp(this.raise === undefined ? 1 : this.raise, busy ? 1 : 0, busy ? 13 : 5, dt || 0);
    const since = w && w.sinceShot != null ? w.sinceShot : 9;
    if (since < (this.lastShot ?? 9)) { this.hand = this.hand ? 0 : 1; this.jabs = this.jabs || [9, 9]; this.jabs[this.hand] = 0; this.gun.muzzle = this.gun.muzzles[this.hand]; }
    this.lastShot = since;
    const k = this.raise;
    b.aim.updateMatrix();
    for (let i = 0; i < 2; i++) {
      const s = i ? 'R' : 'L', x = i ? 1 : -1;
      const t = this.jabs ? (this.jabs[i] += dt || 0) : 9;
      const j = (t < 0.04 ? t / 0.04 : Math.exp(-(t - 0.04) * 11)) * (1 - R.join) * k;
      _v.set(...GUARD.low[1 - i]).lerp(_a.set(...GUARD.up[1 - i]), k).lerp(_a.set(...GUARD.jab), j).lerp(_a.set(...GUARD.clash), R.join);
      _v.x = (_v.x + R.gap) * x;
      _v.z += Math.sin(this.phase + i * Math.PI) * 0.05 * this.move * (1 - k);
      _m2.copy(b.aim.matrix).multiply(_m.makeTranslation(_v.x, _v.y - 1.42, _v.z + 0.03)).multiply(_inv.makeTranslation(-rest[`ha${s}`].x, -rest[`ha${s}`].y, -rest[`ha${s}`].z));
      this.armTo(s, rest, _m2, _n.copy(ELBOW[s]).lerp(_h.set(x, 0.05, 0.25), R.join)); // na batida, cotovelos abertos
      _a.copy(_el).sub(_wr);
      b[`ha${s}`].position.copy(_wr).addScaledVector(_a, 0.6); // o punho de tecido se recolhe dentro do metal
      placeFist(this.gun.sides[i].matrix, _wr, _a, _d.set(-0.25 * x + 0.35 * x * R.join, 1, 0.45 * R.join - 0.15), x, 1.06);
      this.gun.sides[i].matrixWorldNeedsUpdate = true;
      this.gun.glow(i, Math.max(0.7 + 1.4 * j, R.join * (0.25 + 2.2 * R.charge + 2.4 * R.hit)));
    }
  }

  // Liga o ombro (no tronco) à mão (na arma), dobrando o cotovelo.
  armTo(s, rest, hand, pole = POLE[s]) {
    const b = this.b, R = this.rest, ua = `ua${s}`, fa = `fa${s}`, ha = `ha${s}`;
    _sh.copy(rest[ua]).sub(R.upp).applyQuaternion(b.upp.quaternion).add(b.upp.position);
    _wr.copy(rest[ha]).applyMatrix4(hand);
    const l1 = rest[ua].distanceTo(rest[fa]), l2 = rest[fa].distanceTo(rest[ha]);
    _d.copy(_wr).sub(_sh);
    const L = Math.max(0.12, Math.min(_d.length(), (l1 + l2) * 0.999)), far = _d.length() > L;
    _d.normalize();
    if (far) _wr.copy(_sh).addScaledVector(_d, L); // fora de alcance: a mão para onde o braço chega
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
    _el.copy(_sh).addScaledVector(_d, x).addScaledVector(_p, h);
    b[ua].position.copy(_sh);
    b[ua].quaternion.setFromUnitVectors(_h.copy(rest[fa]).sub(rest[ua]).normalize(), _a.copy(_el).sub(_sh).normalize());
    b[fa].position.copy(_el);
    b[fa].quaternion.setFromUnitVectors(_h.copy(rest[ha]).sub(rest[fa]).normalize(), _a.copy(_wr).sub(_el).normalize());
    b[ha].position.copy(_wr);
    b[ha].quaternion.setFromRotationMatrix(hand);
  }

  // Tronco, cabeça e braços sem arma: de frente, com a postura de tiro desfeita.
  square(k, lean, nod) {
    const b = this.b, R = this.rest;
    b.pel.rotation.set(lean * 0.4, SQUARE.pel * k, 0);
    b.upp.position.copy(b.pel.position);
    b.upp.rotation.set(lean, SQUARE.upp * k, 0);
    b.aim.position.copy(_p.copy(R.aim).sub(R.upp).applyQuaternion(b.upp.quaternion).add(b.upp.position));
    b.aim.quaternion.copy(b.upp.quaternion);
    b.head.position.copy(_p.copy(R.head).sub(R.upp).add(_n.set(-0.004, 0, 0.02).multiplyScalar(k)) // a cabeça recua da mira para o centro da gola
      .applyQuaternion(b.upp.quaternion).add(b.upp.position));
    b.head.rotation.set(nod, 0, 0);
  }

  // Rendido (de pé, mãos ao alto), ajoelhado com as mãos para trás ou andando com os braços soltos.
  unarmed(dt, c, kneel) {
    const b = this.b, R = this.rest;
    this.poseT = dt ? Math.min(1, this.poseT + dt * 2.6) : 1;
    const e = this.poseT * this.poseT * (3 - 2 * this.poseT);
    const down = this.kneelT = damp(this.kneelT || 0, kneel ? 1 : 0, 7, dt || 1);
    this.pace(dt, c, 0);
    const G = this.gait, mv = G.mv * (1 - down);
    this.breath = (this.breath || 0) + dt;
    b.pel.position.copy(R.pel).addScaledVector(G.pos, 1 - down);
    b.pel.position.y -= down * 0.43 - 0.022 * e * (1 - G.mv) * (1 - down);
    this.square(e, -G.lean * (1 - down) - down * 0.1 + Math.sin(this.breath * 1.7) * 0.008, (c.pitch || 0) * 0.4 - down * 0.28);
    if (mv > 0.001) {
      b.pel.rotation.y += (G.hip + G.twist) * (1 - down); b.pel.rotation.z = G.roll * (1 - down);
      b.upp.quaternion.premultiply(_q.setFromEuler(_e.set(0, -G.twist * 0.8, -G.roll * 0.5, 'XYZ')));
    }
    if (this.grip === 'b') for (const s of ['L', 'R']) { const a = G.arm(s); this.hang(s, this.armRest.b, a.sh, a.el - 0.1 * (1 - mv)); }
    this.stepLegs(0, mv, e, down);
  }

  // Queda conforme o tiro recebido (mortes.js).
  fall(dt) { fallPose(this, dt, this.fallen); }
}
HeroModel.eye = new THREE.Vector3(); // posição e zoom da câmera, atualizados por main.js
HeroModel.zoom = 1;
