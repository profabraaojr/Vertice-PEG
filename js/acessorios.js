// Acessórios das armas: miras e dispositivos de boca do cano. Cada combinação gera uma cópia da
// ficha da arma (fitted) com os atributos ajustados; o `id` não muda e `key` identifica a combinação.
import { WEAPONS } from './config.js';

// zoom: campo de visão vertical (graus) de cada ampliação; com zoom, a mira abre em tela cheia
export const OPTICS = {
  ferro: { name: 'Miras de ferro', info: 'Leve e sem lente. Mira aberta, sem ampliação.', adsZoom: 1.2, speed: 1.01 },
  ponto: { name: 'Ponto vermelho', info: 'Janela aberta com ponto luminoso: aquisição rápida de alvo.', adsZoom: 1.3, moveSpread: 0.94 },
  holo: { name: 'Holográfica', info: 'Janela larga com círculo e ponto. Boa a curta e média distância.', adsZoom: 1.4, adsMult: 0.94 },
  acog: { name: 'Prisma 4×', info: 'Ampliação fixa de 4× com chevron vermelho e marcas de queda.', zoom: [20], reticle: 'prisma', speed: 0.99 },
  telescopica: { name: 'Telescópica 4–9×', info: 'Luneta clássica com duas ampliações e retículo mil-dot.', zoom: [20, 8.9], reticle: 'mildot', speed: 0.97 },
  lpvo: { name: 'LPVO 1–6×', info: 'Ampliação variável: 1,5× para perto, 3× e 6× para longe.', zoom: [54, 26.7, 13.4], reticle: 'lpvo', speed: 0.98 },
  laser: { name: 'Mira laser', info: 'Mantém a mira original e projeta um ponto verde: tiro mais fechado sem mirar.', laser: true, spread: 0.7, moveSpread: 0.72 },
  termica: { name: 'Noturna e térmica', info: '1º toque: térmica, corpos em branco. 2º toque: visão noturna.', zoom: [32, 32], modes: ['termica', 'noturna'], reticle: 'digital', speed: 0.96 },
};
export const MUZZLES = {
  freio: { name: 'Freio de boca', info: 'Desvia os gases para os lados: muito menos coice, mais barulho.', recoil: 0.7, noise: 62, flash: 1.25, gain: 1.12 },
  compensador: { name: 'Compensador', info: 'Gases para cima: o cano sobe e desvia menos em rajada.', recoil: 0.86, recoilH: 0.62, perShot: 0.88 },
  quebra: { name: 'Quebra-chamas', info: 'Reduz o clarão: atirar revela menos a posição.', flash: 0.25, perShot: 0.94, spotted: 0.7 },
  silenciador: { name: 'Silenciador', info: 'Tiro abafado e sem clarão; inimigos só ouvem de perto. Um pouco menos de dano e alcance.', suppressed: true, noise: 13, flash: 0, spotted: 0.15, damage: 0.93, range: 0.88, recoil: 0.94, speed: 0.98 },
  linear: { name: 'Compensador linear', info: 'Joga o som para a frente: menos ouvido ao redor.', noise: 34, gain: 0.72, recoil: 0.95, spotted: 0.85 },
  choque: { name: 'Choque', info: 'Fecha a nuvem de chumbos: mais alcance na escopeta.', pelletSpread: 0.6, range: 1.35 },
  mfmd: { name: 'Multifunção (MFMD)', info: 'Freio, compensador e quebra-chamas em uma peça, com efeito menor em cada um.', recoil: 0.85, recoilH: 0.84, perShot: 0.95, flash: 0.55 },
  reforcador: { name: 'Reforçador de recuo', info: 'Usa os gases para acelerar o ciclo: mais cadência e mais coice.', rpm: 1.12, recoil: 1.14 },
  granada: { name: 'Lança-granadas', info: 'Duas granadas por vida. Dispare com G (ou o botão GRANADA no toque).', gl: 2, speed: 0.95, moveSpread: 1.08 },
};

