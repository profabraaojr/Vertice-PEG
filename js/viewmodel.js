// Arma em primeira pessoa: cena própria sobreposta ao mundo, com mãos e animações procedurais.
import * as THREE from 'three';
import { buildGun, Kit, gunMat, gunEnvironment } from './guns.js';
import { damp, lerp, clamp } from './utils.js';
import { muzzleFlash } from './textures.js';
import { camoTexture } from './profiles.js';
import { Arms, Sleeve, loadGloves, reloadPose, newReload, moveParts } from './arms.js';
import { FistArms } from './manoplas.js';
import { buildHand, handMaterials, mirrorX, sdBox, sdTiltBox, sdUnion } from './hands.js';

const HIP = {
  pistol: [0.08, -0.1, -0.4], revolver: [0.08, -0.1, -0.42], smg: [0.11, -0.17, -0.36],
  ar: [0.11, -0.17, -0.35], ar2: [0.11, -0.175, -0.35], sniper: [0.11, -0.18, -0.35], shotgun: [0.11, -0.17, -0.35],
  katana: [0.17, -0.17, -0.44], nodachi: [0.18, -0.19, -0.46], gauntlet: [0, 0, 0],
  m82: [0.115, -0.19, -0.36], svd: [0.11, -0.175, -0.35], spectre: [0.11, -0.18, -0.35], lr50: [0.115, -0.195, -0.37],
  cometa: [0.12, -0.2, -0.38], pipoca: [0.12, -0.205, -0.38], jujuba: [0.115, -0.19, -0.37], pirueta: [0.115, -0.195, -0.37],
  bullpup: [0.11, -0.17, -0.36], knife: [0.17, -0.17, -0.44], minigun: [0.12, -0.2, -0.36], launcher: [0.13, -0.16, -0.3],
};
// inclinação lateral de repouso (fora da mira). A direção do cano não entra aqui: ela é
// calculada para cada arma de modo que a linha do cano cruze o centro da mira (ver aimAt).
const HIP_ROLL = { pistol: -0.05, revolver: -0.05, smg: -0.16, ar: -0.18, ar2: -0.18, sniper: -0.16, shotgun: -0.18, m82: -0.12, svd: -0.16, spectre: -0.15, lr50: -0.11, cometa: -0.1, pipoca: -0.1, jujuba: -0.12, pirueta: -0.12, minigun: -0.08, launcher: -0.06 };
// Pegada nova (luvas do Blender e braços que dobram): arma grande no canto de baixo, em diagonal,
// com a parte de trás cortada pela borda. l = tela deitada, p = tela em pé.
const rig = (l, la, p, pa, roll = -0.05, lf = 58, pf = 76) => ({ l: { hip: l, ads: la, fov: lf }, p: { hip: p, ads: pa, fov: pf }, roll });
const RIG = {
  ar: rig([0.135, -0.14, -0.16], -0.52, [0.07, -0.15, -0.2], -0.56),
  ar2: rig([0.135, -0.15, -0.17], -0.5, [0.07, -0.16, -0.21], -0.54),
  smg: rig([0.125, -0.14, -0.21], -0.46, [0.065, -0.15, -0.26], -0.5),
  sniper: rig([0.14, -0.175, -0.17], -0.52, [0.075, -0.18, -0.22], -0.56),
  m82: rig([0.15, -0.195, -0.2], -0.56, [0.08, -0.2, -0.26], -0.6),
  svd: rig([0.145, -0.165, -0.17], -0.52, [0.08, -0.175, -0.22], -0.56),
  spectre: rig([0.145, -0.175, -0.18], -0.52, [0.075, -0.18, -0.23], -0.56),
  lr50: rig([0.155, -0.2, -0.2], -0.58, [0.085, -0.205, -0.26], -0.62),
  cometa: rig([0.165, -0.21, -0.24], -0.58, [0.09, -0.215, -0.3], -0.62),
  pipoca: rig([0.17, -0.225, -0.26], -0.58, [0.095, -0.23, -0.32], -0.62),
  jujuba: rig([0.15, -0.19, -0.24], -0.54, [0.08, -0.195, -0.3], -0.58),
  pirueta: rig([0.155, -0.2, -0.22], -0.58, [0.085, -0.205, -0.28], -0.62),
  shotgun: rig([0.135, -0.135, -0.15], -0.5, [0.07, -0.145, -0.2], -0.54),
  minigun: rig([0.17, -0.12, -0.24], -0.24, [0.12, -0.14, -0.3], -0.3, 0),
  launcher: rig([0.15, -0.16, -0.14], -0.42, [0.085, -0.17, -0.18], -0.46, -0.03),
  pistol: rig([0.08, -0.085, -0.3], -0.4, [0.045, -0.1, -0.33], -0.42, -0.04, 52, 68),
  bullpup: rig([0.13, -0.15, -0.27], -0.4, [0.07, -0.16, -0.32], -0.44),
  knife: rig([0.15, -0.13, -0.38], -0.4, [0.085, -0.14, -0.42], -0.42, 0, 52, 68),
  revolver: rig([0.08, -0.095, -0.31], -0.42, [0.045, -0.11, -0.34], -0.44, -0.04, 52, 68),
  gauntlet: rig([0, 0, 0], 0, [0, 0, 0], 0, 0), // cada mão tem pose própria (manoplas.js)
};
const pistolGrip = (t) => t === 'pistol' || t === 'revolver';
const CONVERGE = 9; // distância (m) em que a linha do cano encontra o centro da tela

