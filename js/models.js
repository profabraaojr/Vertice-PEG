// Modelos procedurais: armas (mundo e primeira pessoa) e personagens.
import * as THREE from 'three';
import { lerp, damp } from './utils.js';
import { buildGun } from './guns.js';
import { camoTexture, lookColors } from './profiles.js';
import { HeroModel } from './hero.js';

const matCache = new Map();
export function stdMat(color, rough = 0.6, metal = 0.3, extra = {}) {
  const key = `${color}|${rough}|${metal}|${JSON.stringify(extra)}`;
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }));
  return matCache.get(key);
}

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
cylGeo.rotateX(Math.PI / 2); // eixo ao longo de Z

function box(parent, w, h, d, x, y, z, mat, rx = 0) {
  const m = new THREE.Mesh(boxGeo, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.rotation.x = rx;
  m.castShadow = true;
  parent.add(m);
  return m;
}

function cyl(parent, r, len, x, y, z, mat) {
  const m = new THREE.Mesh(cylGeo, mat);
  m.scale.set(r, r, len);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}


// geometrias e materiais do equipamento de cabeça
let meshM = null;
function meshMat() {
  if (meshM) return meshM;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c0d0e'; ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#2b2d30';
  for (let y = 0; y < 64; y += 6) for (let x = (y / 6) % 2 ? 3 : 0; x < 64; x += 6) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  meshM = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
  return meshM;
}
const swatCache = new Map();
function swatMat(text = 'SWAT') {
  if (swatCache.has(text)) return swatCache.get(text);
  const c = document.createElement('canvas');
  c.width = 256; c.height = 80;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#16181b'; ctx.fillRect(0, 0, 256, 80);
  ctx.fillStyle = '#e9ecef';
  ctx.font = 'bold 58px "Chakra Petch", "Arial Black", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 43);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide });
  swatCache.set(text, m);
  return m;
}

// As armas detalhadas ficam em guns.js.
export { buildGun } from './guns.js';

// ---------- personagem ----------
// Escolhe o modelo: personagem pronto (look.hero) ou o personalizado. No modo história vale o estilo.
export const makeCharacter = (color, look = null, style = null) => (look && look.hero && look.hero !== 'none' && !style ? new HeroModel(color, look) : new CharacterModel(color, look, style));

export class CharacterModel {
  // look (opcional): aparência de um perfil. Sem ele, o personagem usa capacete e máscara.
  // style (modo história): 'swat' (farda da unidade), 'crim' (Crakem) ou 'civil' (refém)
  //   com opcional shirt/pants para civis.
  constructor(color, look = null, style = null) {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.style = style ? style.kind : null;
    const kind = this.style;
    const team = stdMat(color, 0.7, 0.1);
    const teamDark = stdMat(new THREE.Color(color).multiplyScalar(0.45).getHex(), 0.8, 0.1);
    const boots = stdMat(0x1d1b18, 0.8, 0.1);
    const gear = stdMat(0x23262a, 0.6, 0.3);
    const lc = look ? lookColors(look) : null;
    // a farda mantém o corte padrão; só a estampa de camuflagem muda
    let fabric = look ? new THREE.MeshStandardMaterial({ map: camoTexture(look.camo), roughness: 0.95 }) : stdMat(0x3a3d36, 0.95, 0);
    let pants = look ? new THREE.MeshStandardMaterial({ map: camoTexture(look.camo), color: 0xd8d8d8, roughness: 0.95 }) : stdMat(0x4a4538, 0.95, 0);
    if (kind === 'swat') { fabric = stdMat(0x1c2430, 0.92, 0); pants = stdMat(0x1a212c, 0.92, 0); }
    if (kind === 'crim') { fabric = stdMat(0x2a2b2e, 0.95, 0); pants = stdMat(0x27324a, 0.9, 0); }
    if (kind === 'civil') { fabric = stdMat(style.shirt || 0x7a8fa6, 0.9, 0); pants = stdMat(style.pants || 0x34465e, 0.9, 0); }
    const skin = stdMat(lc ? lc.skin : 0x8d6a52, 0.8, 0);
    this.fabric = fabric;

    this.legs = [];
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.11, 0.85, 0);
      box(hip, 0.17, 0.62, 0.2, 0, -0.31, 0, pants);
      box(hip, 0.18, 0.24, 0.26, 0, -0.73, -0.03, boots);
      box(hip, 0.19, 0.1, 0.06, 0, -0.38, -0.11, teamDark); // joelheira
      this.body.add(hip);
      this.legs.push(hip);
    }
    this.upper = new THREE.Group();
    this.upper.position.y = 0.85;
    this.body.add(this.upper);
    box(this.upper, 0.46, 0.62, 0.26, 0, 0.31, 0, fabric);
    if (kind === 'civil') {
      box(this.upper, 0.47, 0.05, 0.27, 0, 0.04, 0, stdMat(0x2a211b, 0.8, 0.1)); // cinto
    } else if (kind === 'crim') {
      box(this.upper, 0.48, 0.2, 0.28, 0, 0.62, 0, fabric); // capuz caído nos ombros
      box(this.upper, 0.4, 0.3, 0.29, 0, 0.3, 0, stdMat(style.leader ? 0x6b1a1a : 0x1c1d20, 0.9, 0)); // jaqueta (vermelho-escura no líder)
      if (style.marksman) box(this.upper, 0.44, 0.36, 0.3, 0, 0.34, 0, stdMat(0xc0262e, 0.8, 0)); // colete vermelho do atirador
      if (style.leader) box(this.upper, 0.06, 0.06, 0.02, 0.12, 0.5, -0.15, stdMat(0xd4af37, 0.4, 0.8)); // insígnia dourada
      box(this.upper, 0.52, 0.06, 0.34, 0, 0.04, 0, gear);
    } else {
      box(this.upper, 0.5, 0.42, 0.32, 0, 0.36, 0, team); // colete
      box(this.upper, 0.36, 0.12, 0.06, 0, 0.26, -0.18, gear); // porta-carregadores
      box(this.upper, 0.3, 0.3, 0.12, 0, 0.36, 0.2, teamDark); // mochila
      box(this.upper, 0.52, 0.06, 0.34, 0, 0.04, 0, gear); // cinto
      if (kind === 'swat') box(this.upper, 0.32, 0.08, 0.01, 0, 0.42, 0.265, stdMat(0xd8dde4, 0.6, 0)); // faixa refletiva nas costas
    }

    this.head = new THREE.Group();
    this.head.position.y = 0.76;
    this.upper.add(this.head);
    box(this.head, 0.22, 0.25, 0.24, 0, 0, 0, skin);
    if (kind === 'crim') {
      // balaclava preta com abertura para os olhos
      box(this.head, 0.235, 0.265, 0.255, 0, 0, 0, stdMat(0x121314, 0.95, 0));
      box(this.head, 0.17, 0.045, 0.02, 0, 0.03, -0.128, skin);
      for (const sx of [-1, 1]) box(this.head, 0.03, 0.02, 0.01, sx * 0.045, 0.03, -0.139, stdMat(0x1a1a1a, 0.4, 0));
      box(this.upper, 0.11, 0.08, 0.11, 0, 0.64, 0, stdMat(0x121314, 0.95, 0));
    } else if (look) {
      const head = look.head || 'none', face = look.face || 'none';
      const wrap = face === 'balaclava' || head === 'fleece'; // tecido cobre cabeça e pescoço
      // rosto: com balaclava, os olhos aparecem pela abertura; boca e nariz só sem máscara
      this.buildFace(lc, skin, { dz: face === 'balaclava' ? -0.012 : 0, lower: face === 'none' && head !== 'fleece', ears: !wrap && head !== 'antidist' });
      if (head === 'none' && face !== 'balaclava') this.buildHair(look.hair, stdMat(lc.hair, 0.85, 0));
      box(this.upper, 0.11, 0.08, 0.11, 0, 0.64, 0, wrap ? stdMat(lc.gear, 0.95, 0) : skin); // pescoço
      this.buildGear(look, lc, skin);
    } else {
      box(this.head, 0.27, 0.13, 0.29, 0, 0.11, 0.01, teamDark); // capacete
      box(this.head, 0.24, 0.05, 0.03, 0, 0.02, -0.125, stdMat(0x111316, 0.2, 0.8, { emissive: 0x1a3a4a, emissiveIntensity: 0.6 }));
      box(this.head, 0.23, 0.08, 0.05, 0, -0.08, -0.11, gear); // máscara
    }

    // braços + arma giram com a inclinação vertical da mira
    this.aim = new THREE.Group();
    this.aim.position.set(0, 0.52, 0);
    this.upper.add(this.aim);
    box(this.aim, 0.11, 0.11, 0.36, 0.2, -0.06, -0.16, fabric);
    box(this.aim, 0.1, 0.1, 0.32, -0.12, -0.08, -0.26, fabric);
    if (kind !== 'civil' && kind !== 'crim') {
      box(this.aim, 0.13, 0.12, 0.14, 0.22, 0.0, 0.0, team); // ombreiras
      box(this.aim, 0.13, 0.12, 0.14, -0.22, 0.0, 0.0, team);
    }
    if (kind === 'crim') box(this.aim, 0.12, 0.06, 0.12, 0.2, -0.06, -0.06, stdMat(0xb3202a, 0.7, 0)); // braçadeira vermelha da Crakem
    // sigla SWAT no colete (opção do perfil): costas e peito
    if (look && look.swat && !kind) {
      const back = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.09), swatMat());
      back.position.set(0, 0.4, 0.262); // a face do plano já aponta para trás (+z)
      this.upper.add(back);
      const chest = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.05), swatMat());
      chest.position.set(0, 0.5, -0.162);
      chest.rotation.y = Math.PI; // vira para a frente (-z)
      this.upper.add(chest);
    }
    if (kind === 'crim' || kind === 'civil') {
      box(this.aim, 0.09, 0.09, 0.09, 0.2, -0.07, -0.36, skin);
      box(this.aim, 0.09, 0.09, 0.09, -0.11, -0.09, -0.44, skin);
    } else if (look) {
      box(this.aim, 0.09, 0.09, 0.09, 0.2, -0.07, -0.36, skin); // mãos
      box(this.aim, 0.09, 0.09, 0.09, -0.11, -0.09, -0.44, skin);
    }
    this.gunHolder = new THREE.Group();
    this.gunHolder.position.set(0.1, -0.08, -0.32);
    this.aim.add(this.gunHolder);
    this.gun = null;
    this.flash = null;

    this.phase = Math.random() * 6;
    this.deathT = 0;
    this.deathSide = Math.random() < 0.5 ? -1 : 1;
    this.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  }

  // Rosto: olhos com íris colorida, sobrancelhas, nariz e boca.
  // o: dz (desloca olhos e sobrancelhas para a frente, sobre uma balaclava), lower (nariz e boca), ears
  buildFace(lc, skin, o = {}) {
    const h = this.head;
    const dz = o.dz || 0, lower = o.lower !== false, ears = o.ears !== false;
    const white = stdMat(0xf4f1ea, 0.5, 0);
    const iris = stdMat(lc.eyes, 0.35, 0);
    const brow = stdMat(lc.hair, 0.85, 0);
    const shade = stdMat(new THREE.Color(lc.skin).multiplyScalar(0.82).getHex(), 0.8, 0);
    if (dz) box(h, 0.17, 0.056, 0.006, 0, 0.034, -0.124 + dz, skin); // abertura dos olhos na balaclava
    for (const sx of [-1, 1]) {
      box(h, 0.056, 0.03, 0.008, sx * 0.055, 0.03, -0.121 + dz * 1.15, white);
      box(h, 0.026, 0.03, 0.008, sx * 0.055, 0.03, -0.124 + dz * 1.15, iris);
      box(h, 0.01, 0.012, 0.008, sx * 0.055, 0.03, -0.127 + dz * 1.15, stdMat(0x0b0b0b, 0.4, 0));
      box(h, 0.064, 0.011, 0.012, sx * 0.055, 0.058, -0.122 + dz * 1.15, brow);
      if (ears) box(h, 0.02, 0.07, 0.05, sx * 0.12, 0.0, 0.0, shade); // orelhas
    }
    if (lower) {
      box(h, 0.03, 0.06, 0.03, 0, -0.012, -0.13, shade); // nariz
      box(h, 0.064, 0.012, 0.008, 0, -0.07, -0.121, stdMat(0x8a3b34, 0.6, 0)); // boca
    }
  }

  // Equipamento de cabeça e rosto escolhido no perfil (ver HEADGEAR e FACEGEAR em profiles.js).
  buildGear(look, lc, skin) {
    const h = this.head;
    const head = look.head || 'none', face = look.face || 'none';
    const cloth = stdMat(lc.gear, 0.95, 0);
    const hard = stdMat(lc.gear, 0.5, 0.15);
    const black = stdMat(0x121315, 0.7, 0.1);
    const rubber = stdMat(0x0d0e0f, 0.85, 0);
    const glass = stdMat(0x24323c, 0.08, 0.7, { transparent: true, opacity: 0.42 });
    // ---------- rosto
    if (face === 'balaclava') box(h, 0.238, 0.272, 0.258, 0, 0, 0, cloth);
    if (face === 'tela') {
      box(h, 0.2, 0.125, 0.026, 0, -0.062, -0.124, meshMat());
      for (const sx of [-1, 1]) box(h, 0.012, 0.02, 0.2, sx * 0.116, -0.04, 0.0, black); // elástico
    }
    if (face === 'gas') {
      box(h, 0.2, 0.105, 0.04, 0, -0.072, -0.13, rubber);
      box(h, 0.034, 0.07, 0.036, 0, 0.022, -0.134, rubber);
      for (const sx of [-1, 1]) {
        box(h, 0.068, 0.058, 0.006, sx * 0.056, 0.03, -0.146, glass);
        box(h, 0.08, 0.012, 0.03, sx * 0.056, 0.064, -0.135, rubber);
        box(h, 0.08, 0.012, 0.03, sx * 0.056, -0.004, -0.135, rubber);
        box(h, 0.012, 0.07, 0.03, sx * 0.1, 0.03, -0.135, rubber);
        const f = cyl(h, 0.048, 0.035, sx * 0.118, -0.075, -0.13, rubber); // filtros laterais
        f.rotation.y = sx * 1.1;
        const fc = cyl(h, 0.04, 0.012, sx * 0.135, -0.075, -0.142, black);
        fc.rotation.y = sx * 1.1;
      }
      cyl(h, 0.036, 0.05, 0, -0.08, -0.168, rubber); // válvula central
      cyl(h, 0.028, 0.012, 0, -0.08, -0.195, black);
      box(h, 0.245, 0.024, 0.02, 0, 0.04, 0.124, rubber); // tirante
    }
    // ---------- cabeça
    // Os capacetes contornam a cabeça (caixa de 0,22 × 0,25 × 0,24 m) em placas, como o capuz:
    // topo, laterais, nuca e testa, com folga para caber sobre uma balaclava.
    const shell = (top, sideH, sideY, backH, backY, mat, sideZ = 0.25) => {
      box(h, 0.29, 0.04, 0.3, 0, top, 0.002, mat); // topo
      box(h, 0.25, 0.022, 0.26, 0, top + 0.03, 0.002, mat); // abaulado superior
      for (const sx of [-1, 1]) box(h, 0.024, sideH, sideZ, sx * 0.133, sideY, 0.004, mat); // laterais
      box(h, 0.29, backH, 0.024, 0, backY, 0.139, mat); // nuca
    };
    if (head === 'tatico') {
      // corte alto (orelhas livres), trilhos laterais, suporte frontal de visão noturna e jugular
      shell(0.157, 0.1, 0.1, 0.13, 0.085, hard, 0.24);
      box(h, 0.29, 0.034, 0.016, 0, 0.12, -0.138, hard); // aba da testa
      for (const sx of [-1, 1]) {
        box(h, 0.012, 0.026, 0.17, sx * 0.151, 0.1, 0.0, black); // trilho lateral
        for (const z of [-0.05, 0.0, 0.05]) box(h, 0.014, 0.008, 0.012, sx * 0.152, 0.1, z, stdMat(0x2a2b2e, 0.5, 0.4)); // dentes do trilho
        box(h, 0.03, 0.05, 0.05, sx * 0.124, 0.02, 0.0, black); // almofada sobre a orelha
        box(h, 0.01, 0.13, 0.012, sx * 0.118, -0.05, -0.04, black); // jugular
      }
      box(h, 0.07, 0.05, 0.022, 0, 0.13, -0.15, black); // suporte de visão noturna
      box(h, 0.04, 0.02, 0.014, 0, 0.098, -0.158, stdMat(0x2a2b2e, 0.5, 0.4));
      box(h, 0.1, 0.006, 0.08, 0, 0.196, 0.01, stdMat(lc.gear, 0.95, 0)); // velcro do topo
      box(h, 0.12, 0.05, 0.006, 0, 0.11, 0.152, stdMat(lc.gear, 0.95, 0)); // bolsa de contrapeso na nuca
    }
    if (head === 'classico') {
      // casco único com aba saliente em toda a volta, jugular e rebite frontal
      shell(0.155, 0.11, 0.095, 0.12, 0.09, hard, 0.27);
      box(h, 0.29, 0.03, 0.016, 0, 0.115, -0.141, hard); // frente
      box(h, 0.33, 0.012, 0.34, 0, 0.068, 0.002, hard); // aba
      for (const sx of [-1, 1]) box(h, 0.01, 0.14, 0.012, sx * 0.12, -0.04, -0.01, stdMat(0x4a3b2a, 0.8, 0)); // jugular de lona
      box(h, 0.016, 0.016, 0.006, 0, 0.13, -0.152, stdMat(0x2a2b2d, 0.4, 0.8)); // rebite
    }
    if (head === 'antidist') {
      // cobertura total (orelhas e nuca), aba sobre a viseira, viseira transparente e dobradiças
      shell(0.16, 0.22, 0.03, 0.22, 0.03, hard, 0.27);
      box(h, 0.29, 0.04, 0.02, 0, 0.12, -0.142, hard); // testa
      const neck = box(h, 0.27, 0.11, 0.024, 0, -0.105, 0.158, hard); // proteção da nuca
      neck.rotation.x = 0.3;
      box(h, 0.3, 0.02, 0.05, 0, 0.098, -0.16, black); // aba sobre a viseira
      box(h, 0.27, 0.18, 0.008, 0, -0.005, -0.168, glass); // viseira
      for (const sx of [-1, 1]) {
        box(h, 0.008, 0.18, 0.03, sx * 0.135, -0.005, -0.152, glass); // laterais da viseira
        cyl(h, 0.022, 0.02, sx * 0.153, 0.07, -0.11, black).rotation.y = Math.PI / 2; // dobradiça
      }
      if (look.swat) {
        const t = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.05), swatMat('S.W.A.T.'));
        t.position.set(0, 0.165, -0.149);
        t.rotation.y = Math.PI; // para a frente (-z)
        h.add(t);
      }
    }
    if (head === 'fleece') {
      box(h, 0.27, 0.07, 0.29, 0, 0.15, 0.02, cloth); // topo do capuz
      for (const sx of [-1, 1]) box(h, 0.035, 0.31, 0.29, sx * 0.135, 0.0, 0.02, cloth);
      box(h, 0.27, 0.32, 0.05, 0, 0.0, 0.15, cloth);
      box(h, 0.27, 0.035, 0.03, 0, 0.115, -0.13, cloth); // borda da abertura
      box(h, 0.25, 0.14, 0.27, 0, -0.09, 0.0, cloth); // gola alta sobre o nariz
      for (const sx of [-1, 1]) {
        box(h, 0.004, 0.09, 0.004, sx * 0.09, -0.13, -0.14, black); // cordão
        box(h, 0.018, 0.026, 0.018, sx * 0.09, -0.18, -0.14, black); // trava
      }
    }
  }

  // Cabelo conforme o estilo escolhido (peças presas à cabeça).
  buildHair(style, m) {
    const h = this.head;
    const cap = (t = 0.07, y = 0.118) => box(h, 0.236, t, 0.256, 0, y, 0.004, m);
    const backPiece = (len = 0.14, y = 0.045) => box(h, 0.236, len, 0.04, 0, y, 0.118, m);
    const sides = (len = 0.1, y = 0.06) => { for (const sx of [-1, 1]) box(h, 0.02, len, 0.17, sx * 0.118, y, 0.03, m); };
    switch (style) {
      case 'raspado':
        box(h, 0.226, 0.026, 0.246, 0, 0.128, 0.002, m);
        box(h, 0.226, 0.1, 0.014, 0, 0.07, 0.122, m);
        break;
      case 'topete':
        cap(); backPiece(); sides();
        box(h, 0.2, 0.075, 0.09, 0, 0.175, -0.085, m, -0.35);
        break;
      case 'cacheado': {
        cap(0.06); backPiece(0.16, 0.04); sides(0.13, 0.05);
        const sph = new THREE.SphereGeometry(0.062, 8, 6);
        for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
          const s = new THREE.Mesh(sph, m);
          s.position.set(ix * 0.085, 0.17 - Math.abs(ix) * 0.02, iz * 0.09 + 0.01);
          h.add(s);
        }
        for (const sx of [-1, 1]) for (const y of [0.09, 0.0]) { const s = new THREE.Mesh(sph, m); s.position.set(sx * 0.13, y, 0.05); h.add(s); }
        for (const x of [-0.07, 0.07]) { const s = new THREE.Mesh(sph, m); s.position.set(x, 0.04, 0.14); h.add(s); }
        break;
      }
      case 'longo':
        cap(); sides(0.3, -0.03);
        box(h, 0.24, 0.4, 0.05, 0, -0.07, 0.128, m);
        box(h, 0.2, 0.03, 0.03, 0, 0.1, -0.125, m); // franja
        break;
      case 'rabo':
        cap(); backPiece(0.12, 0.06); sides(0.08, 0.08);
        box(h, 0.05, 0.05, 0.05, 0, 0.09, 0.16, stdMat(0x2a2c30, 0.6, 0));
        box(h, 0.07, 0.28, 0.07, 0, -0.04, 0.2, m, 0.3);
        break;
      case 'trancas':
        cap(); backPiece(0.1, 0.07); sides(0.09, 0.07);
        for (const sx of [-1, 1]) {
          for (let i = 0; i < 5; i++) box(h, 0.052 - (i % 2) * 0.008, 0.07, 0.052 - (i % 2) * 0.008, sx * 0.105, -0.02 - i * 0.07, 0.07, m);
          box(h, 0.03, 0.03, 0.03, sx * 0.105, -0.37, 0.07, stdMat(0xc0392b, 0.6, 0));
        }
        break;
      case 'coque': {
        cap(); backPiece(0.12, 0.06); sides(0.08, 0.08);
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), m);
        s.position.set(0, 0.16, 0.12);
        h.add(s);
        break;
      }
      default: // curto
        cap(); backPiece(); sides();
        box(h, 0.22, 0.03, 0.03, 0, 0.115, -0.125, m);
    }
  }

  setWeapon(def) {
    if (this.gunDef === def) return;
    this.gunDef = def;
    if (this.gun) this.gunHolder.remove(this.gun.group);
    this.gun = buildGun(def);
    this.gun.group.scale.setScalar(1.15);
    const t = def.model.type;
    this.gun.group.rotation.set(t === 'katana' || t === 'nodachi' ? 0.9 : 0, 0, 0);
    this.gun.group.position.set(t === 'gauntlet' ? -0.1 : 0, 0, t === 'gauntlet' ? 0.1 : 0);
    this.gunHolder.add(this.gun.group);
  }

  swing() { this.swingT = 0; }

  muzzleWorld(out) {
    if (!this.gun) return this.root.getWorldPosition(out);
    return this.gun.muzzle.getWorldPosition(out);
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
      this.body.position.y = e * 0.12;
      return;
    }
    this.deathT = 0;
    this.body.rotation.set(0, 0, 0);
    this.body.position.y = 0;
    const pose = c.pose || null;
    this.gunHolder.visible = !pose;
    if (pose === 'surrender' || pose === 'cuffed' || pose === 'kneel') {
      // rendido: de pé, mãos para o alto · algemado/refém: ajoelhado, mãos para trás
      const kneel = pose !== 'surrender';
      this.poseT = Math.min(1, (this.poseT || 0) + dt * 3);
      const e = this.poseT;
      const hipY = kneel ? lerp(0.85, 0.42, e) : 0.85;
      this.upper.position.y = hipY;
      this.legs.forEach((leg, i) => {
        leg.position.y = hipY;
        leg.scale.y = 1;
        leg.rotation.x = kneel ? lerp(0, i ? 1.45 : 1.25, e) : 0;
      });
      this.upper.rotation.x = kneel ? 0.08 : -0.04;
      this.aim.rotation.x = kneel ? -2.55 : lerp(0, 2.75, e);
      this.aim.rotation.y = 0;
      this.head.rotation.x = kneel ? 0.25 : -0.1;
      return;
    }
    this.poseT = 0;
    const speed = Math.hypot(c.vel.x, c.vel.z);
    const ct = c.crouchT;
    const hipY = lerp(0.85, 0.5, ct);
    this.upper.position.y = hipY;
    this.phase += dt * speed * 2.2;
    const swing = Math.min(1, speed / 4.5) * 0.65;
    this.legs.forEach((leg, i) => {
      leg.position.y = hipY;
      leg.scale.y = hipY / 0.85;
      leg.rotation.x = Math.sin(this.phase + i * Math.PI) * swing + ct * 0.35;
    });
    this.upper.rotation.x = damp(this.upper.rotation.x, ct * 0.18, 10, dt);
    this.aim.rotation.x = this.style === 'civil' ? -1.2 : c.pitch; // civis andam com os braços baixos
    this.aim.rotation.y = 0;
    if (this.swingT !== undefined && this.swingT < 1) {
      this.swingT = Math.min(1, this.swingT + dt / 0.35);
      const k = Math.sin(this.swingT * Math.PI);
      this.aim.rotation.y = (0.9 - this.swingT * 1.8) * k;
      this.aim.rotation.x = c.pitch - 0.6 * k;
    }
    this.head.rotation.x = c.pitch * 0.6;
    this.upper.position.y += Math.abs(Math.sin(this.phase)) * 0.03 * swing;
  }
}
