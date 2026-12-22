// Pistolas, revólver, facas e fuzis de assalto acrescentados ao arsenal, montados com o mesmo kit
// das demais armas (u = para a frente, y = para cima, origem no topo do punho). Nomes fictícios e
// sem marcas. `model.shape` escolhe o desenho; `model.type` continua dizendo como a arma é segurada
// e animada (pistola, revólver, fuzil, faca).
import * as THREE from 'three';
import { gunMat as mat, railPts, triggerGuard, holoSight } from './guns.js';

export const SHAPES = new Set(['guara', 'flecha', 'cobalto', 'trovao', 'albatroz', 'arraia', 'baioneta', 'moreia']);

// guarda-mato arredondado, com gatilho curvo
function roundGuard(k, u0, u1, yTop, yBot, m, trigM, hook = 0) {
  const outline = (d) => {
    const a0 = u0 + d, a1 = u1 - d, b = yBot + d, r = Math.min((a1 - a0) / 2, 0.02), p = [[a0, yTop - (d ? 0.001 : 0)], [a1 + hook, yTop - (d ? 0.001 : 0)]];
    for (let i = 0; i <= 5; i++) { const t = (i / 5) * Math.PI / 2; p.push([a1 - r + Math.cos(t) * r, b + r - Math.sin(t) * r]); }
    for (let i = 0; i <= 5; i++) { const t = (i / 5) * Math.PI / 2; p.push([a0 + r - Math.sin(t) * r, b + r - Math.cos(t) * r]); }
    return p;
  };
  k.prof(outline(0), 0.011, m, { b: 0.0015, holes: [outline(0.0035)] });
  const u = (u0 + u1) / 2 - 0.007, y = yTop, h = yTop - yBot;
  k.prof([[u, y], [u + 0.008, y], [u + 0.011, y - h * 0.3], [u + 0.0125, y - h * 0.55], [u + 0.017, y - h * 0.76], [u + 0.012, y - h * 0.78], [u + 0.006, y - h * 0.55], [u + 0.003, y - h * 0.3]], 0.0065, trigM, { b: 0.0012 });
}
// ranhuras inclinadas nos dois lados
function serrations(k, u0, n, pitch, y0, y1, lean, x, m, w = 0.0026) {
  for (let i = 0; i < n; i++) for (const sx of [-1, 1]) {
    const u = u0 + i * pitch;
    k.prof([[u, y0], [u + w, y0], [u + w + lean, y1], [u + lean, y1]], 0.0012, m, { b: 0, x: sx * x });
  }
}
const both = (fn) => { for (const sx of [-1, 1]) fn(sx); };
// placa lateral do punho: o mesmo contorno, um pouco à frente da superfície
const panel = (k, pts, x, m, t = 0.004) => both((sx) => k.prof(pts, t, m, { b: 0.0014, x: sx * x }));