// Ângulos (rx, ry) que fazem a linha do cano, saindo da posição de repouso, passar por (0, 0, -D).
// Com a ordem de Euler XYZ, a inclinação lateral (rz) não altera a direção do cano.
function aimAt(hip, boreY, boreZ, D) {
  let rx = 0, ry = 0;
  const e = new THREE.Euler();
  const b = new THREE.Vector3();
  for (let i = 0; i < 4; i++) {
    e.set(rx, ry, 0);
    b.set(0, boreY, boreZ).applyEuler(e).add(V(...hip));
    const v = V(0, 0, -D).sub(b).normalize();
    ry = Math.asin(-v.x);
    rx = Math.atan2(v.y, -v.z);
  }
  return [rx, ry];
}
// ---------------------------------------------------------------- mãos e pegada
// Cada arma descreve as superfícies onde as mãos encostam (punho, guarda-mão, bomba, cabo) e a
// pose da palma; os dedos se fecham sozinhos até tocar essas superfícies (ver hands.js).
// Coordenadas no espaço da arma: x = direita, y = cima, z = -u (para trás). A mão de apoio é
// desenhada como mão direita do lado direito e espelhada para a esquerda.
let SLEEVE = null;

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// ponto na superfície a partir de um ponto interno, seguindo uma direção, mais um afastamento
function onSurface(sdf, from, dir, off) {
  const d = V(...dir).normalize();
  const p = V(...from);
  for (let i = 0; i < 400 && sdf(p) < 0; i++) p.addScaledVector(d, 0.0008);
  return p.addScaledVector(d, off).toArray();
}

// punho de pistola inclinado: topo (u, y) e base (u, y), largura e espessura
function gripShape(top, bot, w, t) {
  const cz = -(top[0] + bot[0]) / 2, cy = (top[1] + bot[1]) / 2;
  const len = Math.hypot(top[0] - bot[0], top[1] - bot[1]);
  const ang = -Math.atan2(top[0] - bot[0], top[1] - bot[1]); // inclinação para trás
  const up = [0, Math.cos(ang), Math.sin(ang)];
  return { sdf: sdTiltBox([0, cy, cz], [w / 2, len / 2, t / 2], 0.009, ang), c: [0, cy, cz], up };
}

// mão do gatilho: palma no lado direito e atrás do punho, indicador estendido sobre o gatilho
function triggerPose(g, extra, o = {}) {
  const back = o.back || [0.82, 0, 0.57];
  const at = [g.c[0], g.c[1] + (o.dy ?? 0.008), g.c[2]];
  return {
    center: onSurface(sdUnion(g.sdf, extra), at, back, 0.0135),
    back, thumb: g.up, sdf: sdUnion(g.sdf, extra),
    index: { fixed: o.index || [0.32, 0.42, 0.34], splay: o.splay ?? 0.2 },
    thumbRot: o.thumbRot || [1.2, 0.3, 0], thumbCurl: o.thumbCurl || [1.2, 0.6, 0.3],
    elbow: o.elbow || [0.08, -0.4, 0.4], sleeve: 0.4,
  };
}

// mão de apoio por baixo do guarda-mão (lado direito antes do espelhamento)
function supportPose(sdf, axisY, z, o = {}) {
  const phi = o.phi ?? 0.8; // ângulo a partir de "para baixo"
  const back = [Math.sin(phi), -Math.cos(phi), 0];
  return {
    center: onSurface(sdf, [0, axisY, z], back, 0.0135),
    back, thumb: o.thumb || [0, 0.12, -1], sdf, slide: o.slide ?? 0.016,
    thumbRot: o.thumbRot || [0.3, 1.6, -0.6], thumbCurl: o.thumbCurl || [0.3, 0.25, 0.15],
    elbow: o.elbow || [0.0, -0.3, 0.12], sleeve: 0.38,
  };
}

