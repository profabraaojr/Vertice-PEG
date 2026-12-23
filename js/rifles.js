// Rifles de precisão adicionais, modelados por código com o mesmo kit das demais armas
// (perfis laterais extrudados, tubos e peças de detalhe). Convenção: u = para a frente,
// y = para cima, origem no topo do punho. Cada modelo devolve as partes animadas (carregador,
// ferrolho ou manopla de manejo, coronha) e a altura do eixo da luneta (sightY).
import { gunMat as mat, railPts, triggerGuard } from './guns.js';

export const RIFLE_TYPES = new Set(['m82', 'svd', 'spectre', 'lr50', 'cometa', 'pipoca', 'jujuba', 'pirueta']);

// luneta genérica: tubo de 30/34 mm, sino da objetiva, ocular, torres e lentes
export function bigScope(k, o) {
  const { u0, u1, y, tube = 0.0155, obj = 0.03, objLen = 0.075, eye = 0.019, x = 0 } = o;
  const body = mat('gunmetal', o.color || 0x1d1f22);
  const grip = mat('rubber', 0x141516);
  const glass = mat('glass', 0x16324a);
  const objStart = u1 - objLen;
  k.tube(tube, u0 + 0.05, objStart - 0.04, y, body, { seg: 24, x });
  k.tube(tube, objStart - 0.04, objStart, y, body, { r2: obj, seg: 28, x });
  k.tube(obj, objStart, u1, y, body, { seg: 28, x });
  k.tube(tube, u0 + 0.015, u0 + 0.05, y, body, { r2: tube, seg: 24, x });
  k.tube(eye, u0 - 0.025, u0 + 0.015, y, body, { r2: tube, seg: 24, x });
  k.tube(eye + 0.0015, u0 - 0.04, u0 - 0.025, y, grip, { seg: 24, x });
  k.disc(obj - 0.003, u1 + 0.0005, y, glass, { x, seg: 28 });
  k.disc(eye - 0.004, u0 - 0.0405, y, glass, { back: true, x, seg: 24 });
  // torres de elevação (topo) e deriva (direita), com anel de ajuste grafado
  const tu = o.turret ?? (u0 + (objStart - u0) * 0.45);
  const tr = o.turretR || 0.013;
  k.cylY(tr, 0.026, x, y + tube + 0.013, tu, body);
  k.cylY(tr + 0.001, 0.008, x, y + tube + 0.03, tu, mat('steel', 0x3a3d42));
  k.cylX(tr, 0.026, x + tube + 0.013, y, tu, body);
  k.cylX(tr + 0.001, 0.008, x + tube + 0.03, y, tu, mat('steel', 0x3a3d42));
  if (o.parallax) k.cylX(0.018, 0.012, x - tube - 0.006, y, tu, body); // roda de paralaxe à esquerda
  if (o.shade) k.tube(obj + 0.001, u1, u1 + o.shade, y, body, { seg: 28, x, open: true }); // parasol
}

// argolas de montagem sobre trilho
export function rings(k, us, y, yRail, w = 0.03) {
  const gm = mat('gunmetal', 0x26282c);
  for (const u of us) {
    k.box(w, y - yRail, 0.02, 0, (y + yRail) / 2 - 0.004, u, gm, { b: 0.002 });
    k.tube(0.0185, u - 0.01, u + 0.01, y, gm, { seg: 20 });
  }
}

// freio de boca retangular com quatro janelas de cada lado
function brake(k, u0, u1, y, h, m, bore) {
  const L = u1 - u0, w = L / 5.2;
  k.prof([[u0, y - h * 0.7], [u0 + 0.012, y - h], [u1, y - h], [u1, y + h], [u0 + 0.012, y + h], [u0, y + h * 0.7]], h * 1.7, m, { b: 0.003, holes: [0, 1, 2, 3].map((i) => { const a = u0 + L * 0.14 + i * w * 1.1; return [[a, y - h * 0.68], [a + w * 0.72, y - h * 0.68], [a + w * 0.9, y + h * 0.68], [a + w * 0.18, y + h * 0.68]]; }) });
  k.disc(h * 0.33, u1 + 0.0035, y, bore);
}
// bipé aberto: pernas em V a partir de u, com sapatas
function bipod(k, u, y, s, m, dark) {
  k.box(0.05, 0.022, 0.034, 0, y, u, dark, { b: 0.003 });
  const len = 0.24 * s, a = 0.42;
  for (const sx of [-1, 1]) {
    const x = sx * (0.02 + Math.sin(a) * len * 0.5), yy = y - Math.cos(a) * len * 0.5;
    k.box(0.013, len, 0.016, x, yy, u, m, { b: 0.003, rz: sx * a });
    k.box(0.017, len * 0.4, 0.02, x - sx * Math.sin(a) * len * 0.22, yy + Math.cos(a) * len * 0.22, u, m, { b: 0.003, rz: sx * a });
    k.box(0.034, 0.007, 0.04, sx * (0.02 + Math.sin(a) * len), y - Math.cos(a) * len, u, dark, { b: 0.002 });
  }
}
// traseira dos 14,5: caixa, apoio de rosto, soleira grossa e monopé com ajuste
function rear(s, o) {
  const { u, uh, y0, y1, body, metal, grip, dark } = o;
  s.prof([[u, y0 - 0.02], [u, y1 - 0.004], [uh, y1], [uh, y0], [u + 0.05, y0 - 0.004]], 0.056, body, { b: 0.005 });
  s.box(0.04, 0.02, uh - u + 0.02, 0, y1 + 0.007, (u + uh) / 2 - 0.004, grip, { b: 0.006 });
  s.box(0.056, 0.175, 0.036, 0, (y0 + y1) / 2 - 0.026, u - 0.018, grip, { b: 0.009 });
  s.prof([[u + 0.004, y0 - 0.02], [u + 0.024, y0 - 0.02], [u + 0.075, y0 - 0.13], [u + 0.055, y0 - 0.14]], 0.022, metal, { b: 0.003 });
  s.prof([[u + 0.05, y0], [u + 0.066, y0], [u + 0.07, y0 - 0.095], [u + 0.054, y0 - 0.095]], 0.026, metal, { b: 0.004 });
  s.box(0.044, 0.009, 0.06, 0, y0 - 0.142, u + 0.072, dark, { b: 0.003 });
}

