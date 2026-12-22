// Armas pesadas modeladas por código com o mesmo kit das demais (u = para a frente, y = para
// cima, origem no topo do punho): metralhadora rotativa Ciclone R6, de seis canos, e bazuca (lança-foguetes).
// Partes animadas: out.spinner (feixe de canos que gira) e out.rocket (ogiva visível quando carregada).
import * as THREE from 'three';
import { gunMat as mat, triggerGuard } from './guns.js';

export const HEAVY_TYPES = new Set(['minigun', 'launcher']);

const AXIS_Y = -0.215; // eixo do feixe de canos da minigun: abaixo dos punhos, para segurar no quadril

export function buildHeavy(md, k, out, sub, M) {
  const { steelDark, polyDark, rubber, bore } = M;
  switch (md.type) {
    // ============================================================ Ciclone R6 (id 'm134', modelo 'minigun')
    case 'minigun': {
      const body = mat('gunmetal', md.body);
      const od = mat('polymer', md.accent);
      const steel = mat('steel', 0x34373b);
      // corpo cilíndrico, anel dianteiro e motor elétrico por baixo
      k.tube(0.056, -0.07, 0.17, AXIS_Y, body, { seg: 26 });
      k.tube(0.05, -0.085, -0.07, AXIS_Y, steelDark, { seg: 26 });
      k.disc(0.05, -0.0855, AXIS_Y, steelDark, { back: true, seg: 26 });
      k.tube(0.068, 0.165, 0.2, AXIS_Y, body, { seg: 28 });
      k.tube(0.036, -0.13, 0.09, AXIS_Y - 0.08, body, { seg: 22, x: -0.02 });
      k.disc(0.036, -0.1305, AXIS_Y - 0.08, steelDark, { back: true, x: -0.02, seg: 22 });
      k.disc(0.036, 0.0905, AXIS_Y - 0.08, steelDark, { x: -0.02, seg: 22 });
      for (let i = 0; i < 4; i++) k.tube(0.0375, -0.1 + i * 0.045, -0.092 + i * 0.045, AXIS_Y - 0.08, steel, { seg: 22, x: -0.02 });
      // chassi superior: duas longarinas, travessas e colunas até o corpo
      for (const sx of [-1, 1]) {
        k.box(0.012, 0.02, 0.36, sx * 0.034, -0.128, 0.1, od, { b: 0.002 });
        for (const u of [-0.04, 0.18]) k.box(0.01, 0.05, 0.026, sx * 0.034, -0.155, u, od, { b: 0.002 });
      }
      for (const u of [-0.06, 0.08, 0.27]) k.box(0.07, 0.014, 0.024, 0, -0.128, u, od, { b: 0.002 });
      // punho traseiro, em pé sobre o chassi, com botão de disparo no topo
      k.prof([[-0.05, 0.004], [-0.02, 0.01], [-0.008, -0.012], [-0.02, -0.122], [-0.068, -0.122], [-0.06, -0.05]], 0.038, rubber, { b: 0.008, bs: 2 });
      k.cylY(0.008, 0.01, 0, 0.011, -0.034, mat('polymer', 0xb33a2a), { seg: 14 });
      // alça dianteira atravessada, à esquerda dos canos, onde a mão de apoio se fecha
      for (const x of [-0.238, -0.108]) k.box(0.014, 0.094, 0.018, x, -0.082, 0.24, od, { b: 0.004 });
      k.box(0.28, 0.014, 0.024, -0.105, -0.128, 0.24, od, { b: 0.002 });
      k.cylX(0.0135, 0.144, -0.173, -0.038, 0.24, rubber, { seg: 16 });
      // argolas da bandoleira
      for (const u of [-0.075, 0.275]) k.cylX(0.01, 0.006, 0, -0.114, u, steel, { seg: 12 });
      // boca de alimentação à direita e fita de munição que sobe e vai para as costas
      k.box(0.05, 0.05, 0.07, 0.068, AXIS_Y + 0.012, 0.03, body, { b: 0.005 });
      out.mag = sub((s) => {
        const P = [[0.085, -0.2], [0.135, -0.165], [0.165, -0.12], [0.182, -0.08], [0.19, -0.05]];
        const link = mat('steel', 0x5a5d62);
        const n = 34;
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1);
          // sobe pela lateral e depois recua, descendo de leve até a mochila
          const q = Math.min(1, t / 0.42) * (P.length - 1), j = Math.min(P.length - 2, Math.floor(q)), f = q - j;
          const back = Math.max(0, (t - 0.3) / 0.7);
          const x = P[j][0] + (P[j + 1][0] - P[j][0]) * f, y = P[j][1] + (P[j + 1][1] - P[j][1]) * f + 0.02 * Math.sin(back * Math.PI);
          const ang = Math.atan2(P[j + 1][1] - P[j][1], P[j + 1][0] - P[j][0]) * (1 - back);
          s.box(0.0085, 0.05 - 0.012 * back, 0.07 - 0.03 * back, x, y, 0.03 - 0.4 * back * back, i % 8 === 3 ? polyDark : link, { b: 0.001, rz: ang - Math.PI / 2 * (1 - back) + Math.PI / 2 });
        }
      });
      // feixe de seis canos (gira): cubo traseiro, braçadeiras e bocas
      const pivot = new THREE.Group();
      pivot.position.set(0, AXIS_Y, 0);
      const cluster = sub((s) => {
        s.tube(0.052, 0.2, 0.25, AXIS_Y, steel, { seg: 24 });
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const x = Math.cos(a) * 0.032, y = AXIS_Y + Math.sin(a) * 0.032;
          s.tube(0.0078, 0.25, 0.8, y, steelDark, { seg: 10, x });
          s.disc(0.0042, 0.8005, y, bore, { x, seg: 8 });
        }
        for (const [u, r] of [[0.44, 0.048], [0.6, 0.045], [0.66, 0.045], [0.72, 0.045]]) s.tube(r, u, u + (r > 0.046 ? 0.03 : 0.012), AXIS_Y, body, { seg: 24 });
        s.tube(0.012, 0.25, 0.75, AXIS_Y, steel, { seg: 10 }); // eixo central
      });
      g_reparent(cluster, pivot, AXIS_Y);
      out.group.add(pivot);
      out.spinner = pivot;
      out.sightY = -0.05;
      out.muzzle.position.set(0, AXIS_Y, -0.81);
      out.flashScale = 0.55;
      break;
    }
    // ============================================================ Bazuca (lança-foguetes)
    case 'launcher': {
      const tubeM = mat('polymer', md.body);
      const dark = mat('polymer', md.accent);
      const steel = mat('steel', 0x3a3d40);
      const Y = 0.078;
      // tubo de lançamento, proteção térmica com nervuras e venturi traseiro aberto
      k.tube(0.042, -0.5, 0.42, Y, tubeM, { seg: 26 });
      k.tube(0.0485, -0.14, 0.14, Y, dark, { seg: 26 });
      for (let i = 0; i < 6; i++) k.tube(0.0505, -0.125 + i * 0.05, -0.115 + i * 0.05, Y, mat('rubber', 0x1a1b1c), { seg: 26 });
      k.tube(0.042, -0.62, -0.5, Y, steel, { r2: 0.042, seg: 26 });
      k.tube(0.06, -0.66, -0.6, Y, steel, { r2: 0.044, seg: 26, open: true });
      k.disc(0.036, -0.6, Y, bore, { back: true, seg: 22 });
      k.tube(0.045, 0.4, 0.43, Y, steel, { seg: 26 });
      k.disc(0.036, 0.4305, Y, bore, { seg: 22 });
      // apoio de ombro, punho com guarda-mato e punho dianteiro
      k.box(0.05, 0.03, 0.14, 0, Y - 0.05, -0.3, rubber, { b: 0.008 });
      k.box(0.03, 0.028, 0.07, 0, 0.03, 0.0, dark, { b: 0.004 });
      k.prof([[-0.048, 0.004], [-0.006, -0.008], [-0.018, -0.115], [-0.064, -0.112], [-0.058, -0.045]], 0.036, dark, { b: 0.008, bs: 2 });
      triggerGuard(k, 0.0, 0.065, -0.008, -0.048, tubeM, steelDark);
      k.box(0.03, 0.028, 0.06, 0, 0.032, 0.24, dark, { b: 0.004 });
      k.prof([[0.215, 0.02], [0.262, 0.02], [0.256, -0.08], [0.222, -0.08]], 0.034, dark, { b: 0.008, bs: 2 });
      // alça de mira rebatível com escala de distâncias (lado esquerdo do tubo)
      k.box(0.012, 0.05, 0.03, -0.038, Y + 0.05, 0.16, steelDark, { b: 0.002 });
      k.box(0.03, 0.03, 0.004, -0.038, Y + 0.085, 0.16, steelDark, { b: 0.001 });
      k.box(0.012, 0.03, 0.012, -0.038, Y + 0.06, -0.04, steelDark, { b: 0.002 });
      // ogiva do foguete (some depois do disparo e volta na recarga)
      out.rocket = sub((s) => {
        s.tube(0.03, 0.43, 0.5, Y, mat('polymer', 0x3d4a2c), { seg: 20 });
        s.tube(0.046, 0.5, 0.6, Y, mat('polymer', 0x55602f), { r2: 0.046, seg: 22 });
        s.tube(0.046, 0.6, 0.72, Y, mat('polymer', 0x55602f), { r2: 0.008, seg: 22 });
        s.tube(0.006, 0.72, 0.745, Y, steel, { seg: 10 });
        s.tube(0.0465, 0.53, 0.545, Y, mat('polymer', 0xc8a23c), { seg: 22 }); // faixa de identificação
      });
      out.sightY = Y + 0.085;
      out.sightX = -0.038;
      out.muzzle.position.set(0, Y, -0.45);
      out.flashScale = 0.7;
      break;
    }
    default: break;
  }
}

// move o grupo para dentro de um pivô no eixo (para girar em torno dele)
function g_reparent(grp, pivot, y) {
  grp.removeFromParent();
  grp.position.y -= y;
  pivot.add(grp);
}
