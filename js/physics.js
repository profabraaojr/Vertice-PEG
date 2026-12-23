// Colisão de entidades (AABB contra caixas estáticas) e consultas de raio.
import { rayAABB } from './utils.js';

export const GRAVITY = 18;
// Materiais que a munição atravessa e a fração do dano que sobra depois de cada objeto.
export const SOFT = { wood: 0.65, plastic: 0.8 };
export const CLIMB_MAX = 2.8; // altura que se alcança agarrando a borda, m
export const CLIMB_TOP = 3; // nada acima disso é escalável: paredes e telhados ficam fora da área de jogo
export const MAX_PIERCED = 3; // no quarto objeto o projétil para
const EPS = 0.001;
const STEP = 0.32; // degrau máximo vencido sem pular
const FALL_MAX = 30; // velocidade terminal, m/s
const AXES = [['x', 0], ['z', 2]];

export class World {
  constructor(boxes, half = 36) {
    this.boxes = boxes;
    this.trees = []; // {x, z, h} das árvores, onde dá para subir e se esconder
    this.half = half; // meia largura da área de jogo, m
    this._near = [];
    this._o = [0, 0, 0];
    this._d = [0, 0, 0];
    this.hit = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, box: null };
  }

  // Raio contra o cenário. Retorna this.hit (reutilizado) ou null.
  raycast(ox, oy, oz, dx, dy, dz, maxT, solidOnly = false) {
    const o = this._o, d = this._d;
    o[0] = ox; o[1] = oy; o[2] = oz;
    d[0] = dx; d[1] = dy; d[2] = dz;
    let best = maxT;
    let bestBox = null, axis = -1, sign = 0;
    // chão
    if (dy < -1e-6) {
      const t = -oy / dy;
      if (t > 0 && t < best) { best = t; bestBox = null; axis = 1; sign = 1; }
    }
    let groundHit = axis === 1;
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (solidOnly && SOFT[b.mat]) continue;
      const r = rayAABB(o, d, b, best);
      if (r && r.t < best) {
        best = r.t; bestBox = b; axis = r.axis; sign = r.sign; groundHit = false;
      }
    }
    if (best >= maxT) return null;
    const h = this.hit;
    h.t = best;
    h.x = ox + dx * best; h.y = oy + dy * best; h.z = oz + dz * best;
    h.nx = h.ny = h.nz = 0;
    if (axis === 0) h.nx = sign; else if (axis === 1) h.ny = sign; else if (axis === 2) h.nz = sign;
    else { h.nx = -dx; h.ny = -dy; h.nz = -dz; }
    h.box = bestBox;
    h.ground = groundHit;
    return h;
  }

  // Trajeto de um projétil: os objetos de madeira e plástico atravessados (em ordem) e onde ele para.
  shotPath(o, d, maxT) {
    const hit = this.raycast(o.x, o.y, o.z, d.x, d.y, d.z, maxT, true);
    let end = hit ? hit.t : maxT;
    const solid = hit ? { t: hit.t, nx: hit.nx, ny: hit.ny, nz: hit.nz, mat: hit.ground ? 'concrete' : (hit.box ? hit.box.mat : 'concrete') } : null;
    const oa = [o.x, o.y, o.z], da = [d.x, d.y, d.z], soft = [];
    for (const b of this.boxes) {
      if (!SOFT[b.mat]) continue;
      const r = rayAABB(oa, da, b, end);
      if (!r || r.t >= end) continue;
      const n = [0, 0, 0];
      if (r.axis >= 0) n[r.axis] = r.sign;
      soft.push({ t: r.t, nx: n[0], ny: n[1], nz: n[2], mat: b.mat });
    }
    soft.sort((a, b) => a.t - b.t);
    let stop = solid;
    if (soft.length > MAX_PIERCED) { stop = soft[MAX_PIERCED]; end = stop.t; soft.length = MAX_PIERCED; }
    return { soft, stop, end };
  }

  // Para onde dá para subir a partir de e, olhando na direção (fx, fz): o topo de um objeto ou um galho.
  climbTarget(e, fx, fz) {
    const r = e.radius, p = e.pos;
    for (const reach of [r + 0.25, r + 0.65]) {
      const x = p.x + fx * reach, z = p.z + fz * reach;
      let top = 0;
      for (const b of this.boxes) {
        if (x < b.min[0] || x > b.max[0] || z < b.min[2] || z > b.max[2]) continue;
        const up = b.max[1] - p.y;
        if (up > 0.45 && up <= CLIMB_MAX && b.max[1] <= CLIMB_TOP && b.max[1] > top) top = b.max[1];
      }
      if (!top) continue;
      // avança o bastante para o corpo ficar apoiado em cima, se houver espaço para ao menos agachar
      for (const d of [reach + r, reach]) {
        const tx = p.x + fx * d, tz = p.z + fz * d;
        if (!this.overlapsAny(tx - r, top + EPS, tz - r, tx + r, top + 1.3, tz + r)) return { x: tx, y: top, z: tz, tree: null };
      }
    }
    for (const t of this.trees) {
      const dx = t.x - p.x, dz = t.z - p.z, dist = Math.hypot(dx, dz);
      if (p.y > 0.6 || dist > 1.6 || dist < 1e-3 || (dx * fx + dz * fz) / dist < 0.6) continue;
      // galho do lado de onde se veio, fora do tronco e dentro da copa
      const k = 0.45 + r + 0.05, x = t.x - (dx / dist) * k, z = t.z - (dz / dist) * k, y = t.h - 2.4;
      if (!this.overlapsAny(x - r, y, z - r, x + r, y + 1.3, z + r)) return { x, y, z, tree: t };
    }
    return null;
  }

  // Quem está na copa de uma árvore e não atirou há pouco fica camuflado.
  inTree(c) {
    return c.pos.y > 2.6 && this.trees.some((t) => Math.hypot(c.pos.x - t.x, c.pos.z - t.z) < 1.3);
  }

  // Há cobertura que a munição atravessa, e nada além dela, entre dois pontos?
  shootThrough(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4 || this.clear(ax, ay, az, bx, by, bz)) return false;
    return !this.raycast(ax, ay, az, dx / len, dy / len, dz / len, len - 0.05, true);
  }

  // Linha de visão livre entre dois pontos.
  clear(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) return true;
    return !this.raycast(ax, ay, az, dx / len, dy / len, dz / len, len - 0.05);
  }

  overlapsAny(minX, minY, minZ, maxX, maxY, maxZ) {
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (minX < b.max[0] && maxX > b.min[0] && minY < b.max[1] && maxY > b.min[1] && minZ < b.max[2] && maxZ > b.min[2]) return true;
    }
    return false;
  }

  // Move a entidade em passos curtos (nada atravessa parede com quadro lento, explosão ou queda).
  move(e, dt) {
    const v = e.vel;
    const far = Math.max(Math.abs(v.x), Math.abs(v.z), Math.abs(v.y)) * dt;
    const n = Math.min(8, Math.max(1, Math.ceil(Math.max(far / 0.2, dt / 0.02))));
    // só as caixas ao alcance deste movimento entram na conta
    const reach = far + e.radius + 0.1, p = e.pos, near = this._near;
    near.length = 0;
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (p.x - reach < b.max[0] && p.x + reach > b.min[0] && p.z - reach < b.max[2] && p.z + reach > b.min[2]) near.push(b);
    }
    for (let i = 0; i < n; i++) this.step(e, dt / n, near);
  }

  // Um passo, eixo a eixo, deslizando pelas superfícies.
  step(e, dt, boxes) {
    const r = e.radius, p = e.pos, v = e.vel, wasGround = e.onGround;
    for (const [ax, k] of AXES) {
      p[ax] += v[ax] * dt;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (!(p.x - r < b.max[0] && p.x + r > b.min[0] && p.y < b.max[1] && p.y + e.height > b.min[1] && p.z - r < b.max[2] && p.z + r > b.min[2])) continue;
        const top = b.max[1] - p.y;
        if (wasGround && top <= STEP && !this.overlapsAny(p.x - r, b.max[1] + EPS, p.z - r, p.x + r, b.max[1] + e.height, p.z + r)) {
          p.y = b.max[1];
          continue;
        }
        const low = v[ax] !== 0 ? v[ax] > 0 : p[ax] < (b.min[k] + b.max[k]) / 2;
        p[ax] = low ? b.min[k] - r - EPS : b.max[k] + r + EPS;
        v[ax] = 0;
      }
    }
    // eixo Y: integração exata da queda, para o pulo ter a mesma altura em qualquer taxa de quadros
    const y0 = p.y;
    p.y += v.y * dt - 0.5 * GRAVITY * dt * dt;
    v.y = Math.max(-FALL_MAX, v.y - GRAVITY * dt);
    e.onGround = false;
    if (p.y <= 0) { p.y = 0; v.y = 0; e.onGround = true; }
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (!(p.x - r < b.max[0] && p.x + r > b.min[0] && p.y < b.max[1] && p.y + e.height > b.min[1] && p.z - r < b.max[2] && p.z + r > b.min[2])) continue;
      if (y0 >= b.max[1] - 0.06) { p.y = b.max[1]; e.onGround = true; v.y = 0; } // pousou em cima
      else if (y0 + e.height <= b.min[1] + 0.06) { p.y = b.min[1] - e.height - EPS; if (v.y > 0) v.y = 0; } // bateu a cabeça
      else {
        // ficou preso dentro da caixa: sai pelo lado mais próximo, sem saltar para o topo
        const d = [p.x + r - b.min[0], b.max[0] - (p.x - r), p.z + r - b.min[2], b.max[2] - (p.z - r)];
        const m = Math.min(...d), s = d.indexOf(m);
        if (s === 0) p.x -= m + EPS; else if (s === 1) p.x += m + EPS; else if (s === 2) p.z -= m + EPS; else p.z += m + EPS;
      }
    }
    // limites do mapa (segurança)
    const L = this.half - 0.5;
    p.x = Math.max(-L, Math.min(L, p.x));
    p.z = Math.max(-L, Math.min(L, p.z));
  }

  // Corpos não se atravessam: afasta quem está encostado, sem empurrar ninguém para dentro de parede.
  // fixed(c) = quem não pode ser movido aqui (convidados controlam a própria posição).
  separate(list, dt, fixed) {
    const D = 0.62, k = Math.min(1, dt * 14);
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.alive) continue;
        let dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const dd = dx * dx + dz * dz;
        if (dd >= D * D || Math.abs(a.pos.y - b.pos.y) > 1.5) continue;
        let d = Math.sqrt(dd);
        if (d < 1e-3) { dx = 1; dz = 0; d = 1; }
        const fa = fixed(a), fb = fixed(b);
        if (fa && fb) continue;
        const push = (D - Math.sqrt(dd)) * k * (fa || fb ? 1 : 0.5);
        if (!fa) this.nudge(a, -dx / d * push, -dz / d * push);
        if (!fb) this.nudge(b, dx / d * push, dz / d * push);
      }
    }
  }

  nudge(e, dx, dz) {
    const r = e.radius, p = e.pos, y0 = p.y + STEP, y1 = p.y + e.height;
    if (!this.overlapsAny(p.x + dx - r, y0, p.z - r, p.x + dx + r, y1, p.z + r)) p.x += dx;
    if (!this.overlapsAny(p.x - r, y0, p.z + dz - r, p.x + r, y1, p.z + dz + r)) p.z += dz;
  }

  // Há espaço para ficar de pé?
  canStand(e, height) {
    const r = e.radius;
    return !this.overlapsAny(e.pos.x - r, e.pos.y + 0.05, e.pos.z - r, e.pos.x + r, e.pos.y + height, e.pos.z + r);
  }
}
