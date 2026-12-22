// O andar dos personagens: passada, pés, quadril e balanço dos braços.
//
// Cada pé alterna apoio e balanço. No apoio ele recua exatamente na velocidade do corpo, por isso
// não patina; o calcanhar levanta antes de sair do chão e a ponta sobe antes de pisar de novo.
// Do andar à corrida mudam o ritmo, o tempo de apoio, a inclinação e a altura do pé.
import * as THREE from 'three';
import { clamp, damp, lerp, angleDiff } from './utils.js';

const TAU = Math.PI * 2;
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const HEEL = 0.098, BALL = 0.12; // altura do tornozelo e distância dele à bola do pé

export class Gait {
  constructor() {
    this.t = Math.random(); // 0..1: um ciclo tem dois passos; em 0 o pé esquerdo toca o chão
    this.v = 0; this.mv = 0; this.run = 0; this.turn = 0;
    this.dx = 0; this.dz = -1; this.hip = 0;
    this.duty = 0.62; this.travel = 0;
    this.pos = new THREE.Vector3(); // deslocamento do quadril
    this.foot = { L: { s: 0, y: 0, pitch: 0 }, R: { s: 0, y: 0, pitch: 0 } };
  }

  // load: 0 = arma leve; 1 = carga pesada (passo mais curto, corpo mais baixo e mais balanço)
  step(dt, c, load = 0) {
    const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), ct = c.crouchT || 0;
    const sp = Math.hypot(c.vel.x, c.vel.z);
    if (sp > 0.15) {
      const k = this.mv < 0.05 ? 1 : 1 - Math.exp(-dt * 12);
      this.dx += ((c.vel.x * cs - c.vel.z * sn) / sp - this.dx) * k;
      this.dz += ((c.vel.x * sn + c.vel.z * cs) / sp - this.dz) * k;
    }
    this.v = damp(this.v, sp, 14, dt);
    const v = this.v, fwd = clamp(-this.dz, -1, 1);
    const mv = this.mv = smooth(v / 1.1);
    const run = this.run = smooth((v - 2) / 1.6) * (1 - ct);
    // girar parado também pede passinhos
    const rate = dt > 0 && this.yaw !== undefined ? Math.abs(angleDiff(this.yaw, c.yaw)) / dt : 0;
    this.yaw = c.yaw;
    this.turn = damp(this.turn, sp < 0.4 && rate > 0.8 && rate < 20 ? 1 : 0, 9, dt);

    this.duty = lerp(0.62, clamp(0.42 - (v - 3) * 0.035, 0.3, 0.42), run);
    const cap = (fwd > 0 ? lerp(0.5, 1, fwd) : lerp(0.5, 0.62, -fwd)) * (1 - 0.32 * ct); // de lado, de costas e agachado o passo é menor
    let f = lerp(0.66 + 0.36 * v, 1.1 + 0.145 * v, run) * (1 + 0.1 * load + 0.12 * ct);
    this.travel = v * this.duty / f;
    if (this.travel > cap) { f = Math.min(2.7, v * this.duty / cap); this.travel = Math.min(this.travel, cap); }
    if (mv < 0.1 && this.turn > 0.05) f = 1.1;
    this.t = (this.t + f * dt) % 1;

    // o quadril vira para onde o corpo vai; de costas, para o lado oposto
    let phi = Math.atan2(this.dx, -this.dz);
    if (Math.abs(phi) > 1.75) phi -= Math.sign(phi) * Math.PI;
    this.hip = damp(this.hip, clamp(-phi * 0.55, -0.62, 0.62) * mv, 9, dt);

