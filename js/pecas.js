// Modelos 3D dos acessórios (miras e dispositivos de boca), montados com o mesmo kit das armas,
// e o ponto do laser no mundo. Sem marcas.
import * as THREE from 'three';
import { gunMat as mat } from './guns.js';
import { bigScope, rings } from './rifles.js';

// Onde cada acessório encaixa. y/u: topo do trilho e centro da mira; front: posição da massa de
// ferro; tip/r: fim do cano nu e grossura da peça; ls: módulo do laser [x, y, u] ('sob' = sob o cano).
export const MOUNT = {
  tempest: { y: 0.084, u: 0.02, front: 0.13, tip: 0.67, r: 0.0135, ls: [0.034, 0.05, 0.36] },
  kestrel: { y: 0.0782, u: 0.045, front: 0.44, tip: 0.635, r: 0.0135, ls: [0, 0.0905, 0.4] },
  albatroz: { y: 0.0815, u: 0.045, front: 0.34, tip: 0.535, r: 0.0135, ls: [0, 0.0935, 0.31] },
  arraia: { tip: 0.335, r: 0.0135, ls: [0.034, 0.03, 0.2] },
  ratel: { y: 0.0715, u: 0.05, front: 0.21, tip: 0.3, r: 0.0135, ls: [0, 0.0835, 0.19] },
  bulldog: { y: 0.071, u: 0.06, tip: 0.672, r: 0.0175, ls: [0.03, 0.03, 0.25] },
  longinus: { y: 0.082, u: 0.05, front: 0.19, tip: 0.728, r: 0.0155, ls: [0.036, 0.03, 0.26] },
  m82: { y: 0.108, u: 0.06, front: 0.53, tip: 1.02, r: 0.024, ls: [0, 0.12, 0.5] },
  svd: { y: 0.079, u: 0.02, front: 0.12, tip: 0.79, r: 0.0135, ls: [0.032, 0.03, 0.34] },
  spectre: { y: 0.086, u: 0.05, front: 0.53, ls: [0, 0.098, 0.5] },
  lr50: { y: 0.095, u: 0.06, front: 0.66, tip: 1.22, r: 0.024, ls: [0, 0.107, 0.62] },
  cometa: { y: 0.129, u: 0.12, front: 0.33, ls: [0, 0.141, 0.34] },
  pipoca: { y: 0.15, u: 0.05, front: 0.13, ls: [0.042, 0.08, 0.09] },
  jujuba: { y: 0.112, u: 0.03, front: 0.14, tip: 0.845, r: 0.022, ls: [0.034, 0.05, 0.16] },
  pirueta: { y: 0.124, u: 0.08, front: 0.26, tip: 1.22, r: 0.022, ls: [0.036, 0.05, 0.3] },
  vp9: { y: 0.055, u: 0.0, slide: true, tip: 0.147, r: 0.0125, ls: [0, -0.024, 0.1] },
  guara: { y: 0.0545, u: -0.004, slide: true, tip: 0.12, r: 0.0125, ls: [0, -0.0165, 0.091] },
  flecha: { tip: 0.17, r: 0.0125, ls: [0, -0.018, 0.122] },
  cobalto: { y: 0.053, u: 0.0, slide: true, tip: 0.156, r: 0.0125, ls: [0, -0.01, 0.112] },
  brasa: { y: 0.071, u: 0.0, tip: 0.238, r: 0.0145, ls: [0, 0.002, 0.16] },
  trovao: { y: 0.067, u: 0.0, tip: 0.227, r: 0.0145, ls: [0, -0.007, 0.13] },
};

const box8 = (hw, hh, c) => [[-hw + c, -hh], [hw - c, -hh], [hw, -hh + c], [hw, hh - c], [hw - c, hh], [-hw + c, hh], [-hw, hh - c], [-hw, -hh + c]];
const glow = (c, p) => mat('glow', c, { power: p });

