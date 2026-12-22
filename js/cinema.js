// Cenas do modo história: a câmera deixa os olhos do agente e percorre planos curtos no próprio
// cenário da missão, com os personagens que estão nela, enquanto a Central fala.
//
// Uma cena é uma lista de planos: { dur, cam(k, t) → { p, look, fov }, start(), tick(dt, t), lines }.
// Cada fala tem o seu instante e a sua duração, e a legenda aparece e some junto com ela.
// O tempo da partida não corre durante a cena (o alarme, o artefato e os criminosos esperam).
import * as THREE from 'three';
import { settings } from './settings.js';

const FADE = 0.45;
const _look = new THREE.Vector3();

// tempo de leitura confortável para uma legenda
export const readTime = (text, min = 2.2) => Math.max(min, 1.1 + text.length / 17);

// falas em sequência: calcula o instante de cada uma e a duração do plano
export function script(lines, lead = 0.6) {
  let t = lead;
  const out = lines.map(([who, text]) => { const l = { who, text, t, dur: readTime(text) }; t += l.dur + 0.25; return l; });
  return { lines: out, dur: t + 0.35 };
}

export class Cinema {
  constructor(game, shots, onEnd) {
    this.g = game;
    this.shots = shots;
    this.onEnd = onEnd;
    this.i = -1;
    this.t = 0;
    this.total = 0;
    this.done = false;
    const el = this.el = document.createElement('div');
    el.id = 'cinema';
    el.innerHTML = '<i class="bar top"></i><i class="bar bot"></i><div class="cn-black"></div><p class="cn-say"><b></b><span></span></p><button type="button" class="cn-skip"></button><span class="cn-tip"></span>';
    document.getElementById('hud').parentNode.appendChild(el);
    this.black = el.querySelector('.cn-black');
    this.say = el.querySelector('.cn-say');
    const touch = document.body.classList.contains('touch');
    el.querySelector('.cn-skip').textContent = touch ? 'Pular' : 'Enter: pular';
    el.querySelector('.cn-tip').textContent = touch ? 'Toque para avançar' : 'Clique para avançar';
    // no toque, a tela inteira avança o plano sem acionar os controles do jogo
    this.onTap = (e) => {
      if (this.g.paused || e.pointerType === 'mouse') return;
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();
      if (e.target.closest && e.target.closest('.cn-skip')) this.finish();
      else if (this.t > 0.5) this.next();
    };
    window.addEventListener('pointerdown', this.onTap, true);
    document.body.classList.add('cine');
    game.closeScope();
    game.audio.spin(0);
    this.next();
  }

  next() {
    if (this.done) return;
    this.i++;
    if (this.i >= this.shots.length) { this.finish(); return; }
    this.t = 0;
    this.line = null;
    this.say.classList.remove('on');
    const s = this.shots[this.i];
    if (s.start) s.start();
    this.place(0);
  }

  get gain() { const s = this.shots[Math.min(this.i, this.shots.length - 1)]; return (s && s.gain) || 1; }

  place(dt) {
    const s = this.shots[this.i], cam = this.g.camera;
    const v = s.cam(Math.min(1, this.t / s.dur), this.t, dt);
    cam.position.copy(v.p);
    cam.lookAt(_look.copy(v.look));
    const fov = v.fov || 50;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    this.black.style.opacity = String(Math.max(0, 1 - this.t / FADE, 1 - (s.dur - this.t) / FADE));
  }

  update(dt) {
    if (this.done) return;
    const g = this.g, inp = g.input;
    this.t += dt;
    this.total += dt;
    if (inp.justPressed('Enter') || inp.justPressed('NumpadEnter')) { this.finish(); return; }
    if (this.t > 0.5 && (inp.mouse.leftPressed || inp.justPressed('Space'))) { this.next(); return; }
    const s = this.shots[this.i];
    if (this.t >= s.dur) { this.next(); return; }
    // legenda da vez
    const line = (s.lines || []).find((l) => this.t >= l.t && this.t < l.t + l.dur) || null;
    if (line !== this.line) {
      this.line = line;
      this.say.classList.toggle('on', !!line);
      if (line) {
        this.say.firstChild.textContent = `${line.who}:`;
        this.say.lastChild.textContent = line.text;
        g.audio.beep(1700, 0.04, 0.08);
      }
    }
    // personagens: quem o plano não conduz fica no lugar, respirando
    if (s.tick) s.tick(dt, this.t);
    for (const b of g.bots) if (b.model && !b.cineMoved) { b.vel.x = b.vel.z = 0; b.model.update(dt, b); }
    for (const b of g.bots) b.cineMoved = false;
    g.effects.update(dt);
    g.wind.update(dt);
    for (const k of g.socks) k.update(dt, g.wind);
    g.audio.setMusicIntensity(0);
    this.place(dt);
  }

  finish() {
    if (this.done) return;
    this.close();
    if (this.onEnd) this.onEnd();
  }

  // remove a cena da tela (também quando a partida é encerrada no meio dela)
  close() {
    this.done = true;
    window.removeEventListener('pointerdown', this.onTap, true);
    document.body.classList.remove('cine');
    this.el.remove();
    this.g.camera.fov = settings.fov;
    this.g.camera.updateProjectionMatrix();
    this.g.currentFov = settings.fov;
  }
}

// ---------- movimentos de câmera ----------
const ease = (k) => k * k * (3 - 2 * k);
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

// desliza de um ponto a outro, com o olhar indo de um alvo a outro
export function glide(p0, p1, l0, l1 = l0, fov = 50) {
  const a = V(p0), b = V(p1), c = V(l0), d = V(l1), p = new THREE.Vector3(), look = new THREE.Vector3();
  return (k) => { const e = ease(k); return { p: p.lerpVectors(a, b, e), look: look.lerpVectors(c, d, e), fov }; };
}

// Gira devagar em volta de um alvo que pode estar em qualquer lugar do mapa: procura um arco sem
// parede entre a câmera e ele, e chega mais perto quando não há espaço.
export function orbit(world, target, { r = 3.2, h = 1.6, look = 1.0, sweep = 0.7, fov = 45, prefer = 0 } = {}) {
  const c = V([target.x, (target.y || 0) + look, target.z]);
  const free = (a, rad) => world.clear(c.x, c.y, c.z, c.x + Math.sin(a) * (rad + 0.35), (target.y || 0) + h, c.z + Math.cos(a) * (rad + 0.35));
  let best = null;
  for (const f of [1, 0.75, 0.55, 0.4]) {
    for (let i = 0; i < 16 && !best; i++) {
      const a = prefer + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (Math.PI / 8);
      let ok = true;
      for (let j = 0; j <= 4 && ok; j++) ok = free(a + (j / 4) * sweep, r * f);
      if (ok) best = { a, r: r * f };
    }
    if (best) break;
  }
  if (!best) best = { a: prefer, r: r * 0.4 };
  const p = new THREE.Vector3();
  return (k) => { const a = best.a + ease(k) * sweep; return { p: p.set(c.x + Math.sin(a) * best.r, (target.y || 0) + h, c.z + Math.cos(a) * best.r), look: c, fov }; };
}
