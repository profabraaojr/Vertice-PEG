// Pinturas dos rifles de luneta: tons pastel e estampas desenhadas em canvas, sem imagens externas.
// base: corpo da arma · detalhe: cor da estampa · dois: metal secundário e luneta · tres: peças de aço · cabo: empunhaduras e soleira
import * as THREE from '../vendor/three.module.min.js';

export const PINTURAS = {
  arara: { name: 'Arara', info: 'Azul com listras amarelas.', estampa: 'listras', base: '#85b2ea', detalhe: '#fdeea3', dois: '#f29485', tres: '#fcdc7b', cabo: '#8dcaa5' },
  chiclete: { name: 'Chiclete', info: 'Rosa com bolinhas brancas.', estampa: 'bolinhas', base: '#f496b9', detalhe: '#fff3e5', dois: '#93d5de', tres: '#fce786', cabo: '#b797e0' },
  galaxia: { name: 'Galáxia', info: 'Roxo estrelado.', estampa: 'estrelas', base: '#a996dd', detalhe: '#fff3c4', dois: '#e295c4', tres: '#99d9d3', cabo: '#8393cd' },
  melancia: { name: 'Melancia', info: 'Vermelho com sementes e casca verde.', estampa: 'sementes', base: '#f38a85', detalhe: '#684852', dois: '#9ad193', tres: '#d4ec9e', cabo: '#78b786' },
  onca: { name: 'Onça', info: 'Amarelo com pintas.', estampa: 'pintas', base: '#f7c974', detalhe: '#8c694b', dois: '#8cc8b6', tres: '#fae399', cabo: '#c09571' },
  raio: { name: 'Raio', info: 'Laranja com raios amarelos.', estampa: 'raios', base: '#faae76', detalhe: '#fff1a3', dois: '#8ea1db', tres: '#fde375', cabo: '#8191be' },
  festa: { name: 'Festa', info: 'Branco com confete colorido.', estampa: 'confete', base: '#f6e2bb', detalhe: '#f09c9c', dois: '#f9b971', tres: '#8cd5ca', cabo: '#e18598' },
  mar: { name: 'Mar', info: 'Turquesa com ondas.', estampa: 'ondas', base: '#88cecf', detalhe: '#e7fbfb', dois: '#f6a285', tres: '#fcd683', cabo: '#76a9c0' },
  pipa: { name: 'Pipa', info: 'Verde e lima em losangos.', estampa: 'losangos', base: '#a6d696', detalhe: '#f2f6b1', dois: '#f8d677', tres: '#8dbbee', cabo: '#7cb48c' },
};

const textures = new Map();
function texture(key) {
  if (textures.has(key)) return textures.get(key);
  const P = PINTURAS[key], N = 128, cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const c = cv.getContext('2d');
  c.fillStyle = P.base; c.fillRect(0, 0, N, N);
  c.fillStyle = c.strokeStyle = P.detalhe;
  const dot = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  const grid = (fn) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) fn(i * 32 + (j % 2 ? 24 : 8), j * 32 + 16, i + j * 4); };
  if (P.estampa === 'listras') { c.lineWidth = 16; for (let x = -N; x <= N; x += 64) { c.beginPath(); c.moveTo(x - 16, -16); c.lineTo(x + N + 16, N + 16); c.stroke(); } }
  else if (P.estampa === 'bolinhas') grid((x, y) => dot(x, y, 8));
  else if (P.estampa === 'sementes') grid((x, y, i) => { c.beginPath(); c.ellipse(x, y, 3.5, 7, (i % 3 - 1) * 0.5, 0, Math.PI * 2); c.fill(); });
  else if (P.estampa === 'pintas') grid((x, y, i) => { c.lineWidth = 6; c.beginPath(); c.arc(x, y, 8, i, i + 4.4); c.stroke(); dot(x, y, 3); });
  else if (P.estampa === 'estrelas') grid((x, y, i) => { const r = i % 3 ? 7 : 11; c.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5, d = k % 2 ? r * 0.42 : r; c.lineTo(x + Math.sin(a) * d, y - Math.cos(a) * d); } c.fill(); });
  else if (P.estampa === 'raios') { c.lineWidth = 9; for (let y = 16; y < N; y += 42.67) { c.beginPath(); for (let x = -16; x <= N + 16; x += 16) c.lineTo(x, y + ((x / 16) % 2 ? -10 : 10)); c.stroke(); } }
  else if (P.estampa === 'ondas') { c.lineWidth = 7; for (let y = 16; y < N; y += 32) { c.beginPath(); for (let x = 0; x <= N; x += 4) c.lineTo(x, y + Math.sin((x / N) * Math.PI * 4) * 8); c.stroke(); } }
  else if (P.estampa === 'losangos') grid((x, y) => { c.beginPath(); c.moveTo(x, y - 12); c.lineTo(x + 10, y); c.lineTo(x, y + 12); c.lineTo(x - 10, y); c.fill(); });
  else grid((x, y, i) => { c.fillStyle = ['#f2a7a7', '#f8d58c', '#a9c8ee', '#a8d5ba', '#cdb8e8'][i % 5]; c.save(); c.translate(x, y); c.rotate(i); c.fillRect(-7, -3, 14, 6); c.restore(); });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(9, 9); // uma repetição a cada 11 cm da arma
  textures.set(key, t);
  return t;
}

const painted = new Map();
// Troca os materiais de metal, polímero, borracha e madeira pelos da pintura; vidro, lentes e boca do cano ficam.
export function paint(group, key, body) {
  const P = PINTURAS[key];
  if (!P) return;
  group.traverse((o) => {
    const m = o.isMesh && o.material, u = m && m.userData;
    if (!u || !u.kind) return;
    const main = u.color === body && u.kind !== 'rubber';
    const role = main ? 'base' : { gunmetal: 'dois', polymer: 'dois', steel: 'tres', rubber: 'cabo', wood: 'cabo', checker: 'cabo' }[u.kind];
    if (!role) return;
    const id = `${key}|${role}|${m.uuid}`;
    if (!painted.has(id)) {
      const n = m.clone();
      n.color.set(role === 'base' ? '#ffffff' : P[role]);
      n.map = role === 'base' ? texture(key) : null;
      n.metalness = u.kind === 'steel' ? 0.45 : 0.12;
      n.roughness = 0.45; n.roughnessMap = null;
      n.envMapIntensity = 0.5;
      painted.set(id, n);
    }
    o.material = painted.get(id);
  });
}
