// Câmera lenta do projétil: segue a bala da boca da arma até a cabeça do adversário.
//
// Só vale fora do multijogador (desacelerar uma sala afetaria todos). Quando o tiro do jogador vai
// eliminar com acerto na cabeça, o dano fica guardado, o mundo para e a cena acontece; no fim dela
// o dano é aplicado pelo caminho normal do jogo. Pular a cena aplica o dano na hora.
import * as THREE from 'three';
import { buildGun, gunEnvironment } from './guns.js';
import { muzzleFlash } from './textures.js';
import { settings } from './settings.js';
import { rand, clamp, lerp } from './utils.js';

const MIN_DIST = 8;
const T_MUZZLE = 0.85, T_IMPACT = 1.0;
const SNIPER = new Set(['longinus', 'm82', 'svd', 'spectre', 'lr50', 'cometa', 'pipoca', 'jujuba', 'pirueta']);
const OUT = new Set(['m134']); // cadência alta demais para interromper a cada eliminação
const UP = new THREE.Vector3(0, 1, 0);
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion();
const FWD = new THREE.Vector3(0, 0, -1);

// Projéteis ampliados de 2 a 3 vezes, para aparecerem na tela. Ponta em +z, base arredondada.
function bulletGeometry(r, len, round) {
  const pts = [[0, 0], [r * 0.55, 0.004 * len], [r * 0.86, 0.04 * len], [r, 0.11 * len], [r, 0.42 * len]];
  for (let i = 1; i <= 14; i++) { const t = i / 14; pts.push([r * Math.pow(1 - Math.pow(t, round), 0.9), len * (0.42 + 0.58 * t)]); }
  const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.00001), y - len)), 40);
  g.rotateX(Math.PI / 2);
  return g;
}