// base que abraça o trilho, com parafuso lateral
function base(k, y, u, len, w = 0.026) {
  const g = mat('gunmetal', 0x222428);
  k.box(w, 0.009, len, 0, y + 0.0035, u, g, { b: 0.0015 });
  for (const s of [-1, 1]) k.box(0.0045, 0.012, len, s * (w / 2 - 0.001), y - 0.0005, u, g, { b: 0.001 });
  k.cylX(0.0048, 0.006, w / 2 + 0.003, y + 0.003, u - len * 0.2, mat('steel', 0x3a3d42), { seg: 12 });
}

// Devolve a altura da linha de mira.
export function buildOptic(k, kind, m) {
  const g = mat('gunmetal', 0x1f2125), dark = mat('polymer', 0x17181b), steel = mat('steel', 0x3a3d42), rubber = mat('rubber', 0x111214);
  const { y, u } = m;
  switch (kind) {
    case 'ferro': {
      const Y = y + 0.036, ur = u - 0.09, uf = m.front;
      base(k, y, ur, 0.034); base(k, y, uf, 0.03);
      // alça: placa com orifício e abas de proteção
      k.box(0.02, 0.018, 0.012, 0, y + 0.014, ur, g, { b: 0.002 });
      const hole = [];
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; hole.push([Math.cos(a) * 0.0054, Math.sin(a) * 0.0054]); }
      k.fprof(box8(0.0085, 0.0125, 0.004), ur - 0.002, ur + 0.002, g, { y: Y - 0.002, b: 0.0006, holes: [hole.map(([a, b]) => [a, b + 0.002])] });
      for (const s of [-1, 1]) k.prof([[ur - 0.008, y + 0.008], [ur + 0.008, y + 0.008], [ur + 0.006, Y + 0.008], [ur - 0.004, Y + 0.008]], 0.0028, g, { b: 0.0008, x: s * 0.0135 });
      k.cylX(0.0055, 0.034, 0, y + 0.012, ur, steel, { seg: 14 });
      // massa: poste entre orelhas
      k.box(0.016, 0.014, 0.014, 0, y + 0.013, uf, g, { b: 0.002 });
      k.box(0.0022, Y - y - 0.016, 0.003, 0, (Y + y + 0.016) / 2, uf, steel, { b: 0.0003 });
      k.box(0.0023, 0.003, 0.0031, 0, Y - 0.0015, uf, glow(0x7dff6a, 0.8), { b: 0 });
      for (const s of [-1, 1]) k.prof([[uf - 0.007, y + 0.01], [uf + 0.007, y + 0.01], [uf + 0.003, Y + 0.006], [uf - 0.003, Y + 0.006]], 0.0025, g, { b: 0.0007, x: s * 0.0088 });
      k.cylX(0.005, 0.026, 0, y + 0.012, uf, steel, { seg: 14 });
      return Y;
    }
    case 'ponto': {
      const pistol = m.slide, y0 = pistol ? y - 0.002 : y;
      if (!pistol) { base(k, y, u, 0.05); k.box(0.022, 0.012, 0.046, 0, y + 0.012, u, g, { b: 0.0015 }); }
      const b = pistol ? y0 : y + 0.017, Y = b + 0.024, hw = 0.0145;
      k.box(0.027, 0.012, 0.046, 0, b + 0.006, u, g, { b: 0.002 });
      // moldura arredondada em arco, com a janela inclinada para trás
      const arc = (r, h) => { const p = [[-r, 0], [r, 0]]; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; p.push([Math.cos(a) * r, h + Math.sin(a) * r * 0.75]); } return p; };
      k.fprof(arc(hw, 0.017), u + 0.012, u + 0.022, g, { y: b + 0.009, b: 0.0006, holes: [arc(hw - 0.0025, 0.0155).map(([a, c]) => [a, c + 0.002])] });
      for (const s of [-1, 1]) { k.prof([[u - 0.02, b + 0.01], [u + 0.014, b + 0.01], [u + 0.014, b + 0.03]], 0.0028, g, { b: 0.0008, x: s * 0.0128 }); k.cylX(0.0055, 0.003, s * 0.0148, b + 0.007, u - 0.004, steel, { seg: 14 }); }
      k.box(0.0236, 0.024, 0.001, 0, b + 0.0235, u + 0.018, mat('lens', 0x6fc4d8), { b: 0 });
      k.disc(0.0019, u + 0.004, Y, glow(0xff1010, 3), { back: true, seg: 12 });
      return Y;
    }
    case 'holo': {
      const Y = y + 0.042, hw = 0.0245, hh = 0.021;
      base(k, y, u, 0.075);
      k.box(0.036, 0.015, 0.085, 0, y + 0.014, u, dark, { b: 0.003 }); // corpo com pilha e botões
      k.fprof(box8(hw, hh, 0.006), u - 0.03, u + 0.04, g, { y: Y, b: 0.0006, holes: [box8(hw - 0.0045, hh - 0.0045, 0.003)] });
      for (const s of [-1, 1]) { k.box(0.0012, 0.02, 0.03, s * 0.0248, Y - 0.002, u + 0.004, dark, { b: 0 }); k.cylX(0.004, 0.003, s * 0.0185, y + 0.013, u - 0.022, rubber, { seg: 12 }); k.cylX(0.004, 0.003, s * 0.0185, y + 0.013, u - 0.008, rubber, { seg: 12 }); }
      k.box(0.041, 0.034, 0.001, 0, Y, u + 0.03, mat('lens', 0x6fc4d8), { b: 0 });
      // círculo e ponto
      const R = [], r = [];
      for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; R.push([Math.cos(a) * 0.0078, Math.sin(a) * 0.0078]); r.push([Math.cos(a) * 0.0067, Math.sin(a) * 0.0067]); }
      k.fprof(R, u + 0.0, u + 0.0006, glow(0xff1010, 3), { y: Y, b: 0, holes: [r] });
      k.disc(0.0014, u - 0.0005, Y, glow(0xff1010, 3), { back: true, seg: 10 });
      return Y;
    }
    case 'acog': {
      const Y = y + 0.038;
      base(k, y, u, 0.085);
      k.prof([[u - 0.03, y + 0.007], [u + 0.045, y + 0.007], [u + 0.05, Y - 0.012], [u - 0.02, Y - 0.012]], 0.014, g, { b: 0.002 });
      k.tube(0.0165, u - 0.075, u - 0.03, Y, g, { seg: 24 });
      k.tube(0.0175, u - 0.09, u - 0.074, Y, rubber, { seg: 24 });
      for (const q of [-0.055, -0.04]) k.tube(0.0182, u + q, u + q + 0.007, Y, steel, { seg: 24 });
      k.tube(0.0165, u - 0.03, u + 0.04, Y, g, { r2: 0.024, seg: 8 });
      k.tube(0.024, u + 0.04, u + 0.07, Y, g, { r2: 0.025, seg: 8 });
      k.prof([[u - 0.025, Y + 0.013], [u - 0.015, Y + 0.021], [u + 0.068, Y + 0.0285], [u + 0.068, Y + 0.016]], 0.02, g, { b: 0.003 }); // capa superior
      k.prof([[u - 0.01, Y + 0.0205], [u + 0.055, Y + 0.0268], [u + 0.055, Y + 0.0288], [u - 0.01, Y + 0.0225]], 0.005, glow(0xff2a1a, 1.1), { b: 0 }); // fibra óptica
      k.cylY(0.008, 0.012, 0, Y + 0.027, u - 0.022, g, { seg: 16 });
      k.cylX(0.008, 0.012, 0.023, Y, u - 0.022, g, { seg: 16 });
      k.disc(0.02, u + 0.0702, Y, mat('glass', 0x4a2030), { seg: 24 });
      k.disc(0.0135, u - 0.0902, Y, mat('glass', 0x16324a), { back: true, seg: 24 });
      return Y;
    }
    case 'telescopica': {
      const Y = y + 0.042;
      rings(k, [u - 0.05, u + 0.07], Y, y + 0.002);
      bigScope(k, { u0: u - 0.12, u1: u + 0.23, y: Y, obj: 0.028, objLen: 0.07, parallax: true });
      return Y;
    }
    // Lince: tubo de 34 mm, torres baixas e largas, objetiva reta e alavanca de ampliação
    case 'lince': {
      const Y = y + 0.044;
      rings(k, [u - 0.045, u + 0.075], Y, y + 0.002, 0.032);
      bigScope(k, { u0: u - 0.12, u1: u + 0.25, y: Y, tube: 0.017, obj: 0.0285, objLen: 0.085, eye: 0.021, parallax: true, turretR: 0.0175 });
      k.box(0.006, 0.016, 0.008, 0.008, Y + 0.026, u - 0.085, dark, { b: 0.002 });
      return Y;
    }
    // Águia: objetiva longa em cone, tubo grosso, torre de elevação alta com escala, dois botões
    // laterais, anel de ampliação com alavanca e ocular larga
    case 'aguia': {
      const Y = y + 0.047, body = mat('gunmetal', 0x222327), white = mat('polymer', 0xd9d9d4), gold = mat('brass', 0xc09a55);
      const uT = u + 0.02, T = 0.0172;
      rings(k, [u - 0.03, u + 0.075], Y, y + 0.002, 0.032);
      k.tube(T, u - 0.07, u + 0.115, Y, body, { seg: 32 });
      k.tube(T, u + 0.115, u + 0.19, Y, body, { r2: 0.0285, seg: 36 });
      k.tube(0.0285, u + 0.19, u + 0.262, Y, body, { seg: 36 });
      k.tube(0.0289, u + 0.249, u + 0.2505, Y, dark, { seg: 36 }); // emenda do anel frontal
      k.tube(0.0285, u + 0.262, u + 0.268, Y, body, { seg: 36, open: true });
      k.disc(0.0255, u + 0.2625, Y, mat('glass', 0x24443a), { seg: 32 });
      // cubo das torres
      k.tube(T, uT - 0.03, uT - 0.014, Y, body, { r2: 0.0212, seg: 32 });
      k.tube(0.0212, uT - 0.014, uT + 0.014, Y, body, { seg: 32 });
      k.tube(0.0212, uT + 0.014, uT + 0.03, Y, body, { r2: T, seg: 32 });
      // torre serrilhada: base lisa, escala branca e dois anéis de pega. ax: 'y' para cima, ±1 para os lados
      const turret = (ax, r, h) => {
        const cyl = (q, a, b, m2, seg) => { const c = 0.018 + (a + b) / 2; if (ax === 'y') k.cylY(q, b - a, 0, Y + c, uT, m2, { seg }); else k.cylX(q, b - a, ax * c, Y, uT, m2, { seg }); };
        cyl(r * 0.9, 0, h * 0.3, body, 28);
        cyl(r, h * 0.3, h * 0.62, body, 32);
        cyl(r * 1.02, h * 0.62, h * 0.79, dark, 18); cyl(r * 1.02, h * 0.81, h * 0.97, dark, 18);
        cyl(r * 0.94, h * 0.97, h, body, 28);
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * Math.PI * 2, L = i % 5 ? 0.0022 : 0.0042, q = 0.018 + h * 0.32 + L / 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
          if (ax === 'y') k.box(0.0009, L, 0.0009, x, Y + q, uT + z, white, { b: 0 }); else k.box(L, 0.0009, 0.0009, ax * q, Y + x, uT + z, white, { b: 0 });
        }
      };
      turret('y', 0.0165, 0.044); turret(1, 0.0145, 0.034); turret(-1, 0.0152, 0.036);
      k.cylX(0.0062, 0.0012, -0.0545, Y, uT, gold, { seg: 20 });
      // anel de ampliação, alavanca e ocular
      k.tube(T, u - 0.085, u - 0.07, Y, body, { r2: 0.0215, seg: 32 });
      for (let i = 0; i < 4; i++) k.tube(0.0222, u - 0.0885 - i * 0.0055, u - 0.085 - i * 0.0055, Y, dark, { seg: 20 });
      k.tube(0.0214, u - 0.112, u - 0.085, Y, body, { seg: 32 });
      k.box(0.009, 0.01, 0.012, 0, Y + 0.025, u - 0.095, dark, { b: 0.0015 });
      k.cylX(0.0062, 0.0075, 0, Y + 0.036, u - 0.095, dark, { seg: 18 });
      k.tube(0.0212, u - 0.152, u - 0.112, Y, body, { seg: 32 });
      for (let i = 0; i < 6; i++) k.box(0.0009, 0.0009, 0.003, Math.cos(1.1 + i * 0.28) * 0.0214, Y + Math.sin(1.1 + i * 0.28) * 0.0214, u - 0.116, white, { b: 0 });
      k.tube(0.0221, u - 0.163, u - 0.152, Y, rubber, { seg: 32 });
      k.disc(0.0178, u - 0.1632, Y, mat('glass', 0x16324a), { back: true, seg: 28 });
      return Y;
    }
    // Boreal: corpo cor de areia, objetiva de 56 mm com parasol
    case 'boreal': {
      const Y = y + 0.049;
      rings(k, [u - 0.045, u + 0.075], Y, y + 0.002, 0.032);
      bigScope(k, { u0: u - 0.13, u1: u + 0.225, y: Y, tube: 0.017, obj: 0.031, objLen: 0.08, eye: 0.0215, turret: u + 0.015, turretR: 0.0165, parallax: true, shade: 0.055, color: 0x8b7a5c });
      return Y;
    }
    // Cume: luneta de caça esguia, torres baixas
    case 'cume': {
      const Y = y + 0.043;
      rings(k, [u - 0.045, u + 0.065], Y, y + 0.002, 0.026);
      bigScope(k, { u0: u - 0.115, u1: u + 0.2, y: Y, tube: 0.0145, obj: 0.0275, objLen: 0.055, eye: 0.0195, turret: u + 0.01, turretR: 0.0105, color: 0x15161a });
      return Y;
    }
    case 'lpvo': {
      const Y = y + 0.04, tan = mat('gunmetal', 0x8d7350);
      base(k, y, u + 0.01, 0.12);
      for (const q of [-0.03, 0.06]) { k.box(0.018, Y - y - 0.012, 0.022, 0, (Y + y) / 2, u + q, tan, { b: 0.002 }); k.tube(0.0195, u + q - 0.011, u + q + 0.011, Y, tan, { seg: 24 }); }
      k.tube(0.0158, u - 0.08, u + 0.14, Y, tan, { seg: 24 });
      k.tube(0.0158, u + 0.105, u + 0.125, Y, tan, { r2: 0.0195, seg: 24 });
      k.tube(0.0195, u + 0.125, u + 0.165, Y, tan, { seg: 24 });
      k.tube(0.0205, u - 0.135, u - 0.08, Y, tan, { seg: 24 });
      for (let i = 0; i < 5; i++) k.tube(0.0211, u - 0.108 + i * 0.006, u - 0.105 + i * 0.006, Y, dark, { seg: 24 }); // anel de ampliação
      k.cylY(0.0032, 0.018, 0.012, Y + 0.026, u - 0.094, dark, { seg: 10 }); // alavanca
      k.cylY(0.0125, 0.02, 0, Y + 0.024, u + 0.015, dark, { seg: 20 });
      k.cylX(0.0125, 0.02, 0.024, Y, u + 0.015, dark, { seg: 20 });
      k.cylX(0.0125, 0.014, -0.021, Y, u + 0.015, dark, { seg: 20 });
      // tampas abertas
      k.cylY(0.021, 0.004, 0, Y + 0.0195, u + 0.18, dark, { seg: 24 });
      k.cylY(0.0205, 0.004, 0, Y + 0.0205, u - 0.15, dark, { seg: 24 });
      k.disc(0.0165, u + 0.1652, Y, mat('glass', 0x16324a), { seg: 24 });
      k.disc(0.0165, u - 0.1352, Y, mat('glass', 0x16324a), { back: true, seg: 24 });
      return Y;
    }
    case 'termica': {
      const Y = y + 0.044;
      base(k, y, u, 0.08);
      k.box(0.03, 0.014, 0.075, 0, y + 0.013, u, g, { b: 0.003 });
      k.fprof(box8(0.026, 0.0235, 0.006), u - 0.045, u + 0.05, dark, { y: Y, b: 0.003 });
      // janela frontal larga com borda e vidro avermelhado
      k.fprof(box8(0.03, 0.026, 0.004), u + 0.05, u + 0.068, g, { y: Y, b: 0.0008, holes: [box8(0.0245, 0.0205, 0.002)] });
      k.box(0.048, 0.04, 0.001, 0, Y, u + 0.054, mat('glass', 0x7a1420), { b: 0 });
      // teclas no topo e botão lateral
      for (const [a, b] of [[0, 0], [-0.011, 0.009], [0.011, 0.009], [-0.011, -0.012], [0.011, -0.012]]) k.cylY(a ? 0.0048 : 0.0062, 0.004, a, Y + 0.0245, u + b, rubber, { seg: 14 });
      k.cylX(0.0125, 0.012, 0.031, Y - 0.004, u + 0.006, g, { seg: 20 });
      k.cylX(0.0035, 0.014, 0.0315, Y - 0.004, u + 0.006, steel, { seg: 12 });
      // ocular com anel azul
      k.tube(0.0165, u - 0.075, u - 0.045, Y, g, { seg: 24 });
      k.tube(0.017, u - 0.082, u - 0.075, Y, mat('gunmetal', 0x2f7fd0), { seg: 24 });
      k.tube(0.0185, u - 0.105, u - 0.082, Y, rubber, { seg: 24 });
      k.disc(0.0135, u - 0.1052, Y, mat('glass', 0x16324a), { back: true, seg: 24 });
      return Y;
    }
    default: return y + 0.03;
  }
}