export function buildShape(shape, md, k, out, sub, M) {
  const { gunmetal, steelDark, polyDark, rubber, bore } = M;
  const oxide = mat('steel', 0x2b2e34), oxideSoft = mat('gunmetal', 0x1f2125), silver = mat('steel', 0xb9bdc2);
  const white = mat('glow', 0xf2f2f2, { power: 0.9 });
  switch (shape) {
    // ============================================================ Guará .380 (compacta, cão aparente)
    case 'guara': {
      const poly = mat('polymer', 0x1d1e21);
      k.prof([[-0.05, 0.018], [0.112, 0.018], [0.112, 0.003], [0.104, -0.004], [0.066, -0.006], [0.058, -0.011], [-0.002, -0.013], [-0.014, -0.05], [-0.024, -0.108], [-0.074, -0.1], [-0.064, -0.05], [-0.056, -0.018], [-0.066, 0.006]], 0.028, poly, { b: 0.005, bs: 2 });
      k.prof(railPts(0.074, 0.108, -0.001, -0.0065, 0.012), 0.017, poly, { b: 0 });
      // punho: placa lisa atrás, gomos horizontais na frente e dorso estriado
      panel(k, [[-0.05, -0.022], [-0.03, -0.024], [-0.034, -0.062], [-0.056, -0.098], [-0.068, -0.096], [-0.058, -0.05]], 0.0138, poly);
      for (let i = 0; i < 9; i++) { const y = -0.05 - i * 0.0062; k.box(0.0305, 0.0036, 0.021 + i * 0.0009, 0, y, -0.0275 - i * 0.0014, rubber, { b: 0.0012, rx: -0.1 }); }
      for (let i = 0; i < 8; i++) k.box(0.02, 0.0024, 0.004, 0, -0.034 - i * 0.0078, -0.0612 - i * 0.0014, rubber, { b: 0.0006 });
      roundGuard(k, -0.002, 0.066, -0.009, -0.05, poly, steelDark, 0.01);
      both((sx) => k.box(0.004, 0.006, 0.013, sx * 0.0155, 0.009, 0.048, steelDark, { b: 0.0012, rx: 0.9 })); // retém do ferrolho
      k.cylX(0.0052, 0.034, 0, -0.018, 0.002, steelDark, { seg: 14 }); // botão do carregador
      k.cylX(0.0018, 0.0292, 0, 0.002, 0.024, steelDark, { seg: 8 });
      k.prof([[-0.05, 0.026], [-0.066, 0.036], [-0.07, 0.043], [-0.064, 0.046], [-0.046, 0.034]], 0.008, steelDark, { b: 0.0012 }); // cão
      out.slide = sub((s) => {
        // ferrolho em dois níveis: laterais altas e dorso estreito, com a janela aberta em cima
        s.prof([[-0.05, 0.015], [-0.043, 0.047], [0.116, 0.047], [0.119, 0.044], [0.119, 0.015]], 0.0295, oxideSoft, { b: 0.0025 });
        s.prof([[-0.044, 0.045], [-0.04, 0.0545], [0.026, 0.0545], [0.028, 0.046]], 0.022, oxideSoft, { b: 0.0025 });
        s.prof([[0.057, 0.046], [0.059, 0.0545], [0.113, 0.0545], [0.117, 0.046]], 0.022, oxideSoft, { b: 0.0025 });
        s.prof([[0.026, 0.036], [0.026, 0.0525], [0.06, 0.0525], [0.06, 0.036]], 0.0212, silver, { b: 0.003 }); // câmara aparente
        s.box(0.0012, 0.011, 0.034, 0.0148, 0.0405, 0.043, silver, { b: 0 });
        serrations(s, -0.034, 6, 0.0085, 0.029, 0.042, 0.007, 0.0149, bore, 0.0042);
        both((sx) => s.box(0.0014, 0.0022, 0.15, sx * 0.0148, 0.0268, 0.034, gunmetal, { b: 0 })); // friso
        s.prof([[-0.038, 0.054], [-0.036, 0.062], [-0.028, 0.063], [-0.018, 0.054]], 0.02, gunmetal, { b: 0.001 }); // alça
        s.box(0.0036, 0.0045, 0.012, 0, 0.0612, -0.031, bore, { b: 0 });
        s.prof([[0.1, 0.054], [0.112, 0.054], [0.112, 0.0605], [0.107, 0.0605]], 0.004, gunmetal, { b: 0.0006 }); // massa
        both((sx) => s.disc(0.0011, -0.0385, 0.0592, white, { x: sx * 0.0058, back: true, seg: 8 }));
        s.disc(0.0011, 0.0998, 0.0588, white, { back: true, seg: 8 });
        s.tube(0.0068, 0.105, 0.1215, 0.037, silver);
        s.disc(0.0045, 0.1217, 0.037, bore);
        s.tube(0.0034, 0.105, 0.1202, 0.0245, steelDark, { seg: 12 });
      });
      out.mag = sub((s) => {
        s.box(0.021, 0.088, 0.03, 0, -0.064, -0.041, gunmetal, { rx: -0.16 });
        s.prof([[-0.025, -0.108], [-0.077, -0.1], [-0.083, -0.113], [-0.028, -0.124]], 0.03, polyDark, { b: 0.004, bs: 2 }); // base alongada
      });
      out.muzzle.position.set(0, 0.037, -0.124);
      out.sightY = 0.0615;
      break;
    }
    // ============================================================ Flecha .22 (competição, mira de ponto vermelho)
    case 'flecha': {
      const poly = mat('polymer', 0x17181a);
      k.prof([[-0.056, 0.016], [0.146, 0.016], [0.146, -0.002], [0.07, -0.006], [0.062, -0.011], [0.0, -0.013], [-0.01, -0.03], [-0.014, -0.062], [-0.025, -0.118], [-0.074, -0.114], [-0.074, -0.075], [-0.06, -0.034], [-0.07, 0.006]], 0.028, poly, { b: 0.006, bs: 2 });
      k.prof(railPts(0.1, 0.144, 0, -0.0075, 0.012), 0.018, poly, { b: 0 });
      panel(k, [[-0.05, -0.02], [-0.018, -0.026], [-0.02, -0.06], [-0.034, -0.108], [-0.066, -0.106], [-0.064, -0.076]], 0.0138, rubber); // placa texturizada
      k.box(0.031, 0.006, 0.011, 0, -0.02, -0.004, polyDark, { b: 0.0015 }); // botão do carregador
      both((sx) => k.prof([[-0.05, 0.009], [-0.016, 0.0125], [-0.016, 0.0165], [-0.044, 0.0165]], 0.005, silver, { b: 0.001, x: sx * 0.0155 })); // trava
      triggerGuard(k, -0.002, 0.066, -0.01, -0.052, poly, steelDark);
      both((sx) => k.box(0.0012, 0.01, 0.045, sx * 0.0142, 0.007, 0.096, polyDark, { b: 0 }));
      // suporte da mira: preso à armação, não recua com o ferrolho
      k.box(0.024, 0.006, 0.076, 0, 0.0575, 0.056, gunmetal, { b: 0.0015 });
      both((sx) => k.box(0.004, 0.034, 0.02, sx * 0.0165, 0.042, 0.028, gunmetal, { b: 0.001 }));
      k.box(0.026, 0.016, 0.046, 0, 0.068, 0.05, gunmetal, { b: 0.002 });
      k.cylX(0.006, 0.031, 0, 0.069, 0.034, steelDark, { seg: 18 }); // botão de brilho
      const hw = 0.0165, y0 = 0.075, y1 = 0.108;
      k.fprof([[-hw, y0], [hw, y0], [hw, y1 - 0.008], [hw - 0.006, y1], [-hw + 0.006, y1], [-hw, y1 - 0.008]], 0.05, 0.072, gunmetal, { b: 0.001, holes: [[[-hw + 0.003, y0 + 0.002], [hw - 0.003, y0 + 0.002], [hw - 0.003, y1 - 0.009], [hw - 0.0075, y1 - 0.003], [-hw + 0.0075, y1 - 0.003], [-hw + 0.003, y1 - 0.009]]] });
      both((sx) => k.prof([[0.03, 0.075], [0.052, 0.075], [0.052, 0.094]], 0.003, gunmetal, { b: 0.0008, x: sx * 0.015 }));
      k.box(0.026, 0.027, 0.001, 0, 0.0915, 0.066, mat('lens', 0xff9a7a), { b: 0 });
      k.disc(0.0016, 0.054, 0.0915, mat('glow', 0xff2020, { power: 2.4 }), { back: true, seg: 10 });
      // cano com rosca, fixo
      k.tube(0.0068, 0.05, 0.182, 0.037, gunmetal);
      if (md.stockMuzzle) {
      k.tube(0.0094, 0.17, 0.188, 0.037, steelDark, { seg: 20 });
      k.disc(0.0034, 0.1883, 0.037, bore);
      }
      out.slide = sub((s) => {
        // ferrolho aliviado: alto atrás, rebaixado no meio e alto de novo na frente
        s.prof([[-0.055, 0.013], [-0.05, 0.052], [0.024, 0.052], [0.02, 0.034], [0.026, 0.029], [0.122, 0.031], [0.137, 0.05], [0.162, 0.05], [0.165, 0.046], [0.165, 0.004], [0.148, 0.004], [0.148, 0.013]], 0.03, oxideSoft, { b: 0.0025 });
        serrations(s, -0.044, 6, 0.0088, 0.021, 0.046, 0.009, 0.0151, bore, 0.0036);
        serrations(s, 0.134, 4, 0.0066, 0.022, 0.04, 0.007, 0.0151, bore, 0.0026);
        s.box(0.0185, 0.007, 0.018, 0, 0.0545, -0.038, gunmetal, { b: 0.0012 });
        s.box(0.004, 0.008, 0.009, 0, 0.053, 0.155, gunmetal, { b: 0.0008 });
      });
      out.mag = sub((s) => {
        s.box(0.021, 0.095, 0.03, 0, -0.066, -0.04, gunmetal, { rx: -0.16 });
        s.prof([[-0.022, -0.116], [-0.076, -0.111], [-0.079, -0.126], [-0.024, -0.129]], 0.033, polyDark, { b: 0.004, bs: 2 });
      });
      out.muzzle.position.set(0, 0.037, -0.19);
      out.sightY = 0.0915;
      break;
    }
    // ============================================================ Cobalto 9 (armação de aço, placas azuis)
    case 'cobalto': {
      const blue = mat('checker', 0x2f6f92), frame = mat('gunmetal', 0x1c1e22);
      k.prof([[-0.06, 0.012], [-0.044, 0.02], [0.15, 0.02], [0.153, 0.012], [0.15, 0.001], [0.07, -0.002], [0.062, -0.01], [0.0, -0.013], [-0.013, -0.05], [-0.028, -0.118], [-0.075, -0.112], [-0.062, -0.05], [-0.058, -0.018], [-0.082, 0.0], [-0.08, 0.007]], 0.025, frame, { b: 0.004, bs: 2 }); // com cauda de castor
      panel(k, [[-0.052, -0.012], [-0.02, -0.018], [-0.026, -0.052], [-0.038, -0.108], [-0.07, -0.103], [-0.058, -0.05]], 0.0135, blue, 0.006);
      both((sx) => k.cylX(0.0036, 0.0015, sx * 0.0167, -0.064, -0.044, silver, { seg: 12 }));
      for (let i = 0; i < 11; i++) k.box(0.019, 0.0024, 0.004, 0, -0.034 - i * 0.0072, -0.0095 - i * 0.0016, frame, { b: 0.0005 }); // frente do punho estriada
      roundGuard(k, -0.004, 0.064, -0.01, -0.052, frame, oxide, 0.004);
      k.cylX(0.005, 0.03, 0, -0.022, -0.004, steelDark, { seg: 14 });
      both((sx) => { // trava com ponto vermelho e retém do ferrolho
        k.prof([[-0.052, 0.012], [-0.022, 0.0125], [-0.022, 0.018], [-0.05, 0.021]], 0.005, oxide, { b: 0.0012, x: sx * 0.0145 });
        k.cylX(0.0017, 0.001, sx * 0.0133, 0.0165, -0.014, mat('glow', 0xff2a1e, { power: 1 }), { seg: 10 });
        k.prof([[0.012, 0.007], [0.044, 0.008], [0.044, 0.014], [0.02, 0.0145]], 0.004, oxide, { b: 0.001, x: sx * 0.0138 });
      });
      k.prof([[-0.05, 0.026], [-0.068, 0.036], [-0.076, 0.046], [-0.068, 0.049], [-0.048, 0.036]], 0.008, oxide, { b: 0.0012, holes: [[[-0.069, 0.041], [-0.064, 0.038], [-0.062, 0.042], [-0.067, 0.045]]] }); // cão vazado
      out.slide = sub((s) => {
        s.prof([[-0.05, 0.017], [-0.05, 0.046], [-0.044, 0.053], [0.146, 0.053], [0.152, 0.047], [0.152, 0.024], [0.146, 0.017]], 0.0245, oxide, { b: 0.004, bs: 2 });
        serrations(s, -0.042, 7, 0.0062, 0.03, 0.045, 0.004, 0.0124, bore, 0.0026);
        serrations(s, 0.1, 6, 0.0062, 0.03, 0.045, 0.004, 0.0124, bore, 0.0026);
        s.box(0.0012, 0.011, 0.034, 0.0123, 0.043, 0.036, silver, { b: 0 }); // janela
        s.box(0.012, 0.0012, 0.034, 0.005, 0.0532, 0.036, silver, { b: 0 });
        s.box(0.008, 0.0016, 0.1, 0, 0.0535, 0.09, gunmetal, { b: 0 }); // dorso fosco
        s.prof([[-0.052, 0.052], [-0.05, 0.061], [-0.034, 0.061], [-0.026, 0.053]], 0.02, gunmetal, { b: 0.001 }); // alça regulável
        s.box(0.0036, 0.0042, 0.016, 0, 0.0602, -0.043, bore, { b: 0 });
        s.prof([[0.122, 0.053], [0.142, 0.053], [0.142, 0.0605], [0.136, 0.0605]], 0.0036, gunmetal, { b: 0.0005 });
        s.tube(0.0013, 0.128, 0.141, 0.0596, mat('glow', 0xff3020, { power: 1.6 }), { seg: 8 }); // fibra óptica
        s.tube(0.0072, 0.13, 0.157, 0.038, silver);
        s.disc(0.0046, 0.1572, 0.038, bore);
        s.tube(0.0036, 0.13, 0.1535, 0.0255, silver, { seg: 12 });
      });
      out.mag = sub((s) => {
        s.box(0.02, 0.095, 0.03, 0, -0.068, -0.045, gunmetal, { rx: -0.2 });
        s.prof([[-0.022, -0.112], [-0.079, -0.106], [-0.085, -0.13], [-0.028, -0.138]], 0.032, oxideSoft, { b: 0.004, bs: 2 }); // base de competição
      });
      out.muzzle.position.set(0, 0.038, -0.16);
      out.sightY = 0.0608;
      break;
    }
    // ============================================================ Trovão .357 (revólver de sete tiros)
    case 'trovao': {
      const body = mat('gunmetal', 0x34373c), dark = mat('steel', 0x1c1e22);
      // cano pesado de faces planas, compensador e trilho
      k.prof([[0.045, 0.012], [0.045, 0.062], [0.05, 0.067], [0.222, 0.067], [0.226, 0.063], [0.226, 0.026], [0.216, 0.012]], 0.026, body, { b: 0.005, bs: 1 });
      k.prof([[0.05, 0.004], [0.05, 0.016], [0.21, 0.016], [0.2, 0.004]], 0.016, body, { b: 0.004 });
      k.prof(railPts(0.075, 0.165, 0.066, 0.0735, 0.0125), 0.017, body, { b: 0 });
      k.prof([[0.168, 0.066], [0.17, 0.0715], [0.222, 0.0715], [0.224, 0.066]], 0.011, body, { b: 0.001 });
      for (let i = 0; i < 4; i++) both((sx) => k.box(0.0012, 0.004, 0.0065, sx * 0.0131, 0.0565, 0.186 + i * 0.0092, bore, { b: 0, rx: 0.5 }));
      k.tube(0.0082, 0.2, 0.2275, 0.046, silver);
      k.disc(0.0052, 0.2277, 0.046, bore);
      k.prof([[0.196, 0.071], [0.222, 0.071], [0.218, 0.0815], [0.213, 0.0815]], 0.0042, dark, { b: 0.0005 });
      k.box(0.0044, 0.0045, 0.004, 0, 0.0785, 0.2115, mat('glow', 0xff4a20, { power: 1.1 }), { b: 0 });
      // armação com a janela do tambor
      k.prof([[-0.066, 0.0], [-0.066, 0.048], [-0.05, 0.067], [0.05, 0.067], [0.05, 0.0605], [-0.022, 0.0605], [-0.022, 0.002], [0.05, 0.002], [0.05, -0.006], [0.012, -0.013], [-0.044, -0.013]], 0.022, body, { b: 0.0035 });
      k.box(0.02, 0.006, 0.018, 0, 0.069, -0.044, dark, { b: 0.001 }); // alça regulável
      both((sx) => k.box(0.006, 0.007, 0.006, sx * 0.0068, 0.0745, -0.05, dark, { b: 0.0008 }));
      k.prof([[-0.06, 0.046], [-0.074, 0.056], [-0.084, 0.069], [-0.076, 0.071], [-0.066, 0.062], [-0.052, 0.058]], 0.009, dark, { b: 0.0014 }); // cão
      k.box(0.004, 0.009, 0.015, -0.0125, 0.03, -0.044, dark, { b: 0.0012 }); // trava do tambor
      roundGuard(k, -0.014, 0.046, -0.01, -0.05, body, dark, 0.002);
      k.tube(0.0042, 0.045, 0.12, 0.0235, dark, { seg: 12 });
      out.mag = sub((s) => {
        s.tube(0.0295, -0.0205, 0.0435, 0.031, dark, { seg: 28 });
        s.tube(0.0298, -0.0205, -0.016, 0.031, gunmetal, { seg: 28 });
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2 + 0.45, b = a + Math.PI / 7;
          s.tube(0.0068, 0.004, 0.0438, 0.031 + Math.sin(b) * 0.0285, body, { x: Math.cos(b) * 0.0285, seg: 12 }); // caneluras
          s.disc(0.0052, 0.0437, 0.031 + Math.sin(a) * 0.0195, bore, { x: Math.cos(a) * 0.0195, seg: 12 });
          s.disc(0.0055, -0.0207, 0.031 + Math.sin(a) * 0.0195, mat('brass', 0xc09a48), { x: Math.cos(a) * 0.0195, back: true, seg: 12 });
        }
      });
      out.rounds = 7;
      // cabo de borracha com gomos para os dedos
      k.prof([[-0.058, 0.004], [-0.044, -0.008], [-0.012, -0.013], [-0.02, -0.03], [-0.015, -0.04], [-0.026, -0.054], [-0.023, -0.066], [-0.036, -0.08], [-0.034, -0.092], [-0.046, -0.106], [-0.05, -0.128], [-0.098, -0.124], [-0.1, -0.1], [-0.086, -0.05], [-0.076, -0.012]], 0.033, rubber, { b: 0.009, bs: 2 });
      out.muzzle.position.set(0, 0.046, -0.23);
      out.sightY = 0.0795;
      break;
    }
    // ============================================================ Albatroz 5,56 (fuzil modular)
    case 'albatroz': {
      const tan = mat('gunmetal', 0x9a8562), poly = mat('polymer', 0x8f7b5a), dark = polyDark;
      // caixa superior inteiriça, com o trilho corrido
      k.prof([[-0.12, 0.022], [-0.12, 0.074], [0.36, 0.074], [0.36, 0.022]], 0.04, tan, { b: 0.006, bs: 1 });
      k.prof([[0.17, 0.004], [0.165, 0.024], [0.36, 0.024], [0.36, 0.004]], 0.034, tan, { b: 0.006 });
      k.prof(railPts(-0.115, 0.36, 0.0735, 0.0815), 0.02, gunmetal, { b: 0 });
      k.prof(railPts(0.19, 0.355, 0.005, -0.003), 0.02, gunmetal, { b: 0 });
      both((sx) => { // trilhos laterais, parafusos e fendas
        for (let i = 0; i < 9; i++) k.box(0.006, 0.016, 0.0065, sx * 0.0215, 0.038, 0.255 + i * 0.0115, gunmetal, { b: 0.0006 });
        k.box(0.004, 0.012, 0.106, sx * 0.0205, 0.038, 0.301, gunmetal, { b: 0 });
        for (const u of [0.18, 0.215, 0.245]) k.cylX(0.0032, 0.002, sx * 0.0202, 0.055, u, steelDark, { seg: 10 });
        for (let i = 0; i < 3; i++) k.box(0.0012, 0.008, 0.02, sx * 0.0203, 0.0615, 0.275 + i * 0.03, bore, { b: 0 });
      });
      k.box(0.0014, 0.015, 0.062, 0.0201, 0.05, 0.068, steelDark, { b: 0 }); // janela de ejeção
      k.prof([[0.008, 0.042], [0.02, 0.058], [0.034, 0.058], [0.034, 0.042]], 0.008, tan, { b: 0.0012, x: 0.022 });
      k.box(0.0012, 0.0055, 0.14, -0.0203, 0.058, 0.1, bore, { b: 0 }); // trilho da alavanca
      out.slide = sub((s) => { s.cylX(0.0055, 0.03, -0.034, 0.058, 0.155, steelDark, { seg: 12 }); s.cylX(0.0075, 0.012, -0.046, 0.058, 0.155, dark, { seg: 12 }); });
      // caixa inferior de polímero, com o alojamento do carregador
      k.prof([[-0.12, 0.024], [-0.112, -0.002], [-0.05, -0.012], [0.032, -0.012], [0.034, -0.04], [0.106, -0.044], [0.118, 0.0], [0.17, 0.006], [0.17, 0.024]], 0.036, poly, { b: 0.005, bs: 2 });
      k.box(0.038, 0.026, 0.048, 0, -0.018, 0.071, poly, { b: 0.004 });
      both((sx) => { k.box(0.003, 0.007, 0.024, sx * 0.0192, 0.009, -0.028, dark, { b: 0.001, rx: -0.4 }); k.cylX(0.0045, 0.003, sx * 0.0187, 0.008, 0.024, dark, { seg: 12 }); });
      k.prof([[-0.052, -0.01], [-0.008, -0.01], [-0.022, -0.112], [-0.07, -0.108], [-0.062, -0.05]], 0.032, dark, { b: 0.007, bs: 2 });
      triggerGuard(k, -0.006, 0.036, -0.011, -0.048, poly, steelDark);
      // cano, regulador de gases, massa rebatível e quebra-chamas de três dentes
      k.tube(0.0088, 0.35, 0.54, 0.038, gunmetal);
      k.box(0.026, 0.046, 0.034, 0, 0.05, 0.383, steelDark, { b: 0.004 });
      k.tube(0.0062, 0.39, 0.425, 0.062, gunmetal, { seg: 14 });
      k.prof([[0.37, 0.073], [0.398, 0.073], [0.398, 0.084], [0.38, 0.084]], 0.018, gunmetal, { b: 0.0015 });
      if (md.stockMuzzle) {
      k.tube(0.0115, 0.535, 0.56, 0.038, steelDark, { seg: 18 });
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; k.box(0.0075, 0.0075, 0.046, Math.cos(a) * 0.0075, 0.038 + Math.sin(a) * 0.0075, 0.58, steelDark, { b: 0.0015, rz: a }); }
      k.disc(0.0058, 0.5605, 0.038, bore);
      }
      out.mag = sub((s) => {
        s.prof([[0.042, -0.02], [0.102, -0.02], [0.11, -0.09], [0.13, -0.172], [0.072, -0.184], [0.052, -0.1]], 0.025, gunmetal, { b: 0.0035 });
        both((sx) => { for (let i = 0; i < 2; i++) s.prof([[0.056 + i * 0.022, -0.05], [0.062 + i * 0.022, -0.05], [0.07 + i * 0.022, -0.1], [0.09 + i * 0.022, -0.168], [0.083 + i * 0.022, -0.169], [0.063 + i * 0.022, -0.1]], 0.0012, steelDark, { b: 0, x: sx * 0.0128 }); });
        s.box(0.028, 0.008, 0.064, 0, -0.18, 0.1015, dark, { b: 0.002, rx: 0.2 });
      });
      // coronha rebatível em forma de bota, com apoio de rosto (some na mira)
      out.stock.push(sub((s) => {
        s.box(0.032, 0.05, 0.022, 0, 0.046, -0.129, dark, { b: 0.003 });
        s.prof([[-0.136, 0.066], [-0.136, 0.024], [-0.2, 0.01], [-0.262, -0.034], [-0.29, -0.05], [-0.322, -0.05], [-0.326, 0.066]], 0.034, poly, { b: 0.007, bs: 2 });
        s.prof([[-0.15, 0.064], [-0.158, 0.082], [-0.26, 0.082], [-0.27, 0.064]], 0.03, poly, { b: 0.006, bs: 2 });
        both((sx) => { s.box(0.0014, 0.02, 0.07, sx * 0.0172, 0.036, -0.225, dark, { b: 0 }); s.cylX(0.006, 0.0016, sx * 0.0172, -0.02, -0.288, dark, { seg: 14 }); });
        s.box(0.037, 0.12, 0.012, 0, 0.008, -0.331, rubber, { b: 0.003 });
      }));
      if (md.stockOptic) {
      holoSight(k, 0.045, 0.116, gunmetal, 0xff3a20);
      k.box(0.026, 0.02, 0.044, 0, 0.09, 0.045, gunmetal, { b: 0.002 });
      }
      out.sightY = 0.116;
      out.muzzle.position.set(0, 0.038, -0.61);
      break;
    }
    // ============================================================ Arraia BP (fuzil compacto, carregador atrás do gatilho)
    case 'arraia': {
      const poly = mat('polymer', 0x2b2d31), seam = mat('polymer', 0x17181b);
      // corpo inteiriço: frente, punho vazado e parte de trás
      k.prof([[0.262, 0.012], [0.262, 0.05], [0.25, 0.064], [-0.1, 0.064], [-0.1, -0.012], [-0.05, -0.012], [-0.012, -0.012], [0.07, -0.012], [0.09, -0.004], [0.12, 0.006], [0.2, 0.004]], 0.05, poly, { b: 0.011, bs: 3 });
      k.prof([[0.112, 0.008], [0.262, 0.012], [0.268, 0.0], [0.255, -0.02], [0.19, -0.03], [0.13, -0.022], [0.108, -0.006]], 0.046, poly, { b: 0.012, bs: 3 }); // apoio da mão da frente
      // punho com furo para o polegar, ligado ao guarda-mato largo
      k.prof([[-0.052, -0.008], [-0.006, -0.008], [-0.018, -0.06], [-0.03, -0.104], [-0.074, -0.1], [-0.066, -0.05]], 0.034, poly, { b: 0.008, bs: 2 });
      k.prof([[-0.012, -0.01], [0.112, -0.006], [0.11, -0.03], [0.09, -0.06], [0.06, -0.082], [0.01, -0.092], [-0.032, -0.104], [-0.026, -0.088]], 0.026, poly, { b: 0.005, bs: 2, holes: [[[-0.008, -0.016], [0.098, -0.012], [0.096, -0.03], [0.08, -0.054], [0.052, -0.072], [0.006, -0.08], [-0.012, -0.082]]] });
      k.prof([[0.028, -0.01], [0.036, -0.01], [0.041, -0.028], [0.037, -0.046], [0.031, -0.045], [0.034, -0.028]], 0.008, steelDark, { b: 0.0012 });
      // emendas, saída frontal dos estojos e seletor
      both((sx) => { k.box(0.0012, 0.0025, 0.31, sx * 0.0252, 0.022, 0.08, seam, { b: 0 }); k.box(0.0012, 0.04, 0.0025, sx * 0.0252, 0.042, 0.215, seam, { b: 0 }); });
      k.prof([[0.2, 0.03], [0.262, 0.03], [0.262, 0.054], [0.21, 0.054]], 0.006, seam, { b: 0.001, x: 0.025 });
      k.cylX(0.009, 0.03, 0, -0.014, 0.036, seam, { seg: 18 });
      out.slide = sub((s) => { s.box(0.02, 0.012, 0.018, -0.032, 0.046, 0.18, seam, { b: 0.003 }); });
      k.box(0.0012, 0.008, 0.1, -0.0252, 0.046, 0.16, bore, { b: 0 });
      // capa alta com a luneta integrada: túnel aberto, para enxergar através dela na mira
      k.prof([[0.262, 0.056], [0.215, 0.092], [0.16, 0.1], [-0.02, 0.1], [-0.075, 0.078], [-0.1, 0.06]], 0.046, poly, { b: 0.009, bs: 2 });
      const Y = 0.122, oct = (r, c) => [[-r + c, -r], [r - c, -r], [r, -r + c], [r, r - c], [r - c, r], [-r + c, r], [-r, r - c], [-r, -r + c]];
      k.fprof(oct(0.0255, 0.008), -0.02, 0.15, poly, { y: Y, b: 0.0016, bs: 1, holes: [oct(0.0205, 0.006)] });
      both((sx) => k.prof([[0.148, 0.09], [0.21, 0.09], [0.165, 0.138], [0.148, 0.146]], 0.006, poly, { b: 0.002, x: sx * 0.0215 })); // frente inclinada
      both((sx) => k.prof([[-0.018, 0.09], [-0.07, 0.082], [-0.018, 0.13]], 0.006, poly, { b: 0.002, x: sx * 0.0215 }));
      k.box(0.041, 0.041, 0.001, 0, Y, 0.1, mat('lens', 0x9fd0ff), { b: 0 });
      k.disc(0.0015, 0.07, Y, mat('glow', 0xff3020, { power: 2 }), { back: true, seg: 10 });
      // cano curto, regulador e quebra-chamas claro
      k.tube(0.009, 0.255, 0.35, 0.036, gunmetal);
      k.box(0.022, 0.03, 0.022, 0, 0.044, 0.278, gunmetal, { b: 0.003 });
      k.tube(0.0056, 0.28, 0.305, 0.058, gunmetal, { seg: 12 });
      if (md.stockMuzzle) {
      k.tube(0.0118, 0.33, 0.378, 0.036, silver, { seg: 18 });
      for (let i = 0; i < 3; i++) k.tube(0.0121, 0.338 + i * 0.012, 0.343 + i * 0.012, 0.036, steelDark, { seg: 18 });
      k.disc(0.006, 0.3783, 0.036, bore);
      }
      out.mag = sub((s) => {
        s.prof([[-0.202, 0.0], [-0.142, 0.0], [-0.136, -0.07], [-0.122, -0.142], [-0.18, -0.15], [-0.194, -0.08]], 0.025, gunmetal, { b: 0.0035 });
        for (let i = 0; i < 3; i++) s.box(0.0262, 0.003, 0.05, 0, -0.06 - i * 0.026, -0.166 + i * 0.005, steelDark, { b: 0, rx: 0.14 });
        s.box(0.028, 0.008, 0.062, 0, -0.148, -0.151, polyDark, { b: 0.002, rx: 0.14 });
      });
      // parte de trás do corpo e soleira (some na mira)
      out.stock.push(sub((s) => {
        s.prof([[-0.09, 0.064], [-0.09, -0.012], [-0.116, -0.032], [-0.215, -0.034], [-0.232, -0.056], [-0.326, -0.06], [-0.332, 0.054], [-0.318, 0.064]], 0.05, poly, { b: 0.011, bs: 3 });
        both((sx) => { s.box(0.0012, 0.0025, 0.2, sx * 0.0252, 0.022, -0.2, seam, { b: 0 }); s.box(0.0012, 0.07, 0.0025, sx * 0.0252, -0.008, -0.232, seam, { b: 0 }); });
        s.box(0.048, 0.112, 0.012, 0, -0.002, -0.336, rubber, { b: 0.004 });
      }));
      out.sightY = Y;
      out.muzzle.position.set(0, 0.036, -0.382);
      break;
    }
    // ============================================================ facas: cabo no eixo do punho da luva, lâmina para cima, fio para a frente
    case 'baioneta':
    case 'moreia': {
      const kn = new THREE.Group(), blade = mat('gunmetal', shape === 'moreia' ? 0x3c3f44 : 0x33363a), edge = mat('steel', shape === 'moreia' ? 0x6d737b : 0x8b9199), grip = shape === 'moreia' ? rubber : mat('checker', 0x1b1c1f);
      // modelada em pé: v = altura ao longo da lâmina (0 = guarda), u = para o fio
      const K = new k.constructor();
      if (shape === 'baioneta') {
        const back = [[-0.017, 0.0], [-0.017, 0.012]]; // dorso serrilhado
        for (let i = 0; i < 11; i++) { const v = 0.014 + i * 0.0098; back.push([-0.017, v], [-0.0178, v + 0.0046], [-0.0118, v + 0.0052], [-0.0112, v + 0.0078], [-0.0155, v + 0.0096]); }
        const spine = [...back, [-0.0165, 0.128], [-0.0145, 0.15], [0.0035, 0.204]];
        const slot = [[-0.0105, 0.112], [-0.0065, 0.109], [-0.0025, 0.112], [-0.0025, 0.121], [-0.0065, 0.124], [-0.0105, 0.121]];
        K.prof([...spine, [0.0085, 0.178], [0.0072, 0.15], [0.0062, 0.02], [0.0062, 0.0]], 0.0052, blade, { b: 0.0006, holes: [slot] });
        K.prof([[0.0058, 0.02], [0.0068, 0.15], [0.0081, 0.178], [0.0035, 0.204], [0.0125, 0.182], [0.0165, 0.152], [0.0165, 0.02]], 0.0036, edge, { b: 0.0016 }); // fio
        both((sx) => K.prof([[-0.0085, 0.028], [-0.0025, 0.028], [-0.0025, 0.1], [-0.0085, 0.1]], 0.0006, bore, { b: 0, x: sx * 0.0026 })); // canaleta
        // guarda larga, com anel
        K.prof([[-0.05, -0.012], [-0.05, -0.002], [-0.02, 0.004], [0.022, 0.004], [0.034, -0.001], [0.034, -0.012], [0.02, -0.016], [-0.02, -0.016]], 0.02, oxideSoft, { b: 0.0025, holes: [[[-0.045, -0.0095], [-0.028, -0.011], [-0.028, -0.003], [-0.045, -0.0045]]] });
        for (let i = 0; i < 5; i++) K.cylY(0.0158, 0.0175, 0, -0.0275 - i * 0.0212, 0, grip, { seg: 18, r2: 0.0158 });
        K.cylY(0.0128, 0.112, 0, -0.07, 0, rubber, { seg: 16 });
        K.cylY(0.0162, 0.013, 0, -0.1285, 0, oxideSoft, { seg: 18, r2: 0.0172 });
        K.cylY(0.0125, 0.004, 0, -0.1365, 0, oxideSoft, { seg: 18 });
      } else {
        // ponta em cinzel (tantō), corpo reto
        K.prof([[-0.0145, 0.0], [-0.0145, 0.176], [-0.004, 0.19], [0.004, 0.17], [0.004, 0.0]], 0.005, blade, { b: 0.0008 });
        K.prof([[0.0035, 0.016], [0.0035, 0.171], [0.0145, 0.158], [0.0145, 0.016]], 0.0036, edge, { b: 0.0016 });
        K.prof([[-0.0145, 0.1755], [-0.004, 0.196], [0.0145, 0.158], [0.0036, 0.17]], 0.0034, edge, { b: 0.0014 });
        both((sx) => { // onda gravada perto da guarda
          for (let i = 0; i < 7; i++) K.cylX(0.0016, 0.0006, sx * 0.0026, 0.01 + i * 0.0035, -0.005 + Math.sin(i * 1.1) * 0.0045, silver, { seg: 8 });
        });
        K.prof([[-0.034, -0.0035], [-0.034, 0.0005], [0.034, 0.0005], [0.034, -0.0035]], 0.02, blade, { b: 0.0014 });
        K.cylY(0.0125, 0.115, 0, -0.063, 0, rubber, { seg: 16 });
        for (let i = 0; i < 6; i++) K.cylY(0.0152 - (i > 0 && i < 5 ? 0.0004 : 0), 0.0152, 0, -0.0135 - i * 0.0178, 0, grip, { seg: 18 });
        K.cylY(0.0165, 0.014, 0, -0.119, 0, rubber, { seg: 18, r2: 0.0152 });
        K.cylX(0.0022, 0.034, 0, -0.1185, 0, silver, { seg: 10 });
      }
      K.build(kn);
      kn.position.set(0, -0.006, 0.0245); // guarda logo acima do indicador
      kn.rotation.x = -0.262; // mesma inclinação do punho que a luva segura
      out.group.add(kn);
      out.muzzle.position.set(0, 0.18, -0.03);
      out.sightY = 0.05;
      break;
    }
    default: break;
  }
}
