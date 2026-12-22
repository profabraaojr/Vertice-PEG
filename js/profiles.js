// Perfil do jogador: cada pessoa cria o seu (apelido e aparência), salvo só neste aparelho.
// A aparência guarda tom de pele, cor dos olhos, estilo e cor de cabelo e a camuflagem da farda.
// O modelo do uniforme (colete, cinto, coturnos, ombreiras da equipe) é sempre o padrão.
import * as THREE from 'three';
import { settings, saveSettings } from './settings.js';
import { mulberry32 } from './utils.js';


export const SKINS = [
  { id: 's1', name: 'Muito claro', hex: 0xf6dcc6 },
  { id: 's2', name: 'Claro', hex: 0xe9bf9b },
  { id: 's3', name: 'Médio claro', hex: 0xd3a077 },
  { id: 's4', name: 'Médio', hex: 0xb07d55 },
  { id: 's5', name: 'Moreno', hex: 0x8d5f3d },
  { id: 's6', name: 'Escuro', hex: 0x6a4329 },
  { id: 's7', name: 'Muito escuro', hex: 0x47301f },
];
export const EYES = [
  { id: 'e1', name: 'Castanho-escuro', hex: 0x3a2414 },
  { id: 'e2', name: 'Castanho', hex: 0x6b4423 },
  { id: 'e3', name: 'Mel', hex: 0xa9762c },
  { id: 'e4', name: 'Verde', hex: 0x3f7d4a },
  { id: 'e5', name: 'Azul', hex: 0x3a78b8 },
  { id: 'e6', name: 'Cinza', hex: 0x76828c },
];
export const HAIRS = [
  { id: 'raspado', name: 'Raspado' },
  { id: 'curto', name: 'Curto' },
  { id: 'topete', name: 'Topete' },
  { id: 'cacheado', name: 'Cacheado' },
  { id: 'longo', name: 'Longo liso' },
  { id: 'rabo', name: 'Rabo de cavalo' },
  { id: 'trancas', name: 'Tranças' },
  { id: 'coque', name: 'Coque' },
];
export const HAIR_COLORS = [
  { id: 'h1', name: 'Preto', hex: 0x15120f },
  { id: 'h2', name: 'Castanho-escuro', hex: 0x3a2618 },
  { id: 'h3', name: 'Castanho', hex: 0x6a4526 },
  { id: 'h4', name: 'Loiro', hex: 0xc9a25a },
  { id: 'h5', name: 'Ruivo', hex: 0x9a4a22 },
  { id: 'h6', name: 'Grisalho', hex: 0x8a8a88 },
];
export const CAMOS = [
  { id: 'mata', name: 'Mata', kind: 'blobs', colors: ['#4b5a33', '#2f3a22', '#6b5a3a', '#1e2416'] },
  { id: 'deserto', name: 'Deserto', kind: 'blobs', colors: ['#b9a27a', '#8f7a54', '#d6c49c', '#6e5a3c'] },
  { id: 'urbano', name: 'Urbano', kind: 'blobs', colors: ['#8a8e92', '#55595e', '#c2c6ca', '#2f3236'] },
  { id: 'digital', name: 'Digital', kind: 'pixels', colors: ['#5a6b45', '#3a4a2e', '#7d8a5e', '#232b1c'] },
  { id: 'tigrado', name: 'Tigrado', kind: 'stripes', colors: ['#59633c', '#1e2416', '#7a6a3e', '#2f3a22'] },
  { id: 'noturno', name: 'Noturno', kind: 'blobs', colors: ['#1c2430', '#0e1218', '#2e3a4c', '#3b4656'] },
];

// Personagens prontos: têm corpo e rosto próprios (js/hero.js); do perfil, usam a camuflagem e o equipamento.
export const HEROES = [
  { id: 'none', name: 'Personalizado' },
  { id: 'comandante', name: 'Comandante' },
];
// Rostos do personagem personalizado (malhas em assets/rostos.bin)
export const FACES = [
  { id: 'm1', name: 'Homem 1' },
  { id: 'm2', name: 'Homem 2' },
  { id: 'f1', name: 'Mulher 1' },
  { id: 'f2', name: 'Mulher 2' },
];
// rosto inicial, coerente com o cabelo
const faceFor = (hair, k) => (['longo', 'rabo', 'trancas', 'coque'].includes(hair) || (hair === 'cacheado' && k > 0.6) ? (k * 97 % 1 < 0.5 ? 'f1' : 'f2') : (k * 97 % 1 < 0.5 ? 'm1' : 'm2'));
// Equipamento de cabeça e rosto (só visual; não protege). Todos livres desde o início.
export const HEADGEAR = [
  { id: 'none', name: 'Nenhum' },
  { id: 'tatico', name: 'Capacete tático' },
  { id: 'antidist', name: 'Capacete antidistúrbio' },
  { id: 'classico', name: 'Capacete clássico' },
  { id: 'fleece', name: 'Capuz de fleece' },
];
export const FACEGEAR = [
  { id: 'none', name: 'Nenhum' },
  { id: 'balaclava', name: 'Balaclava' },
  { id: 'tela', name: 'Máscara de tela' },
  { id: 'gas', name: 'Máscara de gás' },
];
export const GEAR_COLORS = [
  { id: 'g1', name: 'Preto', hex: 0x18191c },
  { id: 'g2', name: 'Azul-marinho', hex: 0x1e2b45 },
  { id: 'g3', name: 'Cinza', hex: 0x4c4f54 },
  { id: 'g4', name: 'Verde-oliva', hex: 0x4a5232 },
  { id: 'g5', name: 'Areia', hex: 0xa89874 },
];
// combinações que não encaixam: o capuz e o capacete antidistúrbio não comportam a máscara de gás
export const gearConflict = (head, face) => face === 'gas' && (head === 'fleece' || head === 'antidist');