// módulo do laser: cilindro com lente verde. Devolve a posição da lente.
export function buildLaser(k, m) {
  const [x, y, u] = m.ls, g = mat('gunmetal', 0x24272a), pistol = !m.front && u < 0.2;
  const r = pistol ? 0.0085 : 0.0105, L = pistol ? 0.05 : 0.085;
  k.box(x ? 0.012 : 0.016, x ? 0.014 : 0.01, L * 0.6, x * 0.72, x ? y : y + (y > 0.06 ? -0.007 : 0.007), u, g, { b: 0.0015 });
  k.tube(r, u - L / 2, u + L / 2, y, g, { x, seg: 20 });
  k.tube(r * 1.18, u + L / 2 - 0.016, u + L / 2, y, mat('rubber', 0x1a1c1e), { x, seg: 12 });
  k.tube(r * 0.8, u - L / 2 - 0.006, u - L / 2, y, mat('steel', 0x3a3d42), { x, seg: 16 });
  if (!pistol) k.cylX(0.0045, 0.008, x + r + 0.002, y, u - 0.008, mat('steel', 0x3a3d42), { seg: 12 });
  k.disc(r * 0.45, u + L / 2 + 0.0005, y, glow(0x35ff4a, 2.6), { x, seg: 14 });
  return [x, y, u + L / 2];
}

