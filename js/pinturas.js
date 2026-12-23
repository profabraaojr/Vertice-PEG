// Pinturas dos rifles de luneta: cores vivas e estampas desenhadas em canvas, sem imagens externas.
// base: corpo da arma · detalhe: cor da estampa · dois: metal secundário e luneta · tres: peças de aço · cabo: empunhaduras e soleira
import * as THREE from '../vendor/three.module.min.js';

export const PINTURAS = {
  arara: { name: 'Arara', info: 'Azul com listras amarelas.', estampa: 'listras', base: '#1565d8', detalhe: '#ffd21f', dois: '#e53935', tres: '#ffd21f', cabo: '#10864a' },
  chiclete: { name: 'Chiclete', info: 'Rosa com bolinhas brancas.', estampa: 'bolinhas', base: '#ff4f9a', detalhe: '#ffffff', dois: '#35c8e0', tres: '#ffe45c', cabo: '#7b3fc4' },
  galaxia: { name: 'Galáxia', info: 'Roxo estrelado.', estampa: 'estrelas', base: '#4b2a9e', detalhe: '#fff3a0', dois: '#e0409f', tres: '#3fd9d0', cabo: '#1d2a6b' },
  melancia: { name: 'Melancia', info: 'Vermelho com sementes e casca verde.', estampa: 'sementes', base: '#ef3b4e', detalhe: '#241418', dois: '#2e9e3f', tres: '#c9f27a', cabo: '#14662a' },
  onca: { name: 'Onça', info: 'Amarelo com pintas.', estampa: 'pintas', base: '#f6a81c', detalhe: '#3a2108', dois: '#1f8a70', tres: '#ffe08a', cabo: '#5a3412' },
  raio: { name: 'Raio', info: 'Laranja com raios amarelos.', estampa: 'raios', base: '#ff6a13', detalhe: '#ffe21a', dois: '#2541b2', tres: '#ffe21a', cabo: '#222a55' },
  festa: { name: 'Festa', info: 'Branco com confete colorido.', estampa: 'confete', base: '#f7f3e8', detalhe: '#ff4f4f', dois: '#ff9f1c', tres: '#2ec4b6', cabo: '#d7263d' },
  mar: { name: 'Mar', info: 'Turquesa com ondas.', estampa: 'ondas', base: '#0fa3b1', detalhe: '#d8fbff', dois: '#ff7a59', tres: '#ffd166', cabo: '#0b4f6c' },
  pipa: { name: 'Pipa', info: 'Verde e lima em losangos.', estampa: 'losangos', base: '#2fae4a', detalhe: '#d4f53c', dois: '#ffcb05', tres: '#1e90ff', cabo: '#0d5c2a' },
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
  else grid((x, y, i) => { c.fillStyle = ['#ff4f4f', '#ffb400', '#1e90ff', '#2fbf71', '#a64ac9'][i % 5]; c.save(); c.translate(x, y); c.rotate(i); c.fillRect(-7, -3, 14, 6); c.restore(); });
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