const pickId = (list, id, fallback) => (list.some((o) => o.id === id) ? id : fallback);
const byId = (list, id) => list.find((o) => o.id === id) || list[0];

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Aparência inicial de cada perfil: variada, mas sempre a mesma para o mesmo nome.
export function defaultLook(name) {
  const r = mulberry32(hash(name || 'Jogador'));
  const pick = (list) => list[Math.floor(r() * list.length)].id;
  const look = { skin: pick(SKINS), eyes: pick(EYES.slice(0, 4)), hair: pick(HAIRS), hairColor: pick(HAIR_COLORS.slice(0, 4)), camo: 'mata', head: 'none', face: 'none', gear: 'g1', swat: false, hero: 'none' };
  look.rosto = faceFor(look.hair, r());
  return look;
}

// Valida dados de aparência (inclusive os recebidos pela rede).
export function sanitizeLook(look, name = '') {
  const d = defaultLook(name);
  const l = look && typeof look === 'object' ? look : {};
  return {
    skin: pickId(SKINS, l.skin, d.skin), eyes: pickId(EYES, l.eyes, d.eyes), hair: pickId(HAIRS, l.hair, d.hair),
    hairColor: pickId(HAIR_COLORS, l.hairColor, d.hairColor), camo: pickId(CAMOS, l.camo, d.camo),
    head: pickId(HEADGEAR, l.head, 'none'), face: gearConflict(l.head, l.face) ? 'none' : pickId(FACEGEAR, l.face, 'none'),
    gear: pickId(GEAR_COLORS, l.gear, 'g1'), swat: l.swat === true, hero: pickId(HEROES, l.hero, 'none'),
    rosto: pickId(FACES, l.rosto, faceFor(pickId(HAIRS, l.hair, d.hair), (hash(`${l.skin}${l.eyes}${l.hairColor}`) % 1000) / 1000)),
  };
}

// ---------- apelido ----------
// 2 a 16 caracteres: letras (com acento), números, espaço, ponto, hífen e sublinhado.
// Palavrões e ofensas comuns são recusados (o apelido aparece para outros jogadores e no ranking).
const BLOCKED = ['porra', 'caralho', 'merda', 'buceta', 'boceta', 'filhodaputa', 'putaria', 'fdp', 'viado', 'arrombad', 'cuzao', 'cuzão', 'piroca', 'xoxota', 'foder', 'fuder', 'fodase', 'vsf', 'vtnc', 'otario', 'otário', 'babaca', 'retardad', 'nazi', 'hitler', 'fuck', 'shit', 'bitch', 'nigg', 'pussy'];
const fold = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[0@]/g, 'o').replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/[5$]/g, 's').replace(/[^a-z]/g, '');