    const mid = Math.cos(2 * TAU * (this.t - this.duty / 2)), side = Math.cos(TAU * (this.t - this.duty / 2));
    this.stepCos = Math.cos(TAU * this.t); // +1 com a perna esquerda à frente
    this.side = side * mv; // +1 com o peso na perna esquerda
    this.bob = mid * lerp(0.017, -0.032, run) * mv * (1 - 0.4 * ct);
    this.pos.set(-side * lerp(0.024, 0.012, run) * mv * (1 + 0.8 * load), -(lerp(-0.012, 0.045, run) + 0.03 * load) * mv + this.bob, 0);
    this.twist = -this.stepCos * lerp(0.09, 0.13, run) * mv * Math.max(0.3, fwd);
    this.roll = -side * 0.04 * mv * (1 + load * 0.6);
    this.lean = lerp(0.03, 0.15, run) * mv * fwd + 0.05 * load * mv;
    this.tilt = this.dx * 0.05 * mv;
    this.plant('L', 0, fwd, ct);
    this.plant('R', 0.5, fwd, ct);
  }

  plant(s, off, fwd, ct) {
    const o = this.foot[s], p = (this.t + off) % 1, { duty, travel, run, mv } = this, ahead = Math.max(0, fwd);
    const A = travel * lerp(0.5, lerp(0.38, 0.37, run), ahead); // quanto o pé pisa à frente do quadril
    const H = lerp(0.68, 0.85, run) * ahead * (1 - 0.4 * ct), T = 0.24 * (1 - run) * ahead;
    let x, lift = 0, pitch;
    if (p < duty) {
      const q = p / duty;
      x = A - travel * q;
      pitch = H * smooth((q - 0.52) / 0.48) - T * (1 - smooth(q / 0.2));
    } else {
      const q = (p - duty) / (1 - duty), q2 = q * q, q3 = q2 * q;
      const m = -travel * (1 - duty) / duty * 0.55; // sai e chega já na velocidade do chão
      x = (2 * q3 - 3 * q2 + 1) * (A - travel) + (q3 - 2 * q2 + q) * m + (-2 * q3 + 3 * q2) * A + (q3 - q2) * m;
      lift = Math.sin(Math.PI * Math.pow(q, 0.78)) * Math.max(lerp(0.055, 0.2, run * lerp(0.5, 1, ahead)) * mv, 0.05 * this.turn * (1 - mv));
      pitch = H * (1 - smooth(q / 0.75)) + 0.35 * run * ahead * Math.sin(Math.PI * q) - T * smooth((q - 0.55) / 0.45);
    }
    pitch *= mv;
    const sn = Math.sin(pitch), cs = Math.cos(pitch);
    o.s = x * mv + (pitch > 0 ? BALL * (1 - cs) + HEEL * sn : 0);
    o.y = lift + (pitch > 0 ? HEEL * (cs - 1) + BALL * sn : -0.07 * sn);
    o.pitch = pitch;
  }

  // braço solto: ângulo do ombro (+ à frente) e do cotovelo, em oposição às pernas
  arm(s, load = 0) {
    const k = (s === 'R' ? 1 : -1) * this.stepCos, { run, mv } = this, a = Math.max(0.35, Math.abs(this.dz));
    return {
      sh: (k * lerp(0.36, 0.62, run) * a + lerp(0.02, -0.12, run)) * mv * (1 - 0.75 * load),
      el: 0.1 + (lerp(0.18, 1.5, run) + k * lerp(0.12, 0.2, run)) * mv * (1 - load),
    };
  }
}

// Nas poses armadas as mãos se tocam e algumas faces ligam um braço ao outro. Sem elas, cada braço
// se solta sem esticar a malha.
export function partArms(geo, bones) {
  const side = bones.map((n) => (/^(ua|fa|ha)L$/.test(n) ? 1 : /^(ua|fa|ha)R$/.test(n) ? 2 : 0));
  for (const [name, g] of Object.entries(geo)) {
    if (!/^(gandola|luvas|moletom|jaqueta)_[rp]~?$/.test(name)) continue;
    const I = g.attributes.skinIndex.array, W = g.attributes.skinWeight.array, n = g.attributes.position.count, S = new Uint8Array(n);
    for (let v = 0; v < n; v++) {
      const w = [0, 0, 0];
      for (let j = 0; j < 4; j++) w[side[I[v * 4 + j]]] += W[v * 4 + j];
      S[v] = w[1] > 110 ? 1 : w[2] > 110 ? 2 : 0;
    }
    const ix = g.index.array, keep = [];
    for (let i = 0; i < ix.length; i += 3) if ((S[ix[i]] | S[ix[i + 1]] | S[ix[i + 2]]) !== 3) keep.push(ix[i], ix[i + 1], ix[i + 2]);
    if (keep.length < ix.length) g.setIndex(new THREE.BufferAttribute(new Uint16Array(keep), 1));
  }
}