// Dispositivo de boca a partir do fim do cano nu. Devolve a nova posição da boca.
export function buildMuzzle(k, kind, m, y, out, sub) {
  const { r, tip } = m, big = r / 0.0135, bore = mat('bore'), black = mat('gunmetal', 0x1c1e21), steel = mat('steel', 0x3a3d42);
  const u0 = tip - 0.004, S = Math.min(1.5, Math.max(0.8, big));
  const col = (L, c = black) => k.tube(r * 0.96, u0, u0 + 0.012 * S, y, c, { seg: 20 }) && L;
  // fendas: caixas escuras embutidas na superfície
  const slot = (a, u, w, l, c = bore, x = 0) => k.box(w, 0.0016, l, Math.cos(a) * r * 1.0 + x, y + Math.sin(a) * r * 1.0, u, c, { b: 0, rz: a - Math.PI / 2 });
  let u1;
  switch (kind) {
    case 'silenciador': {
      const od = mat('gunmetal', m.slide || m.r < 0.013 ? 0x202226 : 0x4a5138), L = (r < 0.013 ? 0.125 : 0.175) * S, R = r * 1.38;
      u1 = u0 + L;
      k.tube(r * 1.05, u0 - 0.008, u0 + 0.01, y, steel, { seg: 24 });
      k.tube(r * 1.1, u0 + 0.006, u0 + 0.018, y, od, { r2: R, seg: 28 });
      k.tube(R, u0 + 0.018, u1 - 0.01, y, od, { seg: 28 });
      k.tube(R, u1 - 0.01, u1, y, od, { r2: R * 0.88, seg: 28 });
      for (const q of [0.022, L - 0.022]) k.tube(R * 1.015, u0 + q, u0 + q + 0.004, y, black, { seg: 28 });
      break;
    }
    case 'freio': {
      u1 = u0 + 0.072 * S; col();
      k.box(r * 1.9, r * 1.75, 0.06 * S, 0, y, u0 + 0.042 * S, mat('gunmetal', 0x2c3440), { b: r * 0.35 });
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.box(0.0014, r * 1.05, 0.009 * S, s * r * 0.95, y, u0 + (0.024 + i * 0.0165) * S, bore, { b: 0, rx: 0.28 });
      break;
    }
    case 'compensador': {
      const c = mat('gunmetal', 0x4a4036);
      u1 = u0 + 0.066 * S; col(0, c);
      k.tube(r * 1.02, u0 + 0.01 * S, u1, y, c, { seg: 24 });
      for (let i = 0; i < 4; i++) for (const s of [-0.45, 0.45]) k.cylY(r * 0.24, r * 0.5, Math.sin(s) * r, y + Math.cos(s) * r * 0.8, u0 + (0.02 + i * 0.0115) * S, bore, { seg: 12 });
      break;
    }
    case 'quebra': {
      u1 = u0 + 0.062 * S; col();
      k.tube(r * 0.98, u0 + 0.01 * S, u1, y, black, { seg: 24 });
      k.tube(r * 1.06, u0 + 0.012 * S, u0 + 0.017 * S, y, black, { seg: 24 });
      for (let i = 0; i < 6; i++) slot((i / 6) * Math.PI * 2, u0 + 0.04 * S, r * 0.42, 0.034 * S);
      break;
    }
    case 'linear': {
      const c = mat('gunmetal', 0x555c66);
      u1 = u0 + 0.074 * S; col(0, c);
      k.tube(r * 1.12, u0 + 0.01 * S, u1, y, c, { seg: 28 });
      for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) k.box(r * 0.5, 0.0016, 0.044 * S, Math.cos(a) * r * 1.11, y + Math.sin(a) * r * 1.11, u0 + 0.042 * S, bore, { b: 0, rz: a - Math.PI / 2 });
      break;
    }
    case 'choque': {
      const c = mat('steel', 0x8a8f96);
      u1 = u0 + 0.075; k.tube(r * 0.98, u0, u0 + 0.02, y, c, { seg: 28 });
      for (let i = 0; i < 4; i++) k.tube(r * 1.0, u0 + 0.003 + i * 0.004, u0 + 0.005 + i * 0.004, y, steel, { seg: 28 });
      k.tube(r * 0.95, u0 + 0.02, u0 + 0.06, y, c, { seg: 28 });
      k.tube(r * 1.06, u0 + 0.06, u1, y, c, { seg: 28 });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.box(0.003, 0.0016, 0.01, Math.cos(a) * r * 1.05, y + Math.sin(a) * r * 1.05, u1 - 0.006, bore, { b: 0, rz: a - Math.PI / 2 }); }
      break;
    }
    case 'mfmd': {
      u1 = u0 + 0.08 * S; col();
      k.fprof(box8(r * 1.0, r * 1.0, r * 0.45), u0 + 0.01 * S, u1, black, { y, b: 0.0015 });
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.prof([[u0 + (0.018 + i * 0.0145) * S, y - r * 0.55], [u0 + (0.026 + i * 0.0145) * S, y - r * 0.55], [u0 + (0.029 + i * 0.0145) * S, y + r * 0.55], [u0 + (0.021 + i * 0.0145) * S, y + r * 0.55]], 0.0014, bore, { b: 0, x: s * r * 1.0 });
      break;
    }
    case 'reforcador': {
      const c = mat('gunmetal', 0x3b5240);
      u1 = u0 + 0.08 * S; k.tube(r * 1.0, u0, u0 + 0.014 * S, y, c, { r2: r * 1.32, seg: 28 });
      k.tube(r * 1.32, u0 + 0.014 * S, u1 - 0.01, y, c, { seg: 28 });
      k.tube(r * 1.32, u1 - 0.01, u1, y, c, { r2: r * 1.1, seg: 28 });
      for (const a of [0, Math.PI / 2, Math.PI]) k.box(r * 0.75, 0.0016, 0.034 * S, Math.cos(a) * r * 1.31, y + Math.sin(a) * r * 1.31, u0 + 0.042 * S, bore, { b: 0, rz: a - Math.PI / 2 });
      break;
    }
    case 'granada': {
      // copo com braçadeira; a granada de haste some depois de lançada
      const brass = mat('brass', 0x8a6b34), wood = mat('wood', 0xb07a45);
      u1 = u0 + 0.075;
      k.box(0.03, 0.034, 0.02, 0, y, u0 + 0.004, steel, { b: 0.003 });
      for (const s of [-1, 1]) k.cylY(0.004, 0.01, s * 0.013, y + 0.018, u0 + 0.004, brass, { seg: 10 });
      k.tube(0.017, u0 + 0.01, u0 + 0.03, y, brass, { r2: 0.029, seg: 28 });
      k.tube(0.029, u0 + 0.03, u1, y, brass, { seg: 28, open: true });
      k.tube(0.0305, u1 - 0.006, u1, y, brass, { seg: 28, open: true });
      out.grenade = sub((s) => {
        s.tube(0.022, u0 + 0.034, u0 + 0.07, y, wood, { seg: 20 });
        s.tube(0.022, u0 + 0.07, u0 + 0.115, y, wood, { r2: 0.007, seg: 20 });
        s.tube(0.006, u0 + 0.112, u0 + 0.21, y, steel, { seg: 12 });
        s.tube(0.0085, u0 + 0.205, u0 + 0.216, y, steel, { seg: 12 });
      });
      k.disc(0.006, u0 + 0.0125, y, bore);
      return u1;
    }
    default: return tip;
  }
  k.disc(r * 0.45, u1 + 0.0006, y, bore);
  return u1;
}

// ponto verde do laser no mundo, no lugar para onde a arma aponta
export class LaserDot {
  constructor(scene) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.18, '#9dffa0'); gr.addColorStop(0.4, 'rgba(40,255,70,0.55)'); gr.addColorStop(1, 'rgba(0,255,40,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    this.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true, toneMapped: false, fog: false }));
    this.s.visible = false;
    this.s.renderOrder = 50;
    this.scene = scene;
    scene.add(this.s);
  }

  show(p, dist, fov) {
    if (!this.s.parent) this.scene.add(this.s);
    this.s.visible = true;
    this.s.position.copy(p);
    this.s.scale.setScalar(Math.max(0.09, dist * 0.032) * Math.min(1, fov / 60)); // continua visível de longe
  }

  hide() { this.s.visible = false; }
}