const GRIPS = {
  pistol() {
    const g = gripShape([-0.04, -0.012], [-0.053, -0.115], 0.028, 0.044);
    const slide = sdBox([0, 0.025, 0.05], [0.0155, 0.032, 0.096], 0.004);
    const wide = (p) => g.sdf(p) - 0.011; // punho mais os dedos da mão do gatilho
    return [
      { pose: { ...triggerPose(g, slide, { thumbRot: [0.75, 1.3, -0.1], index: [0.22, 0.34, 0.3], splay: 0.24, elbow: [0.08, -0.4, 0.42] }), scale: 1 / 1.3 } },
      { mirror: true, pose: { center: onSurface(wide, [0, -0.07, 0.04], [0.78, -0.05, -0.62], 0.0135), back: [0.78, -0.05, -0.62], thumb: [0, 0.6, -0.8], sdf: wide, thumbRot: [0.15, 0.4, 0], thumbCurl: [0.15, 0.12, 0.1], elbow: [0.2, -0.42, 0.4], sleeve: 0.4, scale: 1 / 1.3 } },
    ];
  },
  revolver() {
    const g = gripShape([-0.05, -0.012], [-0.075, -0.125], 0.034, 0.05);
    const frame = sdBox([0, 0.027, 0.01], [0.012, 0.04, 0.056], 0.004);
    const wide = (p) => g.sdf(p) - 0.011;
    return [
      { pose: { ...triggerPose(g, frame, { thumbRot: [0.75, 1.3, -0.1], index: [0.22, 0.38, 0.32], splay: 0.26, elbow: [0.08, -0.4, 0.42] }), scale: 1 / 1.3 } },
      { mirror: true, pose: { center: onSurface(wide, [0, -0.075, 0.06], [0.78, -0.05, -0.62], 0.0135), back: [0.78, -0.05, -0.62], thumb: [0, 0.6, -0.8], sdf: wide, thumbRot: [0.15, 0.4, 0], thumbCurl: [0.15, 0.12, 0.1], elbow: [0.2, -0.42, 0.4], sleeve: 0.4, scale: 1 / 1.3 } },
    ];
  },
  smg() {
    const g = gripShape([-0.028, -0.008], [-0.046, -0.11], 0.032, 0.044);
    const recv = sdBox([0, 0.03, -0.08], [0.021, 0.04, 0.165], 0.004);
    const stub = sdBox([0, -0.024, -0.216], [0.015, 0.03, 0.017], 0.007);
    const sup = sdUnion(stub, recv);
    const sg = { sdf: stub, c: [0, -0.03, -0.216], up: [0, 1, 0] };
    return [
      { pose: triggerPose(g, recv) },
      { mirror: true, pose: { center: onSurface(sup, sg.c, [0.8, 0, 0.6], 0.0135), back: [0.8, 0, 0.6], thumb: [0, 1, -0.15], sdf: sup, thumbRot: [0.55, 1.1, -0.2], thumbCurl: 'wrap', elbow: [0.34, -0.4, 0.18], sleeve: 0.42 } },
    ];
  },
  ar() {
    const g = gripShape([-0.025, -0.008], [-0.054, -0.115], 0.034, 0.044);
    const recv = sdBox([0, 0.03, -0.035], [0.022, 0.039, 0.165], 0.004);
    const hg = sdUnion(sdBox([0, 0.027, -0.325], [0.025, 0.023, 0.12], 0.009), sdBox([0, 0.068, -0.31], [0.02, 0.012, 0.1], 0.008));
    return [{ pose: triggerPose(g, recv) }, { mirror: true, pose: supportPose(hg, 0.03, -0.24) }];
  },
  ar2() {
    const g = gripShape([-0.03, -0.01], [-0.046, -0.11], 0.032, 0.044);
    const recv = sdBox([0, 0.035, -0.03], [0.022, 0.035, 0.16], 0.004);
    const hg = sdBox([0, 0.039, -0.335], [0.023, 0.031, 0.14], 0.012);
    return [{ pose: triggerPose(g, recv) }, { mirror: true, pose: supportPose(hg, 0.039, -0.25) }];
  },
  sniper() {
    const g = gripShape([-0.035, -0.008], [-0.045, -0.118], 0.034, 0.046);
    const recv = sdBox([0, 0.03, 0.0], [0.024, 0.03, 0.12], 0.006);
    const hg = sdUnion(sdBox([0, 0.024, -0.215], [0.025, 0.02, 0.125], 0.008), sdBox([0, 0.056, -0.3], [0.0145, 0.0145, 0.2], 0.012));
    return [{ pose: triggerPose(g, recv) }, { mirror: true, pose: supportPose(hg, 0.026, -0.2) }];
  },
  // rifles adicionais (ver js/rifles.js): punho, caixa da culatra e guarda-mão de cada modelo
  m82() {
    const g = gripShape([-0.034, -0.008], [-0.047, -0.116], 0.036, 0.048);
    const recv = sdBox([0, 0.046, -0.15], [0.031, 0.052, 0.29], 0.004);
    const fore = sdBox([0, 0.047, -0.36], [0.031, 0.051, 0.09], 0.004);
    return [{ pose: triggerPose(g, recv) }, { mirror: true, pose: supportPose(fore, 0.03, -0.34, { phi: 0.75 }) }];
  },
  svd() {
    const g = gripShape([-0.06, -0.01], [-0.05, -0.112], 0.036, 0.042);
    const recv = sdBox([0, 0.03, -0.04], [0.021, 0.037, 0.165], 0.004);
    const hg = sdUnion(sdBox([0, 0.028, -0.318], [0.023, 0.022, 0.113], 0.008), sdBox([0, 0.064, -0.31], [0.019, 0.01, 0.1], 0.008));
    return [{ pose: triggerPose(g, recv) }, { mirror: true, pose: supportPose(hg, 0.03, -0.27) }];
  },
  spectre() {
    const g = gripShape([-0.033, -0.008], [-0.045, -0.118], 0.034, 0.046);
    const recv = sdBox([0, 0.03, -0.04], [0.025, 0.03, 0.14], 0.006);
    const hg = sdBox([0, 0.046, -0.37], [0.032, 0.032, 0.19], 0.01);
    return [{ pose: triggerPose(g, recv) }, { mirror: true, pose: supportPose(hg, 0.046, -0.27) }];
  },
  lr50() {
    const g = gripShape([-0.035, -0.008], [-0.048, -0.121], 0.036, 0.05);
    const recv = sdBox([0, 0.034, -0.05], [0.029, 0.034, 0.17], 0.006);
    const hg = sdBox([0, 0.053, -0.46], [0.04, 0.034, 0.24], 0.01);
    return [{ pose: triggerPose(g, recv) }, { mirror: true, pose: supportPose(hg, 0.05, -0.29) }];
  },
  cometa() { return GRIPS.lr50(); }, pipoca() { return GRIPS.lr50(); }, jujuba() { return GRIPS.m82(); }, pirueta() { return GRIPS.lr50(); },
  // armas pesadas (ver js/heavy.js): punho traseiro e barra de apoio sob os canos; bazuca com a
  // mão de apoio no punho dianteiro, sob o tubo
  minigun() {
    const g = gripShape([-0.029, -0.006], [-0.044, -0.119], 0.038, 0.05);
    const recv = sdBox([0, 0.035, -0.065], [0.055, 0.05, 0.135], 0.01);
    const bar = sdBox([0, -0.04, -0.285], [0.013, 0.013, 0.085], 0.012);
    return [{ pose: triggerPose(g, recv) }, { mirror: true, pose: supportPose(bar, -0.04, -0.29, { phi: 0.7 }) }];
  },
  launcher() {
    const g = gripShape([-0.027, -0.004], [-0.041, -0.114], 0.036, 0.048);
    const recv = sdBox([0, 0.078, -0.0], [0.042, 0.042, 0.2], 0.03);
    const fore = sdUnion(sdTiltBox([0, -0.03, -0.239], [0.017, 0.05, 0.02], 0.008, 0.06), sdBox([0, 0.078, -0.24], [0.042, 0.042, 0.06], 0.03));
    return [{ pose: triggerPose(g, recv) }, { mirror: true, pose: supportPose(fore, -0.02, -0.24, { phi: 0.55 }) }];
  },
  shotgun() {
    const g = gripShape([-0.04, -0.01], [-0.083, -0.114], 0.036, 0.05);
    const recv = sdBox([0, 0.03, -0.06], [0.022, 0.04, 0.15], 0.004);
    const pump = sdUnion(sdBox([0, 0.015, -0.36], [0.025, 0.021, 0.09], 0.01), sdBox([0, 0.052, -0.36], [0.0138, 0.0138, 0.12], 0.012));
    return [{ pose: triggerPose(g, recv) }, { mirror: true, onPump: true, pose: supportPose(pump, 0.015, -0.315) }];
  },
  blade(type) {
    const hl = type === 'nodachi' ? 0.34 : 0.26;
    const u0 = 0.085 - 0.037;
    const hilt = sdBox([0, 0.001, -(u0 - hl / 2)], [0.0135, 0.018, hl / 2], 0.009);
    const fist = (u, mirror) => ({
      mirror, pose: {
        center: onSurface(hilt, [0, 0.001, -u], [0.7, -0.71, 0], 0.0135), back: [0.7, -0.71, 0], thumb: [0, 0.1, -1], sdf: hilt,
        thumbRot: [0.45, 1.5, -0.3], thumbCurl: 'wrap', fingers: { max: [2.1, 2.0, 1.5] },
        elbow: mirror ? [0.3, -0.35, 0.3] : [0.18, -0.4, 0.35], sleeve: 0.4, scale: 1 / 0.85,
      },
    });
    return [fist(u0 - 0.055, false), fist(u0 - hl + 0.06, true)];
  },
};
GRIPS.katana = () => GRIPS.blade('katana');
GRIPS.bullpup = () => GRIPS.smg();
GRIPS.knife = () => GRIPS.blade('knife').slice(0, 1);
GRIPS.nodachi = () => GRIPS.blade('nodachi');