const TODAS = ['ferro', 'ponto', 'holo', 'acog', 'telescopica', 'lpvo', 'laser', 'termica'];
const sem = (...x) => TODAS.filter((o) => !x.includes(o));
const AUTO = ['silenciador', 'freio', 'compensador', 'quebra', 'linear', 'mfmd', 'reforcador'];
const PRECISAO = ['silenciador', 'freio', 'compensador', 'quebra', 'linear', 'mfmd'];
const PISTOLA = ['silenciador', 'freio', 'compensador', 'quebra'];
const REVOLVER = ['freio', 'compensador']; // a folga do tambor deixa o som escapar: silenciador não funciona
const curta = ['ponto', 'laser'];
// o que cada arma aceita, além do original
export const SLOTS = {
  tempest: { o: sem('ferro'), m: [...AUTO, 'granada'] },
  kestrel: { o: TODAS, m: [...AUTO, 'granada'] },
  albatroz: { o: TODAS, m: [...AUTO, 'granada'] },
  arraia: { o: ['laser'], m: [...AUTO, 'granada'] },
  ratel: { o: TODAS, m: AUTO },
  bulldog: { o: ['ponto', 'holo', 'laser', 'termica'], m: ['choque', 'silenciador', 'freio', 'quebra'] },
  longinus: { o: sem('telescopica'), m: PRECISAO },
  m82: { o: sem('telescopica'), m: PRECISAO },
  svd: { o: sem('telescopica'), m: PRECISAO },
  spectre: { o: sem('telescopica'), m: [] }, // já vem com supressor
  lr50: { o: sem('telescopica'), m: PRECISAO },
  vp9: { o: curta, m: PISTOLA }, guara: { o: curta, m: PISTOLA }, cobalto: { o: curta, m: PISTOLA },
  flecha: { o: ['laser'], m: PISTOLA },
  brasa: { o: curta, m: REVOLVER }, trovao: { o: curta, m: REVOLVER },
};
const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

// combinação válida para a arma (qualquer outra coisa vira o original)
export function cleanFit(id, f) {
  const s = own(SLOTS, id) ? SLOTS[id] : null;
  return { o: s && f && s.o.includes(f.o) ? f.o : '', m: s && f && s.m.includes(f.m) ? f.m : '' };
}
// acessórios recebidos pela rede: só das armas citadas e só opções existentes
export function cleanFits(fits, ids) {
  const r = {};
  if (fits && typeof fits === 'object') for (const id of ids) if (own(SLOTS, id) && own(fits, id)) { const c = cleanFit(id, fits[id]); if (c.o || c.m) r[id] = c; }
  return r;
}

const cache = new Map();
export function fitted(def, fit) {
  if (!def || !fit) return def;
  const c = cleanFit(def.id, fit);
  if (!c.o && !c.m) return def;
  const key = `${def.id}|${c.o}|${c.m}`;
  if (cache.has(key)) return cache.get(key);
  const d = { ...def, key, fit: c, sound: { ...def.sound } };
  const mul = (k, v) => { if (v !== undefined && d[k] !== undefined) d[k] *= v; };
  const O = OPTICS[c.o], M = MUZZLES[c.m];
  if (O) {
    if (O.laser) { d.laser = true; d.optic = `${def.optic} + laser`; } else {
      d.optic = O.name;
      delete d.zoom; delete d.reticle; delete d.reticleFFP; delete d.zoomModes;
      if (O.zoom) {
        d.zoom = O.zoom; d.reticle = O.reticle; d.zoomModes = O.modes;
        d.scopedSpread = def.scopedSpread ?? def.spread * def.adsMult * 0.75;
        if (!def.zoom) d.hipCross = true; // armas de assalto continuam com a cruz ao atirar sem mirar
      } else {
        d.adsZoom = O.adsZoom;
        if (def.zoom) d.adsMult = Math.min(1, (def.scopedSpread * 2.5 + 0.0008) / def.spread); // rifle de precisão com mira simples
        else mul('adsMult', O.adsMult);
      }
    }
    mul('spread', O.spread); mul('moveSpread', O.moveSpread); mul('speed', O.speed);
  }
  if (M) {
    for (const k of ['recoil', 'recoilH', 'perShot', 'damage', 'range', 'speed', 'rpm', 'pelletSpread', 'moveSpread']) mul(k, M[k]);
    d.damage = Math.round(d.damage * 10) / 10;
    d.rpm = Math.round(d.rpm);
    d.muzzleName = M.name;
    d.flash = M.flash ?? 1;
    d.noise = M.noise;
    d.spotted = M.spotted;
    if (M.gain) d.sound.gain *= M.gain;
    if (M.suppressed) { d.suppressed = d.sound.suppressed = true; d.sound.gain *= 0.5; d.sound.tail = (d.sound.tail || 0) * 0.35; }
    if (M.gl) d.gl = M.gl;
  }
  cache.set(key, d);
  return d;
}
export const fitOf = (id, fits) => fitted(WEAPONS[id], fits && own(fits, id) ? fits[id] : null);

// bots: parte deles usa acessórios simples, sem luneta de tela cheia nem granadas
export function randomFit(id) {
  const s = own(SLOTS, id) ? SLOTS[id] : null;
  if (!s) return null;
  const pickOf = (list, ok, p) => { const l = list.filter((x) => ok.includes(x)); return l.length && Math.random() < p ? l[Math.floor(Math.random() * l.length)] : ''; };
  const sniper = !!WEAPONS[id].zoom;
  return { o: sniper ? '' : pickOf(s.o, ['ferro', 'ponto', 'holo'], 0.4), m: pickOf(s.m, ['silenciador', 'freio', 'compensador', 'quebra', 'mfmd', 'choque'], 0.4) };
}