export function cleanNickname(raw) {
  return String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

// Devolve '' se o apelido é aceito, ou o motivo da recusa.
export function nicknameProblem(raw) {
  const n = cleanNickname(raw);
  if (n.length < 2) return 'Use pelo menos 2 caracteres.';
  if (!/^[\p{L}\p{N} ._-]+$/u.test(n)) return 'Use só letras, números, espaço, ponto, hífen ou sublinhado.';
  const f = fold(n);
  if (BLOCKED.some((w) => f.includes(fold(w)))) return 'Esse apelido não é permitido. Escolha outro.';
  return '';
}

// Chat: palavras ofensivas viram asteriscos (mesma lista do apelido); o resto da frase fica.
export function maskProfanity(text) {
  return String(text || '').replace(/[\p{L}\p{N}@$!]+/gu, (w) => (BLOCKED.some((b) => fold(w).includes(fold(b))) ? '*'.repeat(Math.min(8, w.length)) : w));
}

// Nome recebido pela rede: aceito se passar pelas mesmas regras do apelido.
export const safeName = (raw, fallback) => (nicknameProblem(raw) ? fallback : cleanNickname(raw));

export const activeProfile = () => (settings.nickname && !nicknameProblem(settings.nickname) ? cleanNickname(settings.nickname) : '');
export const playerName = () => activeProfile() || 'Você';
export const getLook = () => sanitizeLook(settings.look, activeProfile() || 'Jogador');
export const activeLook = () => (activeProfile() ? getLook() : null);

export function setLook(patch) {
  settings.look = { ...getLook(), ...patch };
  saveSettings();
  return getLook();
}

export function saveProfile(nickname, look) {
  settings.nickname = cleanNickname(nickname);
  settings.look = sanitizeLook(look, settings.nickname);
  saveSettings();
}

export function deleteProfile() {
  settings.nickname = '';
  settings.look = null;
  saveSettings();
}

// Dados de perfis de versões anteriores (perfis prontos e aparências por nome) saem do aparelho.
export function migrateProfiles() {
  let changed = false;
  if (settings.looks) { delete settings.looks; changed = true; }
  if (settings.profile) {
    // o apelido vinha do perfil pronto escolhido: sai junto com ele
    if (settings.nickname === settings.profile) { settings.nickname = ''; settings.look = null; }
    delete settings.profile;
    changed = true;
  }
  if (changed) saveSettings();
}

export const lookColors = (look) => ({
  skin: byId(SKINS, look.skin).hex, eyes: byId(EYES, look.eyes).hex, hair: byId(HAIR_COLORS, look.hairColor).hex,
  gear: byId(GEAR_COLORS, look.gear || 'g1').hex,
});

// ---------- camuflagens (texturas geradas por código) ----------
const camoCache = new Map();
export function camoCanvas(id, size = 128) {
  const def = byId(CAMOS, id);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.scale(size / 128, size / 128); // o desenho é feito numa base de 128
  size = 128;
  const r = mulberry32(hash(def.id) + 7);
  const [base, ...rest] = def.colors;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  if (def.kind === 'pixels') {
    const px = size / 16;
    for (let i = 0; i < 150; i++) {
      ctx.fillStyle = rest[Math.floor(r() * rest.length)];
      const x = Math.floor(r() * 16) * px, y = Math.floor(r() * 16) * px;
      const w = (1 + Math.floor(r() * 3)) * px, h = (1 + Math.floor(r() * 2)) * px;
      ctx.fillRect(x, y, w, h);
      ctx.fillRect(x - size, y, w, h); ctx.fillRect(x, y - size, w, h);
    }
  } else if (def.kind === 'stripes') {
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = rest[i % rest.length];
      ctx.lineWidth = 3 + r() * 7;
      ctx.lineCap = 'round';
      const y = r() * size, x = r() * size, len = 30 + r() * 60;
      for (const [ox, oy] of [[0, 0], [-size, 0], [size, 0], [0, -size], [0, size]]) {
        ctx.beginPath();
        ctx.moveTo(x + ox, y + oy);
        ctx.bezierCurveTo(x + ox + len * 0.3, y + oy - 8, x + ox + len * 0.6, y + oy + 8, x + ox + len, y + oy - 3);
        ctx.stroke();
      }
    }
  } else {
    for (let i = 0; i < 46; i++) {
      ctx.fillStyle = rest[Math.floor(r() * rest.length)];
      const x = r() * size, y = r() * size, rx = 6 + r() * 16, ry = 4 + r() * 11, rot = r() * 3;
      for (const [ox, oy] of [[0, 0], [-size, 0], [size, 0], [0, -size], [0, size]]) {
        ctx.beginPath();
        ctx.ellipse(x + ox, y + oy, rx, ry, rot, 0, 7);
        ctx.fill();
      }
    }
  }
  return c;
}

export function camoTexture(id) {
  const key = byId(CAMOS, id).id;
  if (camoCache.has(key)) return camoCache.get(key);
  const cv = camoCanvas(key, 512);
  const x = cv.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0);
  // trama do tecido: fios cruzados em trama ripstop
  for (let i = 0; i < 512; i += 2) {
    x.fillStyle = `rgba(0,0,0,${i % 32 === 0 ? 0.22 : 0.05})`;
    x.fillRect(0, i, 512, 1); x.fillRect(i, 0, 1, 512);
    x.fillStyle = `rgba(255,255,255,${i % 32 === 0 ? 0.1 : 0.03})`;
    x.fillRect(0, i + 1, 512, 1); x.fillRect(i + 1, 0, 1, 512);
  }
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1.4, 1.4);
  t.colorSpace = THREE.SRGBColorSpace;
  camoCache.set(key, t);
  return t;
}