function buildHands(type, gun) {
  const sleeve = SLEEVE || gunMat('polymer', 0x414636);
  const mats = handMaterials(gunEnvironment());
  const main = new THREE.Group();
  let onPump = null;
  for (const h of GRIPS[type]()) {
    const k = new Kit();
    buildHand(k, h.pose, mats, sleeve);
    const g = k.build();
    if (h.mirror) mirrorX(g);
    if (h.onPump && gun.pump) { gun.pump.add(g); onPump = g; } else main.add(g);
  }
  return { main, onPump };
}

export class ViewModel {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.01, 10);
    this.scene.add(this.camera);
    // luz de estúdio: ambiente suave, principal quente e contorno frio vindo de trás
    this.hemi = new THREE.HemisphereLight(0xdfe8f5, 0x6a5a48, 0.55);
    this.scene.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xfff0dc, 1.9);
    this.key.position.set(0.7, 1, 0.5);
    this.scene.add(this.key);
    this.rim = new THREE.DirectionalLight(0xa8c8ff, 1.2);
    this.rim.position.set(-0.8, 0.5, -0.9);
    this.scene.add(this.rim);
    // preenchimento do lado visível da arma, só na pegada nova
    this.fill = new THREE.DirectionalLight(0xffeedd, 0);
    this.fill.position.set(-0.9, 0.55, 0.8);
    this.scene.add(this.fill);
    this.flashLight = new THREE.PointLight(0xffb060, 0, 2.5, 2);
    this.flashLight.position.set(0.1, -0.05, -0.6);
    this.camera.add(this.flashLight);

    this.root = new THREE.Group();
    this.camera.add(this.root);
    this.pivot = new THREE.Group(); // recebe as animações
    this.root.add(this.pivot);

    const flashMat = new THREE.SpriteMaterial({ map: muzzleFlash(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: 0xffd9a0 });
    this.flash = new THREE.Sprite(flashMat);
    this.flash.visible = false;
    this.flashT = 0;

    this.models = new Map();
    this.tall = 0; // 0 = tela deitada, 1 = em pé
    this.rel = newReload();
    this.toCam = new THREE.Matrix4();
    this.gloves = null;
    // sem as luvas novas (rede fora do ar), a arma segue com as mãos antigas
    loadGloves().then((g) => {
      this.gloves = g;
      this.dropModels((e) => RIG[e.type]);
    }).catch((e) => console.warn('Luvas: modelo não carregou', e));
    this.current = null;
    this.def = null;

    this.sway = new THREE.Vector2();
    this.bobPhase = 0;
    this.idle = 0;
    this.kickZ = 0;
    this.kickRot = 0;
    this.kickSide = 0;
    this.slideKick = 0;
    this.switchT = 1;
    this.cycleT = 1;
    this.inspectT = 1;
    this.meleeT = 1;
    this.light = 1;
  }

  // Aplica a camuflagem do perfil às mangas; reconstrói os modelos já criados.
  setLook(look) {
    const key = look ? (look.uniform || look.camo) : '';
    if (this.lookKey === key) return;
    this.lookKey = key;
    if (look && look.uniform === 'swat') {
      // farda da unidade tática (modo história): azul-marinho liso
      SLEEVE = new THREE.MeshStandardMaterial({ color: 0x1c2532, roughness: 0.9, envMap: gunEnvironment(), envMapIntensity: 0.25 });
    } else {
      SLEEVE = look ? new THREE.MeshStandardMaterial({ map: camoTexture(look.camo), roughness: 0.92, envMap: gunEnvironment(), envMapIntensity: 0.25 }) : null;
    }
    this.dropModels(() => true);
  }

  // descarta modelos prontos e refaz o que estiver em uso
  dropModels(which) {
    let redo = false;
    for (const [id, e] of this.models) if (which(e)) {
      if (e === this.current) redo = true;
      e.holder.removeFromParent();
      if (e.sleeves) e.sleeves.sleeves.removeFromParent();
      this.models.delete(id);
    }
    if (redo) { this.current = null; this.setWeapon(this.def, false); }
  }

  setAspect(a) {
    this.camera.aspect = a;
    this.tall = clamp((1.35 - a) / 0.75, 0, 1);
    this.frame();
    this.camera.updateProjectionMatrix();
  }

  // enquadramento da arma atual conforme o formato da tela
  frame() {
    const c = this.current, g = c && c.rig;
    this.camera.fov = g ? lerp(g.l.fov, g.p.fov, this.tall) : 52;
    this.camera.updateProjectionMatrix();
    this.setLight(this.light);
    if (!g) return;
    c.hip = g.l.hip.map((v, i) => lerp(v, g.p.hip[i], this.tall));
    c.ads = lerp(g.l.ads, g.p.ads, this.tall);
    if (!c.fists && c.type !== 'knife') c.aim = aimAt(c.hip, c.gun.muzzle.position.y, c.gun.muzzle.position.z, CONVERGE);
  }

  // Intensidade geral da luz sobre a arma (mapas escuros usam valores menores).
  setLight(f) {
    this.light = f;
    this.hemi.intensity = 0.55 * f;
    this.key.intensity = 1.9 * f;
    // de lado e de perto, a contraluz estouraria no corpo da arma
    this.rim.intensity = (this.current && this.current.rig ? 0 : 1.2) * f;
    this.fill.intensity = this.current && this.current.rig ? 1.5 * f : 0;
  }

  modelFor(def) {
    const id = def.key || def.id;
    if (this.models.has(id)) return this.models.get(id);
    if (!this.scene.environment) this.scene.environment = gunEnvironment();
    const gun = buildGun(def);
    const holder = new THREE.Group();
    holder.add(gun.group);
    const t = def.model.type;
    const pistol = t === 'pistol' || t === 'revolver';
    const blade = t === 'katana' || t === 'nodachi';
    const rig = this.gloves && RIG[t];
    let arms = null, fists = null;
    const sleeveCloth = () => {
      const m = SLEEVE ? SLEEVE.clone() : new THREE.MeshStandardMaterial({ map: camoTexture('mata'), roughness: 0.95 });
      if (m.map) m.color.setScalar(0.55);
      return m;
    };
    if (t === 'gauntlet') {
      const m = sleeveCloth();
      fists = new FistArms(gun, [new Sleeve(m, 11), new Sleeve(m, 23)], m);
    } else if (rig) {
      arms = new Arms(this.gloves, sleeveCloth(), t);
      // de lado e de perto, o metal espelhado ficaria preto: acabamento mais fosco só nesta visão
      const soft = new Map();
      gun.group.traverse((o) => {
        if (!o.isMesh || !o.material.isMeshStandardMaterial || o.material.transparent) return;
        if (!soft.has(o.material)) {
          const m = o.material.clone();
          if (m.metalness > 0.3) { m.metalness *= 0.4; m.color.multiplyScalar(1.4); m.roughness = Math.max(0.68, m.roughness); }
          soft.set(o.material, m);
        }
        o.material = soft.get(o.material);
      });
      holder.add(arms.hand.e, arms.hand.d);
    } else holder.add(buildHands(t, gun).main);
    if (pistol && !rig) holder.scale.setScalar(1.3);
    if (blade) holder.scale.setScalar(0.85);
    holder.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
    const hip = HIP[t] || HIP.ar;
    const sc = holder.scale.y;
    const knife = t === 'knife';
    const aim = blade || knife || t === 'gauntlet' ? [0, 0] : aimAt(hip, gun.muzzle.position.y * sc, gun.muzzle.position.z * sc, CONVERGE);
    const entry = { type: t, rig, arms, holder, gun, hip, aim, roll: rig ? rig.roll : HIP_ROLL[t] || 0, ads: pistol ? -0.46 : t === 'smg' ? -0.5 : -0.6, fists, sleeves: arms || fists };
    this.models.set(id, entry);
    return entry;
  }

  setWeapon(def, animate = true) {
    if (this.current) { this.pivot.remove(this.current.holder); if (this.current.sleeves) this.current.sleeves.sleeves.removeFromParent(); }
    this.def = def;
    this.current = this.modelFor(def);
    this.pivot.add(this.current.holder);
    if (this.current.sleeves) this.root.add(this.current.sleeves.sleeves);
    this.frame();
    this.current.gun.muzzle.add(this.flash);
    const beam = !!def.beam;
    if (beam) this.flash.material.color.setRGB(0.05, 0.7, 6); else this.flash.material.color.setHex(0xffd9a0); // o clarão é laranja: o azul forte o corrige
    this.flashLight.color.setHex(beam ? 0x5fe8ff : 0xffb060);
    this.muzzleIdx = 1;
    this.meleeT = 1;
    this.inspectT = 1;
    this.slideKick = 0;
    this.switchT = animate ? 0 : 1;
    this.cycleT = 1;
  }

  // Posição da boca do cano na tela (coordenadas normalizadas -1..1), para os traçantes saírem
  // exatamente de onde o jogador vê o cano.
  muzzleNDC(out) {
    if (!this.current || !this.root.visible) return null;
    const { gun } = this.current;
    const mz = gun.muzzles ? gun.muzzles[1 - this.muzzleIdx] : gun.muzzle; // manoplas: a mão da vez
    mz.updateWorldMatrix(true, false);
    return mz.getWorldPosition(out).project(this.camera);
  }

  // Golpe de espada: alterna a direção dos cortes leves.
  swing(heavy) {
    this.meleeT = 0;
    this.inspectT = 1;
    this.meleeHeavy = heavy;
    this.meleeDir = heavy ? 1 : -(this.meleeDir || -1);
    this.meleeDur = heavy ? 0.55 : 0.32;
  }

  // Gira a arma diante da câmera para mostrá-la.
  inspect() {
    if (this.inspectT < 1 || this.switchT < 1) return;
    this.inspectT = 0;
  }

  fire(strength = 1) {
    const d = this.def;
    if (!d) return;
    this.inspectT = 1;
    if (d.melee) { this.swing(false); return; }
    const mz = this.current.gun.muzzles;
    if (mz) {
      this.muzzleIdx = 1 - this.muzzleIdx;
      mz[this.muzzleIdx].add(this.flash);
      this.kickSide += (this.muzzleIdx ? -1 : 1) * 0.006;
      this.current.fists.punch(this.muzzleIdx);
    }
    const k = mz ? 0.08 : clamp(d.recoil / 2, 0.35, 2.2) * strength;
    this.kickZ += 0.028 * k;
    this.kickRot += 0.05 * k;
    this.kickSide += (Math.random() - 0.5) * 0.02 * k;
    const quiet = (d.flash ?? 1) < 0.05; // silenciador: sem clarão
    this.flash.visible = !quiet;
    this.flash.material.rotation = Math.random() * Math.PI;
    const t = d.model.type;
    const s = this.current.gun.flashScale ?? (t === 'shotgun' || t === 'sniper' ? 0.2 : 0.13);
    this.flash.scale.setScalar(s * (0.8 + Math.random() * 0.4));
    this.flashT = 0.045;
    this.flashLight.intensity = quiet ? 0 : this.current && this.current.rig ? 1.6 : 6;
    if (t === 'shotgun' || d.action === 'bolt') this.cycleT = 0;
    if (t === 'pistol' || d.action === 'semi') this.slideKick = 1;
  }

  /*
   * s: { speed, sprint, sprintBlend, ads, reload (0..1|null), crouch, mdx, mdy, onGround, scoped, alive, empty }
   */
  update(dt, s) {
    if (!this.current) return;
    this.root.visible = s.alive && !s.scoped;
    const gun = this.current.gun;
    const type = this.def.model.type;
    // clarão
    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0) { this.flash.visible = false; this.flashLight.intensity = 0; }
    }
    // balanço do mouse
    this.sway.x = damp(this.sway.x, clamp(-s.mdx * 0.00035, -0.04, 0.04), 9, dt);
    this.sway.y = damp(this.sway.y, clamp(s.mdy * 0.00035, -0.04, 0.04), 9, dt);
    // passos e respiração
    const moveAmt = s.onGround ? Math.min(1, s.speed / 5) : 0;
    this.bobPhase += dt * (4 + s.speed * 1.5) * (moveAmt > 0.05 ? 1 : 0);
    this.idle += dt;
    const bobAmp = moveAmt * (s.sprint ? 1.8 : 1) * lerp(1, 0.25, s.ads);
    // coice
    this.kickZ = damp(this.kickZ, 0, 14, dt);
    this.kickRot = damp(this.kickRot, 0, 12, dt);
    this.kickSide = damp(this.kickSide, 0, 12, dt);
    this.slideKick = damp(this.slideKick, 0, 22, dt);
    this.switchT = Math.min(1, this.switchT + dt / 0.45);
    this.cycleT = Math.min(1, this.cycleT + dt / (this.def.cycle || 0.7));

    const hip = this.current.hip;
    const adsPos = [-(gun.sightX || 0) * this.current.holder.scale.x, -gun.sightY * this.current.holder.scale.y, this.current.ads];
    const a = type === 'minigun' && this.current.rig ? s.ads * 0.12 : s.ads; // presa ao quadril: não sobe ao rosto
    let px = lerp(hip[0], adsPos[0], a);
    let py = lerp(hip[1], adsPos[1], a);
    let pz = lerp(hip[2], adsPos[2], a);
    const aim = this.current.aim;
    let rx = aim[0] * (1 - a), ry = aim[1] * (1 - a), rz = this.current.roll * (1 - a);

    const breathe = (1 - a * 0.85) * (1 - moveAmt);
    px += this.sway.x + Math.sin(this.bobPhase) * 0.009 * bobAmp + Math.sin(this.idle * 0.9) * 0.0016 * breathe;
    py += this.sway.y - Math.abs(Math.cos(this.bobPhase)) * 0.011 * bobAmp + Math.sin(this.idle * 1.7) * 0.0022 * breathe;
    rz += Math.sin(this.bobPhase) * 0.015 * bobAmp;
    rx += Math.sin(this.idle * 1.7 + 0.6) * 0.004 * breathe;
    pz += this.kickZ;
    rx += this.kickRot;
    ry += this.kickSide;
    if (s.crouch) { py -= 0.01 * (1 - a); rz += 0.04 * (1 - a); }

    // corrida (as manoplas têm a sua)
    const { fists } = this.current;
    const sp = fists ? 0 : s.sprintBlend || 0;
    px += 0.03 * sp; py -= (this.current.rig ? -0.035 : 0.04) * sp;
    rx -= 0.25 * sp; ry += 0.55 * sp; rz += 0.15 * sp;

    // recarga
    const mag = gun.mag;
    const { arms } = this.current;
    const R = arms ? reloadPose(s.reload == null ? 0 : s.reload, this.rel, type, this.cycleT) : null;
    if (arms) {
      if (s.reload != null) this.inspectT = 1;
      const k = R.tilt;
      const d = 1 - this.tall; // deitada, a arma sobe mais para o carregador aparecer
      rz -= 0.42 * k; rx += (0.10 + 0.12 * d) * k + 0.05 * R.knock; ry += 0.2 * k; py += (0.035 + 0.055 * d) * k + 0.012 * R.knock; px -= (0.03 + 0.02 * d) * k; pz -= 0.03 * d * k;
      if (pistolGrip(type)) { rz += 0.2 * k; py += 0.035 * k; px -= 0.02 * k; pz -= 0.05 * k; }
      if (type === 'launcher') { rz += 0.3 * k; const v = this.tall; ry += (0.8 - 0.2 * v) * k; rx -= 0.16 * k; px += (0.12 + 0.13 * v) * k; pz -= (0.2 + 0.3 * v) * k; py -= 0.02 * k; }
      if (type === 'minigun') { rz += 0.36 * k; ry -= 0.1 * k; rx -= 0.1 * k; px -= 0.09 * k; pz -= 0.24 * k; py -= 0.03 * k; }
      if (type === 'bullpup') { rz -= 0.18 * k; ry += 0.3 * k; rx += 0.12 * k; py += 0.09 * k; pz -= 0.2 * k; px -= 0.05 * k; } // carregador atrás: a arma sobe e avança
      if (type === 'shotgun') { rx += 0.12 * k; }
      // ao puxar o ferrolho, a arma avança e gira para a mão aparecer
      const g = R.bolt * (1 - a);
      pz -= 0.2 * g; py += 0.03 * g; px -= 0.05 * g; rz += 0.38 * g; rx += 0.1 * g; ry -= 0.05 * g;
      moveParts(gun, type, R, s.reload != null);
    } else if (fists) {
      if (s.reload != null) this.inspectT = 1;
    } else if (s.reload !== null && s.reload !== undefined) {
      this.inspectT = 1;
      const p = s.reload;
      const e = p < 0.15 ? p / 0.15 : p > 0.85 ? (1 - p) / 0.15 : 1;
      const ee = e * e * (3 - 2 * e);
      rz += 0.55 * ee; rx += -0.35 * ee; py -= 0.05 * ee; px -= 0.02 * ee;
      if (mag) {
        let off = 0;
        if (p > 0.15 && p < 0.45) off = (p - 0.15) / 0.3;
        else if (p >= 0.45 && p < 0.65) off = 1 - (p - 0.45) / 0.2;
        mag.position.y = -off * 0.3;
        mag.visible = off < 0.95;
      }
    } else if (mag) {
      mag.position.y = 0;
      mag.visible = true;
    }

    // ferrolho da pistola: recua a cada disparo e fica aberto com o pente vazio
    if (type === 'pistol' && gun.slide) {
      const open = s.empty && (s.reload == null || (R && R.slideOpen)) ? 0.032 : 0;
      gun.slide.position.z = Math.max(open, this.slideKick * 0.034);
    }
    // semiautomáticos: a manopla de manejo recua com o ferrolho a cada disparo
    if (this.def.action === 'semi' && gun.slide) gun.slide.position.z = this.slideKick * (type === 'm82' || type === 'pirueta' ? 0.09 : 0.06);
    // minigun: o feixe de canos gira conforme a rotação do mecanismo (s.spin de 0 a 1)
    if (gun.spinner) { this.spinA = (this.spinA || 0) + (s.spin || 0) * dt * 55; gun.spinner.rotation.z = this.spinA; }
    if (gun.grenade) gun.grenade.visible = s.gl === undefined || s.gl > 0;
    // bazuca: a ogiva aparece com o tubo carregado
    if (gun.rocket && !(R && s.reload != null)) gun.rocket.visible = !s.empty || (s.reload != null && s.reload > 0.55);
    // ciclo de bombeamento / ferrolho do rifle de precisão
    const c = this.cycleT < 1 ? Math.sin(this.cycleT * Math.PI) : 0;
    if (gun.pump && !arms) gun.pump.position.z = c * 0.085;
    if (!arms && this.def.action === 'bolt' && gun.slide) gun.slide.position.z = c * (type === 'lr50' || type === 'cometa' ? 0.11 : 0.075);
    if (c > 0 && !R?.bolt) { rz += 0.12 * c * (1 - a); rx += 0.06 * c; }

    // inspeção
    if (this.inspectT < 1) {
      if (a > 0.2 || sp > 0.3) this.inspectT = 1;
      else {
        this.inspectT = Math.min(1, this.inspectT + dt / 3.2);
        const p = this.inspectT;
        const e = Math.min(1, p / 0.15, (1 - p) / 0.15);
        const ee = e * e * (3 - 2 * e);
        const w = Math.sin(p * Math.PI * 2);
        px -= 0.1 * ee; py += 0.05 * ee; pz += 0.06 * ee;
        ry += ee * (0.25 + 0.95 * w);
        rz += ee * (-0.35 * w - 0.25);
        rx += ee * 0.22;
      }
    }

    // troca de arma
    const sw = 1 - this.switchT;
    const swe = sw * sw;
    py -= 0.25 * swe; rx -= 0.9 * swe;

    // facas: guarda curta; corte lateral no golpe leve e estocada no pesado
    if (type === 'knife') {
      rx -= 0.62; ry += 0.3; rz += 0.34;
      if (this.meleeT < 1) {
        this.meleeT = Math.min(1, this.meleeT + dt / (this.meleeHeavy ? 0.5 : 0.28));
        const p = this.meleeT, env = p < 0.15 ? p / 0.15 : p > 0.55 ? 1 - (p - 0.55) / 0.45 : 1;
        if (this.meleeHeavy) {
          const back = Math.sin(Math.min(1, p / 0.28) * Math.PI) * 0.09, th = Math.sin(clamp((p - 0.2) / 0.5, 0, 1) * Math.PI);
          pz += back - 0.24 * th; px -= 0.07 * env; py += 0.01 * env; rx -= 0.34 * env; ry += 0.25 * env; rz += 0.12 * env;
        } else {
          let k = clamp((p - 0.06) / 0.38, 0, 1);
          k = k * k * (3 - 2 * k);
          const d = this.meleeDir;
          px += (d > 0 ? 0.03 - 0.3 * k : -0.27 + 0.3 * k) * env; py += 0.05 * env; pz -= 0.13 * Math.sin(k * Math.PI);
          ry += d * (-0.3 + 0.7 * k) * env; rz += d * (-0.6 + 1.3 * k) * env; rx -= 0.25 * env;
        }
      }
    }
    // espadas: postura de guarda e animação de golpe
    else if (this.def.melee) {
      rx += 0.7; ry += 0.4; rz += 1.05;
      if (this.meleeT < 1) {
        this.meleeT = Math.min(1, this.meleeT + dt / this.meleeDur);
        const p = this.meleeT;
        const env = p < 0.12 ? p / 0.12 : p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1;
        if (this.meleeHeavy) {
          const th = Math.sin(Math.min(1, p / 0.6) * Math.PI);
          rx -= 1.0 * env; ry -= 0.3 * env; pz -= 0.32 * th; px -= 0.12 * env; py += 0.08 * env;
        } else {
          let k = Math.min(1, Math.max(0, (p - 0.08) / 0.32));
          k = k * k * (3 - 2 * k);
          const d = this.meleeDir;
          ry += d * (0.9 - 2.1 * k) * env;
          rx += (0.35 - 1.5 * k) * env;
          rz += d * (-0.7 + 1.4 * k) * env;
          px += d * (0.1 - 0.3 * k) * env;
          pz -= 0.1 * env;
        }
      }
    }

    // a coronha é ocultada na mira de precisão para não cobrir a visão
    for (const m of gun.stock) m.visible = a < 0.6;

    this.pivot.position.set(px, py, pz);
    this.pivot.rotation.set(rx, ry, rz);
    if (fists) {
      this.pivot.updateMatrix();
      fists.update(dt, this.pivot.matrix, s, this.tall);
    }
    if (arms) {
      // os ombros ficam no corpo: não acompanham o balanço da arma; na mira, abrem e descem
      const t = this.tall;
      arms.shoulder.e.set(lerp(-0.17, -0.1, t) - 0.08 * a, -0.36 - 0.16 * a, 0.1);
      arms.shoulder.d.set(lerp(0.27, 0.2, t) + 0.05 * a, -0.36 - 0.14 * a, 0.16);
      // na minigun, o cotovelo esquerdo abre para o lado, na altura da alça
      if (type === 'minigun') arms.shoulder.e.set(lerp(-0.42, -0.36, t), -0.3, -0.12);
      this.pivot.updateMatrix();
      this.current.holder.updateMatrix();
      arms.update(this.toCam.multiplyMatrices(this.pivot.matrix, this.current.holder.matrix), R.hand, R.right);
    }
  }
}