export class BulletCam {
  constructor(game) {
    this.g = game;
    this.active = false;
    this.pending = null;
    this.models = new Map();
    this.group = new THREE.Group();
    this.bullet = new THREE.Group();
    this.group.add(this.bullet);
    // rastro: fita de ar que afina para trás
    const tg = new THREE.CylinderGeometry(1, 0.15, 1, 20, 6, true);
    tg.rotateX(Math.PI / 2);
    tg.translate(0, 0, -0.5);
    // transparente nas bordas e na cauda, para parecer ar e não um tubo
    const air = (color, opacity) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(color) }, opacity: { value: opacity } },
      vertexShader: `varying float vZ; varying vec3 vN; varying vec3 vP; varying vec3 vA;
        void main(){ vZ = 1.0 + position.z; vN = normalize(normalMatrix * vec3(normal.xy, 0.0)); vA = normalize(mat3(modelViewMatrix) * vec3(0.0, 0.0, 1.0)); vec4 mv = modelViewMatrix * vec4(position, 1.0); vP = mv.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uColor; uniform float opacity; varying float vZ; varying vec3 vN; varying vec3 vP; varying vec3 vA;
        void main(){ vec3 A = normalize(vA), p = vP - A * dot(vP, A); float f = abs(dot(normalize(vN), normalize(p + 1e-6))); float a = opacity * f * f * f * pow(clamp(vZ, 0.0, 1.0), 2.0) * smoothstep(0.03, 0.35, -vP.z); gl_FragColor = vec4(uColor, a); }`,
    });
    this.trail = new THREE.Mesh(tg, air(0xb9cbe0, 0.3));
    this.heat = new THREE.Mesh(tg, air(0xff8a3c, 0.6));
    this.bullet.add(this.trail, this.heat);
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: muzzleFlash(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: 0xffb768, fog: false }));
    this.group.add(this.flash);
    const el = this.el = document.createElement('div');
    el.id = 'bullet-cam';
    el.innerHTML = '<i class="bar top"></i><i class="bar bot"></i><span class="bc-skip"></span>';
    document.getElementById('hud').parentNode.appendChild(el);
    // no toque, qualquer ponto da tela pula a cena sem acionar os controles
    window.addEventListener('pointerdown', (e) => {
      if (!this.active || this.g.paused || e.pointerType === 'mouse') return;
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();
      if (this.t > 0.35) this.skip();
    }, true);
  }

  // O tiro merece a cena? (chamado antes de aplicar o dano)
  wants(shooter, hit, dmg, def) {
    const g = this.g, v = hit.c, mode = settings.bulletCam || 'sempre';
    if (mode === 'off' || g.coop || g.net.active || this.active || this.pending) return false;
    if (shooter !== g.player || !shooter.alive || hit.part !== 'head' || hit.t < MIN_DIST) return false;
    if (def.beam || def.melee || def.rocket || def.pellets > 1 || OUT.has(def.id)) return false;
    if (mode === 'sniper' && !SNIPER.has(def.id)) return false;
    if (v.spawnProtect > 0 || v.isLeader || v.surrendered || v.isAlly || !v.model) return false;
    return Math.round(dmg) >= v.health;
  }

  bulletFor(def) {
    if (!this.models.has(def.id)) {
      const sn = SNIPER.has(def.id), pistol = def.slot === 'secondary' || def.model.type === 'smg';
      const big = def.id === 'cometa' || def.id === 'pipoca' ? 1.45 : ['m82', 'lr50', 'jujuba', 'pirueta'].includes(def.id) ? 1.25 : 1;
      const [r, len, round] = pistol ? [0.0125, 0.042, 1.75] : sn ? [0.0125 * big, 0.082 * big, 1.6] : [0.0105, 0.058, 1.6];
      const steel = new THREE.MeshStandardMaterial({ color: 0xdfe3ea, metalness: 1, roughness: 0.13, envMap: gunEnvironment(), envMapIntensity: 1.5 });
      const dark = new THREE.MeshStandardMaterial({ color: 0x4d5056, metalness: 1, roughness: 0.35, envMap: gunEnvironment() });
      const m = new THREE.Group();
      m.add(new THREE.Mesh(bulletGeometry(r, len, round), steel));
      // sulcos do raiamento: deixam o giro visível
      for (let i = 0; i < 6; i++) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(r * 0.2, r * 0.06, len * 0.26), dark);
        const a = (i / 6) * Math.PI * 2;
        s.position.set(Math.sin(a) * r * 0.985, Math.cos(a) * r * 0.985, -len * 0.72);
        s.rotation.set(0, 0, -a);
        s.rotateY(0.16);
        m.add(s);
      }
      this.models.set(def.id, { m, r, len });
    }
    return this.models.get(def.id);
  }

  begin() {
    const p = this.pending, g = this.g;
    this.pending = null;
    this.shot = p;
    this.active = true;
    this.t = 0;
    this.hit = false;
    this.phase = -1;
    this.emitT = 0;
    // trajetória da cena: do cano até o ponto de impacto
    this.from = p.o.clone().addScaledVector(p.dir, 0.75).addScaledVector(UP, -0.05);
    this.d = p.end.clone().sub(this.from);
    this.dist = this.d.length();
    this.d.divideScalar(this.dist);
    this.flight = clamp(0.75 + this.dist * 0.011, 0.85, 1.35);
    this.right = new THREE.Vector3().crossVectors(this.d, UP).normalize();
    this.up = new THREE.Vector3().crossVectors(this.right, this.d);
    this.sideA = this.freeSide(this.from, 0.7);
    this.sideC = this.freeSide(p.end, 1.5);
    // a arma aparece solta na cena, apontada para o alvo
    this.gun = buildGun(p.def);
    _q.setFromUnitVectors(FWD, this.d);
    this.gun.group.quaternion.copy(_q);
    this.gun.group.position.copy(this.from).sub(_a.copy(this.gun.muzzle.position).applyQuaternion(_q));
    const b = this.b = this.bulletFor(p.def);
    this.bullet.add(b.m);
    this.trail.scale.set(b.r * 1.15, b.r * 1.15, 0.01);
    this.trail.position.z = this.heat.position.z = -b.len * 0.9;
    this.group.add(this.gun.group);
    g.scene.add(this.group);
    this.fov = g.camera.fov;
    this.near = g.camera.near;
    g.camera.near = 0.01;
    this.skipText();
    document.body.classList.add('bcam');
    this.flame();
    g.audio.bulletTime(T_MUZZLE + this.flight);
    this.update(0);
  }

  skipText() { this.el.querySelector('.bc-skip').textContent = document.body.classList.contains('touch') || window.matchMedia('(pointer: coarse)').matches ? 'Toque para pular' : 'Clique para pular'; }

  // lado livre de paredes para a câmera; devolve o deslocamento lateral possível, com sinal
  freeSide(at, want) {
    let best = 0;
    for (const s of [1, -1]) {
      const h = this.g.world.raycast(at.x, at.y, at.z, this.right.x * s, this.right.y * s, this.right.z * s, want + 0.2);
      const free = h ? Math.max(0.12, h.t - 0.2) : want;
      if (free > Math.abs(best) + 0.05) best = Math.min(free, want) * s;
    }
    return best;
  }

  // chama e fagulhas na boca do cano
  flame() {
    const e = this.g.effects, d = this.d, f = this.from, k = Math.max(0.5, e.density);
    const put = (sp, spread, life, size, r, gr, b, a, drag) => {
      const u = rand(-spread, spread), w = rand(-spread, spread);
      e.glow.emit(f.x, f.y, f.z, (d.x + this.right.x * u + this.up.x * w) * sp, (d.y + this.right.y * u + this.up.y * w) * sp, (d.z + this.right.z * u + this.up.z * w) * sp, life, size, r, gr, b, a, 0.2, drag);
    };
    for (let i = 0; i < 34 * k; i++) put(rand(0.1, 2.2), 0.13, rand(0.1, 0.22), rand(0.02, 0.045), 1, rand(0.45, 0.8), rand(0.15, 0.4), 0.5, 6);
    for (let i = 0; i < 320 * k; i++) put(rand(0.1, 3.4), 0.26, rand(0.12, 0.42), rand(0.0016, 0.0055), 1, rand(0.25, 0.65), rand(0.05, 0.25), 1, 5);
    const l = e.lights[0];
    l.l.color.setHex(0xffa050);
    l.l.position.copy(f).addScaledVector(d, 0.08).addScaledVector(this.right, this.sideA * 0.25);
    l.l.intensity = 1.0;
    l.t = 0.16;
  }

  camera(pos, look, fov) {
    const c = this.g.camera;
    if (pos.y < 0.12) pos.y = 0.12;
    c.position.copy(pos);
    c.up.set(0, 1, 0);
    c.lookAt(look);
    c.fov = c.aspect < 1 ? Math.min(90, fov * 1.4) : fov;
    c.updateProjectionMatrix();
    this.g.effects.setScale(this.g.renderHeight || window.innerHeight, c.fov);
  }

  update(dt) {
    const g = this.g, inp = g.input;
    this.t += dt;
    if (this.t > 0.35 && (inp.mouse.leftPressed || inp.justPressed('Space') || inp.justPressed('Enter'))) { this.skip(); return; }
    const t = this.t, end = this.dist, b = this.b;
    this.el.classList.toggle('dark', t < T_MUZZLE); // fundo escuro enquanto a arma dispara
    const near = 0.42; // distância percorrida enquanto a câmera está na boca do cano
    let s, spin = 26;
    if (t < T_MUZZLE) {
      const k = t / T_MUZZLE;
      s = 0.02 + near * (0.25 * k + 0.75 * Math.pow(k, 1.6));
      g.effects.update(dt * 0.24);
      this.flash.position.copy(this.from).addScaledVector(this.d, 0.03);
      this.flash.scale.setScalar(0.17 * (1 - k * 0.5));
      this.flash.material.opacity = Math.pow(1 - k, 2);
      this.heat.scale.set(b.r * 0.8, b.r * 0.8, Math.max(0.01, s - b.len));
      this.heat.material.uniforms.opacity.value = 0.55 * (1 - k * 0.8);
      const side = this.sideA;
      _a.copy(this.from).addScaledVector(this.d, lerp(0.1, s + 0.02, smooth(k)));
      _b.copy(_a).addScaledVector(this.right, side * lerp(1, 0.5, smooth(k))).addScaledVector(this.up, lerp(0.05, 0.08, k)).addScaledVector(this.d, lerp(0.16, -0.1, smooth(k)));
      this.camera(_b, _a, 38);
      this.camA = _b.clone().sub(_a);
    } else if (t < T_MUZZLE + this.flight) {
      const k = (t - T_MUZZLE) / this.flight;
      // acelera ao sair e desacelera ao chegar perto do alvo
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      s = lerp(near + 0.02, end, e);
      spin = 40;
      this.flash.material.opacity = 0;
      this.heat.material.uniforms.opacity.value = 0;
      this.trail.scale.z = Math.min(s * 0.8, 1.6);
      g.effects.update(dt * 0.24);
      const tip = _a.copy(this.from).addScaledVector(this.d, s);
      // atrás da bala, com o alvo ao fundo; no fim, abre para o lado do impacto
      const back = _c.copy(this.d).multiplyScalar(-0.34).addScaledVector(this.right, 0.05 * Math.sign(this.sideA || 1)).addScaledVector(this.up, 0.035);
      const o = this.camA.clone().lerp(back, smooth(k / 0.35));
      const open = smooth((k - 0.72) / 0.28);
      _b.copy(tip).add(o);
      if (open > 0) _b.lerp(this.impactCam(_c), open);
      const look = tip.clone().addScaledVector(this.d, 0.6 * smooth(k / 0.35) * (1 - open));
      this.camera(_b, look, lerp(38, 46, smooth(k / 0.4)));
      this.emitT -= dt;
      if (this.emitT <= 0) { this.emitT = 0.035; g.effects.soft.emit(tip.x - this.d.x * 0.12, tip.y - this.d.y * 0.12, tip.z - this.d.z * 0.12, rand(-0.05, 0.05), rand(-0.02, 0.06), rand(-0.05, 0.05), 0.12, 0.02, 0.85, 0.88, 0.92, 0.22, 0, 0, 0.25); }
    } else {
      if (!this.hit) this.resolve();
      const k = (t - T_MUZZLE - this.flight) / T_IMPACT;
      if (k >= 1) { this.finish(); return; }
      this.bullet.visible = false;
      const v = this.shot.victim, slow = dt * lerp(0.3, 0.75, smooth(k));
      v.model.update(slow, v);
      g.effects.update(slow);
      this.impactCam(_b);
      _b.addScaledVector(this.d, -0.25 * k).addScaledVector(UP, 0.12 * k);
      _a.copy(this.shot.end);
      _a.y -= 0.55 * smooth(k);
      this.camera(_b, _a, 46);
      s = end;
    }
    this.bullet.position.copy(this.from).addScaledVector(this.d, s);
    this.bullet.lookAt(_a.copy(this.bullet.position).add(this.d));
    b.m.rotation.z += spin * dt;
    g.listenerPos.copy(g.camera.position);
  }

  impactCam(out) {
    return out.copy(this.shot.end).addScaledVector(this.right, this.sideC).addScaledVector(this.d, -Math.min(0.9, this.dist * 0.2)).addScaledVector(UP, 0.1);
  }

  // aplica o resultado que ficou guardado
  resolve() {
    this.hit = true;
    const p = this.shot, g = this.g;
    g.effects.blood(p.end, p.dir, true);
    g.audio.fleshHit(p.end);
    p.victim.hitAt = { x: p.end.x, y: p.end.y, z: p.end.z };
    g.applyDamage(p.victim, p.dmg, p.shooter, p.part, p.dir, p.def);
  }

  skip() {
    this.g.input.mouse.left = false; // o clique que pula não dispara a arma
    this.g.input.mouse.leftPressed = false;
    if (!this.hit) this.resolve();
    this.finish();
  }

  finish() {
    if (!this.active) return;
    const g = this.g, c = g.camera;
    this.active = false;
    this.shot = null;
    g.scene.remove(this.group);
    this.group.remove(this.gun.group);
    this.bullet.remove(this.b.m);
    this.bullet.visible = true;
    this.gun = null;
    c.near = this.near;
    c.fov = this.fov;
    c.updateProjectionMatrix();
    if (g.player && g.player.alive) g.player.applyCamera(c, 0);
    g.effects.setScale(g.renderHeight || window.innerHeight, c.fov);
    document.body.classList.remove('bcam');
  }

  // partida encerrada no meio da cena: nada fica pendente
  cancel() { this.pending = null; this.finish(); }
}