export function buildRifle(md, k, out, sub, M) {
  const { gunmetal, steelDark, polyDark, rubber, bore } = M;
  switch (md.type) {
    // ============================================================ Locomotiva .50 (id 'm82')
    case 'm82': {
      const recv = mat('gunmetal', md.body);
      const dark = mat('polymer', 0x1b1c1e);
      // caixa inferior (com o poço do carregador à frente do punho)
      k.prof([[-0.14, 0.03], [0.44, 0.03], [0.44, -0.004], [0.2, -0.012], [0.2, -0.03], [0.09, -0.03], [0.09, -0.01], [-0.02, -0.01], [-0.06, -0.006], [-0.14, -0.006]], 0.056, recv, { b: 0.004 });
      // caixa superior com recortes de alívio de peso
      k.prof([[-0.32, 0.03], [-0.32, 0.098], [0.6, 0.098], [0.62, 0.085], [0.62, 0.03]], 0.062, recv, {
        b: 0.004,
        holes: [0, 1, 2, 3].map((i) => { const u = 0.04 + i * 0.12; return [[u, 0.045], [u + 0.08, 0.045], [u + 0.08, 0.075], [u, 0.075]]; }),
      });
      k.box(0.05, 0.03, 0.88, 0, 0.064, 0.15, dark, { b: 0.002 }); // núcleo (visto pelos recortes)
      k.prof(railPts(-0.28, 0.55, 0.098, 0.108), 0.024, gunmetal, { b: 0 });
      for (const u of [-0.25, -0.05, 0.25, 0.5]) for (const sx of [-1, 1]) k.cylX(0.0045, 0.002, sx * 0.032, 0.05, u, steelDark, { seg: 8 });
      // camisa perfurada do cano, cano grosso e freio de boca em ponta de flecha
      k.tube(0.03, 0.62, 0.78, 0.064, recv, { seg: 20 });
      for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) k.box(0.002, 0.018, 0.02, sx * 0.0302, 0.064, 0.645 + i * 0.035, bore, { b: 0 });
      k.tube(0.0175, 0.78, 1.02, 0.064, steelDark, { r2: 0.016, seg: 20 });
      if (md.stockMuzzle) {
      k.fprof([[-0.016, -0.026], [0.016, -0.026], [0.042, 0.0], [0.016, 0.028], [-0.016, 0.028], [-0.042, 0.0]], 1.02, 1.11, recv, { y: 0.064, b: 0.004 });
      for (const sx of [-1, 1]) for (const u of [1.04, 1.075]) k.box(0.012, 0.03, 0.022, sx * 0.034, 0.064, u, bore, { b: 0 });
      k.disc(0.009, 1.111, 0.064, bore);
      }
      // bipé recolhido sob a camisa
      k.box(0.05, 0.016, 0.03, 0, 0.026, 0.66, gunmetal, { b: 0.003 });
      for (const sx of [-1, 1]) {
        k.tube(0.007, 0.36, 0.66, 0.012, steelDark, { x: sx * 0.022, seg: 10 });
        k.box(0.02, 0.012, 0.03, sx * 0.022, 0.012, 0.35, rubber, { b: 0.003 });
      }
      // punho, guarda-mato, carregador de 10 cartuchos
      k.prof([[-0.056, -0.006], [-0.012, -0.012], [-0.022, -0.118], [-0.072, -0.116], [-0.064, -0.05]], 0.036, dark, { b: 0.008, bs: 2 });
      triggerGuard(k, -0.01, 0.07, -0.01, -0.05, recv, steelDark);
      out.mag = sub((s) => {
        s.box(0.046, 0.15, 0.1, 0, -0.1, 0.145, gunmetal, { b: 0.004 });
        for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) s.box(0.002, 0.11, 0.008, sx * 0.0232, -0.1, 0.11 + i * 0.035, steelDark, { b: 0 });
        s.box(0.05, 0.012, 0.106, 0, -0.178, 0.145, polyDark, { b: 0.002 });
      });
      // manopla de manejo (recua a cada disparo: ação semiautomática)
      out.slide = sub((s) => {
        s.box(0.03, 0.012, 0.03, 0.044, 0.07, 0.08, steelDark, { b: 0.002 });
        s.box(0.012, 0.022, 0.02, 0.062, 0.07, 0.08, polyDark, { b: 0.003 });
      });
      // coronha com tubo do amortecedor, apoio de rosto e soleira grossa
      out.stock.push(sub((s) => {
        s.prof([[-0.32, 0.098], [-0.36, 0.105], [-0.52, 0.105], [-0.54, 0.09], [-0.54, -0.07], [-0.5, -0.075], [-0.38, -0.02], [-0.32, -0.006]], 0.05, recv, { b: 0.008, bs: 2, holes: [[[-0.36, 0.07], [-0.47, 0.07], [-0.47, 0.0], [-0.39, 0.02]]] });
        s.prof([[-0.36, 0.105], [-0.37, 0.13], [-0.5, 0.13], [-0.51, 0.105]], 0.04, dark, { b: 0.008, bs: 2 });
        s.box(0.058, 0.17, 0.035, 0, 0.012, -0.56, rubber, { b: 0.008 });
      }));
      if (md.stockOptic) {
      rings(k, [-0.06, 0.18], 0.142, 0.108);
      bigScope(k, { u0: -0.11, u1: 0.32, y: 0.142, obj: 0.029, objLen: 0.075 });
      }
      out.sightY = 0.142;
      out.muzzle.position.set(0, 0.064, -1.12);
      out.flashScale = 0.34;
      break;
    }
    // ============================================================ Telégrafo-63 (id 'svd')
    case 'svd': {
      const wood = mat('wood', 0xc58a52);
      const steel = mat('steel', 0x2c2e31);
      // caixa da culatra estampada e tampa
      k.prof([[-0.12, 0.004], [-0.12, 0.06], [-0.1, 0.066], [0.2, 0.066], [0.205, 0.058], [0.205, 0.006], [0.07, 0.0], [0.05, -0.008], [-0.02, -0.008], [-0.04, 0.0]], 0.042, steel, { b: 0.004 });
      k.prof([[-0.115, 0.066], [-0.108, 0.078], [0.13, 0.078], [0.145, 0.066]], 0.038, gunmetal, { b: 0.006, bs: 2 });
      k.box(0.002, 0.012, 0.09, 0.022, 0.026, 0.02, steelDark, { b: 0.0005, rx: 0.05 }); // seletor
      // guarda-mão de madeira com respiros e tubo de gases
      k.prof([[0.205, 0.006], [0.205, 0.05], [0.42, 0.05], [0.432, 0.04], [0.432, 0.014], [0.41, 0.006]], 0.046, wood, { b: 0.008, bs: 2, holes: [0, 1, 2].map((i) => { const u = 0.24 + i * 0.06; return [[u, 0.02], [u + 0.035, 0.02], [u + 0.035, 0.034], [u, 0.034]]; }) });
      k.prof([[0.205, 0.054], [0.205, 0.074], [0.41, 0.074], [0.42, 0.062], [0.42, 0.054]], 0.038, wood, { b: 0.007, bs: 2 });
      k.tube(0.0095, 0.42, 0.56, 0.064, steel);
      k.box(0.022, 0.04, 0.026, 0, 0.05, 0.56, steel, { b: 0.004 });
      // cano longo e quebra-chamas com fendas
      k.tube(0.009, 0.2, 0.8, 0.034, gunmetal, { r2: 0.0085 });
      if (md.stockMuzzle) {
      k.tube(0.0125, 0.78, 0.85, 0.034, steel, { seg: 16 });
      for (let i = 0; i < 5; i++) k.box(0.0262, 0.004, 0.034, 0, 0.034, 0.815, bore, { b: 0, rz: (i * Math.PI) / 5 });
      k.disc(0.0065, 0.8505, 0.034, bore);
      }
      k.box(0.004, 0.03, 0.012, 0, 0.055, 0.74, steel, { b: 0.001 }); // massa de mira
      // carregador curvo de 10
      out.mag = sub((s) => {
        s.prof([[0.065, 0.0], [0.13, 0.0], [0.145, -0.05], [0.17, -0.1], [0.125, -0.118], [0.1, -0.07], [0.076, -0.03]], 0.026, gunmetal, { b: 0.003 });
        for (let i = 0; i < 4; i++) s.box(0.0272, 0.003, 0.03, 0, -0.02 - i * 0.022, 0.1 + i * 0.012, steelDark, { b: 0, rx: -0.4 });
      });
      triggerGuard(k, -0.012, 0.06, -0.008, -0.048, steel, steelDark);
      // manopla de manejo à direita (semiautomática)
      out.slide = sub((s) => { s.cylX(0.006, 0.026, 0.032, 0.05, 0.11, steelDark); s.sphere(0.008, 0.046, 0.05, 0.11, steelDark); });
      // luneta lateral de chevrons (montada à esquerda), com para-sol e protetor de borracha
      const px = -0.034, py = 0.112;
      if (md.stockOptic) {
      k.box(0.016, 0.05, 0.12, -0.026, 0.07, 0.02, gunmetal, { b: 0.003 }); // trilho lateral e base
      k.box(0.022, 0.034, 0.05, px, 0.09, 0.03, gunmetal, { b: 0.004 });
      bigScope(k, { u0: -0.1, u1: 0.16, y: py, x: px, tube: 0.0135, obj: 0.021, objLen: 0.05, eye: 0.018, turret: 0.03, turretR: 0.012, shade: 0.04 });
      k.tube(0.021, -0.16, -0.14, py, rubber, { x: px, r2: 0.019, seg: 20 }); // protetor de olho
      k.box(0.014, 0.024, 0.026, px - 0.022, py, 0.06, gunmetal, { b: 0.004 }); // compartimento da pilha
      }
      // coronha vazada (punho integrado) com apoio de rosto
      out.stock.push(sub((s) => {
        s.prof([[-0.12, 0.05], [-0.42, 0.06], [-0.44, 0.045], [-0.44, -0.07], [-0.4, -0.075], [-0.2, -0.03], [-0.1, -0.012], [-0.07, -0.11], [-0.03, -0.115], [-0.02, -0.01], [-0.06, 0.0], [-0.12, 0.004]], 0.036, wood, { b: 0.008, bs: 2, holes: [[[-0.15, 0.03], [-0.36, 0.035], [-0.36, -0.03], [-0.22, -0.01], [-0.12, -0.0]]] });
        s.prof([[-0.18, 0.06], [-0.19, 0.085], [-0.33, 0.085], [-0.34, 0.062]], 0.034, mat('wood', 0xa8743f), { b: 0.008, bs: 2 });
        s.box(0.04, 0.13, 0.012, 0, -0.005, -0.446, rubber, { b: 0.004 });
      }));
      out.sightY = py;
      out.sightX = px;
      out.muzzle.position.set(0, 0.034, -0.86);
      out.flashScale = 0.2;
      break;
    }
    // ============================================================ Sépia .338 LM
    case 'spectre': {
      const fde = mat('polymer', md.body);
      const black = mat('polymer', 0x18191b);
      const alu = mat('gunmetal', 0x2b2d30);
      // chassi de alumínio e guarda-mão octogonal com encaixes
      k.prof([[-0.1, 0.004], [-0.1, 0.058], [0.18, 0.058], [0.18, 0.004], [0.06, -0.008], [-0.02, -0.008]], 0.05, fde, { b: 0.006 });
      k.fprof([[-0.02, -0.032], [0.02, -0.032], [0.032, -0.02], [0.032, 0.02], [0.02, 0.032], [-0.02, 0.032], [-0.032, 0.02], [-0.032, -0.02]], 0.18, 0.56, fde, { y: 0.046, b: 0.002 });
      for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) k.box(0.002, 0.012, 0.03, sx * 0.0322, 0.046, 0.22 + i * 0.055, black, { b: 0 });
      k.prof(railPts(-0.08, 0.55, 0.078, 0.086), 0.022, alu, { b: 0 });
      // ação redonda, cano canelado e supressor
      k.tube(0.0195, -0.1, 0.18, 0.058, mat('steel', 0x34373b), { seg: 24 });
      k.tube(0.0125, 0.56, 0.66, 0.046, alu, { seg: 16 });
      k.tube(0.0215, 0.66, 0.9, 0.046, black, { seg: 28 });
      k.tube(0.0225, 0.66, 0.675, 0.046, alu, { seg: 28 });
      k.disc(0.006, 0.9005, 0.046, bore);
      for (let i = 0; i < 5; i++) k.tube(0.0222, 0.7 + i * 0.04, 0.705 + i * 0.04, 0.046, alu, { seg: 28 });
      // punho ergonômico, guarda-mato e carregador AICS
      k.prof([[-0.054, -0.006], [-0.012, -0.012], [-0.02, -0.118], [-0.07, -0.118], [-0.064, -0.05]], 0.034, black, { b: 0.009, bs: 2 });
      triggerGuard(k, -0.008, 0.062, -0.01, -0.048, fde, steelDark);
      out.mag = sub((s) => {
        s.box(0.032, 0.07, 0.085, 0, -0.035, 0.12, black, { b: 0.004 });
        s.box(0.034, 0.008, 0.088, 0, -0.072, 0.12, fde, { b: 0.002 });
      });
      // ferrolho com manopla grande
      out.slide = sub((s) => {
        s.box(0.036, 0.008, 0.008, 0.036, 0.05, -0.065, steelDark, { b: 0.001, rz: -0.35 });
        s.sphere(0.014, 0.055, 0.042, -0.065, black);
        s.tube(0.013, -0.125, -0.1, 0.058, steelDark, { seg: 16 });
      });
      // coronha dobrável regulável com apoio de rosto e monopé
      out.stock.push(sub((s) => {
        s.box(0.03, 0.03, 0.06, 0, 0.04, -0.13, alu, { b: 0.004 });
        s.prof([[-0.16, 0.06], [-0.4, 0.06], [-0.42, 0.045], [-0.42, -0.07], [-0.39, -0.075], [-0.33, -0.02], [-0.2, 0.0], [-0.16, 0.02]], 0.044, fde, { b: 0.007, holes: [[[-0.2, 0.04], [-0.33, 0.04], [-0.33, 0.0], [-0.22, 0.012]]] });
        s.prof([[-0.2, 0.06], [-0.205, 0.088], [-0.34, 0.088], [-0.345, 0.06]], 0.034, black, { b: 0.008, bs: 2 });
        s.box(0.048, 0.13, 0.016, 0, -0.005, -0.428, rubber, { b: 0.004 });
        s.cylY(0.006, 0.13, 0, -0.07, -0.33, alu);
      }));
      if (md.stockOptic) {
      rings(k, [-0.04, 0.14], 0.122, 0.086);
      bigScope(k, { u0: -0.1, u1: 0.29, y: 0.122, obj: 0.028, objLen: 0.07, parallax: true });
      }
      out.sightY = 0.122;
      out.muzzle.position.set(0, 0.046, -0.91);
      out.flashScale = 0.05; // supressor: clarão quase invisível
      break;
    }
    // ============================================================ Farol .50 LR
    case 'lr50': {
      const od = mat('polymer', md.body);
      const black = mat('polymer', 0x161718);
      const steel = mat('steel', 0x2f3236);
      // chassi longo com guarda-mão de tubo largo
      k.prof([[-0.12, 0.004], [-0.12, 0.064], [0.22, 0.064], [0.22, 0.004], [0.07, -0.012], [-0.02, -0.012]], 0.058, od, { b: 0.006 });
      k.fprof([[-0.034, -0.03], [0.034, -0.03], [0.04, -0.02], [0.04, 0.026], [0.034, 0.036], [-0.034, 0.036], [-0.04, 0.026], [-0.04, -0.02]], 0.22, 0.7, od, { y: 0.05, b: 0.003 });
      for (let i = 0; i < 8; i++) for (const sx of [-1, 1]) k.box(0.002, 0.016, 0.034, sx * 0.0402, 0.05, 0.26 + i * 0.054, black, { b: 0 });
      k.prof(railPts(-0.1, 0.68, 0.086, 0.095), 0.026, black, { b: 0 }); // trilho com inclinação de 30 MOA
      // ação maciça, cano muito longo e canelado, freio radial
      k.tube(0.024, -0.12, 0.22, 0.064, steel, { seg: 24 });
      k.tube(0.019, 0.7, 1.22, 0.06, steel, { r2: 0.0165, seg: 20 });
      for (let i = 0; i < 6; i++) k.box(0.002, 0.005, 0.45, Math.cos((i * Math.PI) / 3) * 0.018, 0.06 + Math.sin((i * Math.PI) / 3) * 0.018, 0.96, black, { b: 0, rz: (i * Math.PI) / 3 });
      if (md.stockMuzzle) {
      k.tube(0.028, 1.22, 1.33, 0.06, steel, { seg: 24 });
      for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        k.cylX(0.0045, 0.004, Math.cos(a) * 0.0285, 0.06 + Math.sin(a) * 0.0285, 1.245 + r * 0.03, black, { seg: 6 });
      }
      k.disc(0.01, 1.3305, 0.06, bore);
      }
      // bipé estendido para a frente e punho
      k.box(0.06, 0.018, 0.03, 0, 0.014, 0.66, black, { b: 0.003 });
      for (const sx of [-1, 1]) k.tube(0.008, 0.66, 0.98, 0.014, steel, { x: sx * 0.026, seg: 10 });
      k.prof([[-0.058, -0.006], [-0.012, -0.012], [-0.022, -0.122], [-0.074, -0.12], [-0.066, -0.05]], 0.036, black, { b: 0.009, bs: 2 });
      triggerGuard(k, -0.01, 0.064, -0.012, -0.05, od, steelDark);
      out.mag = sub((s) => {
        s.box(0.05, 0.1, 0.12, 0, -0.06, 0.14, black, { b: 0.004 });
        s.box(0.054, 0.01, 0.124, 0, -0.112, 0.14, od, { b: 0.002 });
      });
      // ferrolho grande (ciclo lento)
      out.slide = sub((s) => {
        s.box(0.044, 0.01, 0.01, 0.042, 0.056, -0.08, steelDark, { b: 0.001, rz: -0.3 });
        s.sphere(0.017, 0.066, 0.048, -0.08, black);
        s.tube(0.016, -0.15, -0.12, 0.064, steelDark, { seg: 18 });
      });
      // coronha com apoio de rosto ajustável e espigão traseiro
      out.stock.push(sub((s) => {
        s.prof([[-0.12, 0.064], [-0.46, 0.07], [-0.48, 0.05], [-0.48, -0.085], [-0.44, -0.09], [-0.36, -0.03], [-0.2, -0.006], [-0.12, 0.004]], 0.05, od, { b: 0.008, holes: [[[-0.18, 0.045], [-0.38, 0.05], [-0.38, 0.0], [-0.22, 0.014]]] });
        s.prof([[-0.2, 0.07], [-0.205, 0.105], [-0.4, 0.105], [-0.405, 0.07]], 0.038, black, { b: 0.008, bs: 2 });
        s.box(0.056, 0.17, 0.022, 0, -0.008, -0.49, rubber, { b: 0.006 });
        s.cylY(0.007, 0.135, 0, -0.1075, -0.4, steel);
        s.cylY(0.012, 0.012, 0, -0.18, -0.4, black);
      }));
      // luneta gigante 6–50× com parasol, nível de bolha e roda de paralaxe
      if (md.stockOptic) {
      rings(k, [-0.06, 0.2], 0.142, 0.095, 0.034);
      bigScope(k, { u0: -0.12, u1: 0.4, y: 0.142, tube: 0.017, obj: 0.034, objLen: 0.09, eye: 0.02, parallax: true, shade: 0.07, turretR: 0.016 });
      k.box(0.008, 0.006, 0.018, -0.024, 0.128, -0.06, mat('glass', 0x2f6a34), { b: 0.002 }); // nível de bolha
      }
      out.sightY = 0.142;
      out.muzzle.position.set(0, 0.06, -1.34);
      out.flashScale = 0.3;
      break;
    }
    // ============================================================ Realejo 14,5
    case 'cometa': {
      const body = mat('polymer', md.body), metal = mat('gunmetal', md.body), grip = mat('rubber', 0x3a4030), dark = mat('gunmetal', 0x222427), steel = mat('steel', 0x303338);
      // caixa inferior com o poço do carregador e caixa superior com três janelas sob o trilho
      k.prof([[-0.25, 0.0], [-0.25, 0.056], [0.313, 0.056], [0.313, -0.027], [0.097, -0.027], [0.085, -0.006], [-0.02, -0.006]], 0.062, body, { b: 0.005 });
      k.prof([[-0.05, 0.05], [-0.047, 0.08], [0.01, 0.115], [0.36, 0.123], [0.407, 0.103], [0.413, 0.037], [0.38, 0.03]], 0.056, metal, { b: 0.004, holes: [[0.02, 0.13], [0.145, 0.25], [0.265, 0.355]].map(([p, q]) => [[p, 0.094], [q, 0.094], [q, 0.109], [p, 0.107]]) });
      k.prof(railPts(0.0, 0.36, 0.115, 0.129), 0.026, dark, { b: 0 });
      k.box(0.002, 0.022, 0.15, 0.0285, 0.073, 0.215, bore, { b: 0 }); // janela de ejeção
      k.tube(0.012, 0.145, 0.29, 0.073, steel, { x: 0.018, seg: 16 });
      for (const u of [-0.2, -0.1, 0.06, 0.3]) for (const sx of [-1, 1]) k.cylX(0.005, 0.003, sx * 0.0315, 0.028, u, steel, { seg: 8 });
      // cano em degraus com luva ventilada
      k.tube(0.033, 0.4, 0.43, 0.079, dark, { seg: 28 }); k.tube(0.027, 0.41, 0.54, 0.079, metal, { seg: 28 });
      k.tube(0.0245, 0.54, 0.68, 0.079, metal, { seg: 24 });
      for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + 0.52; k.box(0.008, 0.004, 0.1, Math.cos(a) * 0.024, 0.079 + Math.sin(a) * 0.024, 0.61, bore, { b: 0, rz: a + Math.PI / 2 }); }
      for (const u of [0.54, 0.67]) k.tube(0.0265, u, u + 0.012, 0.079, metal, { seg: 24 });
      k.tube(0.0205, 0.68, 0.87, 0.079, metal, { seg: 24 }); k.tube(0.014, 0.87, 1.54, 0.079, metal, { r2: 0.0125, seg: 20 });
      brake(k, 1.535, 1.68, 0.079, 0.027, dark, bore);
      // punho dianteiro horizontal, com dedeiras
      k.prof([[0.615, 0.06], [0.66, 0.06], [0.65, -0.018], [0.625, -0.018]], 0.02, metal, { b: 0.002 });
      k.tube(0.0135, 0.465, 0.625, 0, grip, { seg: 16 });
      for (let i = 0; i < 5; i++) k.tube(0.0155, 0.475 + i * 0.03, 0.487 + i * 0.03, 0, grip, { seg: 16 });
      bipod(k, 0.78, 0.055, 0.9, metal, dark);
      // pistola, guarda-mato e carregador grande
      k.prof([[-0.056, -0.006], [-0.012, -0.01], [-0.022, -0.12], [-0.072, -0.118], [-0.064, -0.05]], 0.036, grip, { b: 0.009, bs: 2 });
      triggerGuard(k, -0.01, 0.07, -0.008, -0.05, body, steelDark);
      out.mag = sub((s) => {
        s.prof([[0.135, 0.0], [0.305, 0.0], [0.31, -0.105], [0.13, -0.093]], 0.05, dark, { b: 0.004 });
        for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) s.box(0.002, 0.07, 0.01, sx * 0.0255, -0.062, 0.17 + i * 0.05, steel, { b: 0 });
      });
      out.slide = sub((s) => { s.box(0.036, 0.01, 0.012, 0.045, 0.05, 0.11, steel, { b: 0.001, rz: -0.5 }); s.tube(0.013, 0.09, 0.13, 0.035, grip, { x: 0.066, seg: 16 }); });
      out.stock.push(sub((s) => rear(s, { u: -0.283, uh: -0.113, y0: 0, y1: 0.093, body, metal, grip, dark })));
      if (md.stockOptic) { rings(k, [0.09, 0.22], 0.168, 0.129, 0.034); bigScope(k, { u0: 0.0, u1: 0.38, y: 0.168, tube: 0.017, obj: 0.03, objLen: 0.09, eye: 0.021, parallax: true, turretR: 0.017 }); }
      out.sightY = 0.168; out.muzzle.position.set(0, 0.079, -1.69); out.flashScale = 0.4;
      break;
    }
    // ============================================================ Lamparina 14,5 (tiro único)
    case 'pipoca': {
      const body = mat('polymer', md.body), metal = mat('gunmetal', md.body), grip = mat('rubber', 0x3a4030), dark = mat('gunmetal', 0x1f2124), steel = mat('steel', 0x4a4e54), black = mat('gunmetal', 0x18191b);
      k.prof([[-0.21, 0.0], [-0.21, 0.104], [0.035, 0.104], [0.1, 0.09], [0.1, 0.01], [0.03, -0.008], [-0.03, -0.008]], 0.064, body, { b: 0.005 });
      k.prof([[-0.035, 0.09], [-0.03, 0.13], [-0.01, 0.142], [0.13, 0.142], [0.15, 0.12], [0.15, 0.022], [0.06, 0.022]], 0.07, metal, { b: 0.006 });
      k.prof(railPts(-0.02, 0.14, 0.138, 0.15), 0.026, dark, { b: 0 });
      // culatra: janela por onde entra o cartucho, à direita
      k.box(0.002, 0.034, 0.17, 0.0325, 0.075, -0.115, bore, { b: 0 });
      // anel de travamento e cano em luvas
      k.tube(0.052, 0.11, 0.185, 0.073, metal, { seg: 36 }); k.tube(0.054, 0.125, 0.14, 0.073, metal, { seg: 36 }); k.tube(0.054, 0.158, 0.173, 0.073, metal, { seg: 36 });
      k.tube(0.05, 0.185, 0.215, 0.073, metal, { r2: 0.038, seg: 32 }); k.tube(0.038, 0.215, 0.255, 0.073, metal, { r2: 0.03, seg: 32 });
      k.tube(0.0285, 0.255, 0.43, 0.073, metal, { seg: 28 });
      for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; k.box(0.012, 0.005, 0.125, Math.cos(a) * 0.0275, 0.073 + Math.sin(a) * 0.0275, 0.342, bore, { b: 0, rz: a + Math.PI / 2 }); }
      k.tube(0.031, 0.43, 0.53, 0.073, steel, { seg: 28 }); k.tube(0.02, 0.53, 1.27, 0.073, black, { r2: 0.0175, seg: 24 });
      brake(k, 1.27, 1.5, 0.073, 0.03, black, bore);
      // alça inferior vazada, onde vai a mão de apoio
      k.prof([[0.25, 0.05], [0.44, 0.05], [0.425, -0.028], [0.28, -0.028], [0.255, 0.0]], 0.022, metal, { b: 0.005, holes: [[[0.275, 0.034], [0.418, 0.034], [0.408, -0.008], [0.29, -0.008], [0.275, 0.008]]] });
      bipod(k, 0.46, 0.045, 1.05, metal, dark);
      k.prof([[-0.056, -0.006], [-0.012, -0.01], [-0.022, -0.12], [-0.072, -0.118], [-0.064, -0.05]], 0.036, grip, { b: 0.009, bs: 2 });
      triggerGuard(k, -0.01, 0.07, -0.008, -0.05, body, steelDark);
      out.slide = sub((s) => { s.box(0.036, 0.01, 0.012, 0.047, 0.055, -0.03, steel, { b: 0.001, rz: -0.6 }); s.tube(0.0135, -0.055, -0.005, 0.034, grip, { x: 0.066, seg: 16 }); s.tube(0.015, -0.13, -0.04, 0.075, steel, { x: 0.02, seg: 16 }); });
      out.stock.push(sub((s) => rear(s, { u: -0.247, uh: -0.19, y0: 0, y1: 0.104, body, metal, grip, dark })));
      if (md.stockOptic) { rings(k, [0.0, 0.115], 0.192, 0.15, 0.036); bigScope(k, { u0: -0.09, u1: 0.29, y: 0.192, tube: 0.018, obj: 0.034, objLen: 0.09, eye: 0.022, parallax: true, turretR: 0.018 }); }
      out.sightY = 0.192; out.muzzle.position.set(0, 0.073, -1.51); out.flashScale = 0.42;
      break;
    }
    // ============================================================ Vitrola 12,7 (bullpup)
    case 'jujuba': {
      const body = mat('gunmetal', md.body), dark = mat('polymer', 0x17181a), wood = mat('wood', 0xb8743a), steel = mat('steel', 0x2f3236);
      k.prof([[-0.4, 0.0], [-0.4, 0.045], [-0.15, 0.06], [-0.15, 0.08], [0.21, 0.08], [0.21, 0.014], [0.04, 0.0], [-0.12, -0.004]], 0.05, body, { b: 0.005 });
      k.prof([[-0.09, 0.076], [-0.075, 0.1], [0.145, 0.1], [0.16, 0.076]], 0.03, body, { b: 0.003 }); k.prof(railPts(-0.08, 0.15, 0.098, 0.112), 0.024, dark, { b: 0 });
      k.box(0.002, 0.024, 0.12, 0.0255, 0.056, -0.06, bore, { b: 0 });
      k.tube(0.021, 0.21, 0.535, 0.048, body, { seg: 24 });
      for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) k.cylX(0.007, 0.003, sx * 0.0205, 0.048, 0.26 + i * 0.05, bore, { seg: 12 });
      k.tube(0.0165, 0.535, 0.845, 0.048, steel, { r2: 0.015, seg: 20 });
      if (md.stockMuzzle) brake(k, 0.845, 0.975, 0.048, 0.026, body, bore);
      k.prof([[0.1, 0.02], [0.165, 0.02], [0.152, -0.085], [0.115, -0.085]], 0.032, dark, { b: 0.008, bs: 2 }); // punho dianteiro
      bipod(k, 0.42, 0.028, 0.75, steel, dark);
      k.prof([[-0.056, -0.004], [-0.012, -0.008], [-0.022, -0.118], [-0.072, -0.116], [-0.064, -0.05]], 0.035, dark, { b: 0.008, bs: 2 });
      triggerGuard(k, -0.01, 0.07, -0.004, -0.05, body, steelDark);
      out.mag = sub((s) => { s.prof([[-0.325, 0.004], [-0.155, 0.004], [-0.14, -0.13], [-0.315, -0.14]], 0.044, mat('gunmetal', 0x1c1d20), { b: 0.004 }); for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) s.box(0.002, 0.1, 0.01, sx * 0.0225, -0.066, -0.28 + i * 0.045, steel, { b: 0 }); });
      out.slide = sub((s) => { s.box(0.034, 0.009, 0.009, 0.038, 0.05, -0.1, steel, { b: 0.001, rz: -0.35 }); s.sphere(0.015, 0.058, 0.041, -0.1, dark); });
      out.stock.push(sub((s) => {
        s.prof([[-0.405, 0.04], [-0.405, 0.085], [-0.38, 0.1], [-0.17, 0.092], [-0.155, 0.052]], 0.046, wood, { b: 0.009, bs: 2 });
        s.prof([[-0.44, -0.06], [-0.44, 0.095], [-0.4, 0.095], [-0.4, 0.0], [-0.42, -0.06]], 0.046, body, { b: 0.005 });
        s.box(0.05, 0.16, 0.026, 0, 0.018, -0.455, rubber, { b: 0.007 });
      }));
      if (md.stockOptic) { rings(k, [-0.04, 0.1], 0.156, 0.112, 0.032); bigScope(k, { u0: -0.15, u1: 0.29, y: 0.156, obj: 0.03, objLen: 0.08, shade: 0.03, turretR: 0.015 }); }
      out.sightY = 0.156; out.muzzle.position.set(0, 0.048, -0.985); out.flashScale = 0.34;
      break;
    }
    // ============================================================ Matinê 12,7 (semiautomático)
    case 'pirueta': {
      const body = mat('gunmetal', md.body), dark = mat('polymer', 0x17181a), steel = mat('steel', 0x2f3236);
      k.prof([[-0.12, 0.01], [-0.12, 0.09], [-0.09, 0.112], [0.3, 0.112], [0.34, 0.09], [0.34, 0.012], [0.12, 0.004], [-0.02, 0.0]], 0.054, body, { b: 0.005 });
      k.prof(railPts(-0.06, 0.27, 0.11, 0.124), 0.024, dark, { b: 0 });
      k.box(0.002, 0.026, 0.13, 0.0275, 0.07, 0.17, bore, { b: 0 });
      for (const u of [-0.07, 0.02, 0.3]) for (const sx of [-1, 1]) k.cylX(0.006, 0.003, sx * 0.0275, 0.03, u, steel, { seg: 8 });
      k.fprof([[-0.02, -0.03], [0.02, -0.03], [0.03, -0.02], [0.03, 0.02], [0.02, 0.03], [-0.02, 0.03], [-0.03, 0.02], [-0.03, -0.02]], 0.34, 0.62, body, { y: 0.05, b: 0.002 });
      for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) k.box(0.002, 0.018, 0.026, sx * 0.0302, 0.05, 0.375 + i * 0.042, bore, { b: 0 });
      k.tube(0.0095, 0.62, 0.84, 0.078, steel, { seg: 14 }); // tubo de gases
      k.tube(0.017, 0.62, 1.22, 0.05, steel, { r2: 0.015, seg: 20 }); k.box(0.034, 0.05, 0.03, 0, 0.064, 0.84, body, { b: 0.004 });
      k.box(0.026, 0.034, 0.05, 0, 0.056, 1.12, body, { b: 0.004 }); k.box(0.004, 0.03, 0.012, 0, 0.086, 1.12, steel, { b: 0.001 });
      if (md.stockMuzzle) brake(k, 1.22, 1.37, 0.05, 0.026, body, bore);
      // alça de transporte
      k.prof([[0.4, 0.078], [0.42, 0.122], [0.58, 0.122], [0.6, 0.078], [0.585, 0.078], [0.57, 0.106], [0.43, 0.106], [0.415, 0.078]], 0.018, dark, { b: 0.003 });
      bipod(k, 0.66, 0.03, 0.85, steel, dark);
      k.prof([[-0.056, 0.0], [-0.012, -0.006], [-0.022, -0.118], [-0.072, -0.116], [-0.064, -0.05]], 0.035, dark, { b: 0.008, bs: 2 });
      triggerGuard(k, -0.01, 0.07, 0.0, -0.048, body, steelDark);
      out.mag = sub((s) => { s.prof([[0.165, 0.02], [0.34, 0.02], [0.345, -0.13], [0.175, -0.14]], 0.044, mat('gunmetal', 0x1c1d20), { b: 0.004 }); for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) s.box(0.002, 0.11, 0.01, sx * 0.0225, -0.062, 0.21 + i * 0.045, steel, { b: 0 }); });
      out.slide = sub((s) => { s.cylX(0.007, 0.032, 0.042, 0.072, 0.13, steel); s.sphere(0.01, 0.06, 0.072, 0.13, dark); });
      out.stock.push(sub((s) => {
        s.prof([[-0.12, 0.09], [-0.31, 0.082], [-0.33, 0.07], [-0.33, -0.06], [-0.3, -0.065], [-0.24, 0.0], [-0.12, 0.012]], 0.044, dark, { b: 0.008, bs: 2, holes: [[[-0.15, 0.062], [-0.27, 0.058], [-0.265, 0.024], [-0.16, 0.034]]] });
        s.box(0.05, 0.16, 0.028, 0, 0.01, -0.345, rubber, { b: 0.007 });
      }));
      if (md.stockOptic) { rings(k, [0.02, 0.18], 0.166, 0.124, 0.032); bigScope(k, { u0: -0.09, u1: 0.35, y: 0.166, obj: 0.031, objLen: 0.09, parallax: true, turretR: 0.015 }); }
      out.sightY = 0.166; out.muzzle.position.set(0, 0.05, -1.38); out.flashScale = 0.34;
      break;
    }
    default: break;
  }
}
