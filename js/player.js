// Jogador: movimento em primeira pessoa, postura, câmera, recuo e uso das armas.
import { Combatant, STAND_H, CROUCH_H } from './combatant.js';
import { settings } from './settings.js';
import { clamp, approach, damp, DEG, lerp } from './utils.js';

const WALK = 4.7;
const SPRINT = 6.6;
const CROUCH = 2.1;
const JUMP_V = 6.3;

export class Player extends Combatant {
  constructor(opts) {
    super({ ...opts, isPlayer: true });
    this.ads = 0;
    this.zoomLevel = 0;
    this.sprinting = false;
    this.sprintBlend = 0;
    this.stepDist = 0;
    this.lastSlot = 'secondary';
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.landKick = 0;
    this.shake = 0;
    this.speed = 0;
    this.bob = 0;
  }

  // miras e dispositivos de boca salvos no arsenal
  get fits() { return settings.loadout.fit; }

  resetView() {
    this.climb = null;
    this.perch = null;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.zoomLevel = 0;
    this.ads = 0;
    this.shake = 0;
    this.landKick = 0;
  }

  switchTo(slot, game) {
    if (slot === this.slot || !this.weapons[slot]) return;
    const w = this.weapon;
    if (w) w.cancelReload();
    this.lastSlot = this.slot;
    this.slot = slot;
    this.switchT = 0.45;
    this.switchTime = game.time;
    this.zoomLevel = 0;
    game.viewmodel.setWeapon(this.weapon.def);
    game.audio.switchWeapon();
  }

  update(dt, input, game) {
    const world = game.world;
    const canMove = game.canMove(this);
    const canShoot = game.canShoot(this);
    const w = this.weapon;
    const def = w.def;

    // ---- mira ----
    let sens = 0.0021 * settings.sensitivity;
    if (this.zoomLevel > 0) sens *= settings.scopeSens * (game.currentFov / settings.fov);
    else sens *= lerp(1, 0.8, this.ads);
    this.yaw -= input.mouse.dx * sens;
    this.pitch -= input.mouse.dy * sens * (settings.invertY ? -1 : 1);
    this.pitch = clamp(this.pitch, -1.5, 1.5);

    // ---- troca de armas ----
    if (input.justPressed('Digit1')) this.switchTo('primary', game);
    if (input.justPressed('Digit2')) this.switchTo('secondary', game);
    if (input.justPressed('KeyQ')) this.switchTo(this.lastSlot, game);
    if (input.justPressed('Digit3')) this.switchTo('melee', game);
    if (input.justPressed('KeyF')) game.viewmodel.inspect();
    if (input.mouse.wheel !== 0) {
      const order = ['primary', 'secondary', 'melee'].filter((k) => this.weapons[k]);
      const i = order.indexOf(this.slot);
      this.switchTo(order[(i + (input.mouse.wheel > 0 ? 1 : order.length - 1)) % order.length], game);
    }

    // ---- agachar ----
    const wantCrouch = input.down('KeyC') || input.down('ControlLeft') || !!this.perch;
    if (wantCrouch) this.crouching = true;
    else if (this.crouching && world.canStand(this, STAND_H)) this.crouching = false;
    this.crouchT = approach(this.crouchT, this.crouching ? 1 : 0, dt * 7);
    this.height = lerp(STAND_H, CROUCH_H, this.crouchT);

    // ---- deslocamento ----
    let fwd = 0, str = 0, analog = 1;
    if (canMove) {
      fwd = (input.down('KeyW') ? 1 : 0) - (input.down('KeyS') ? 1 : 0);
      str = (input.down('KeyD') ? 1 : 0) - (input.down('KeyA') ? 1 : 0);
      // joystick virtual (toque): direção e intensidade analógicas
      const st = input.stick;
      if (st && (st.x || st.y)) {
        fwd = st.y; str = st.x;
        analog = Math.min(1, Math.hypot(st.x, st.y) * 1.15);
      }
    }
    const firing = (input.mouse.left || input.mouse.leftPressed || (def.melee && input.mouse.right)) && canShoot;
    this.sprinting = canMove && input.down('ShiftLeft') && fwd > 0 && !this.crouching && !firing && this.ads < 0.2 && this.zoomLevel === 0;
    this.sprintBlend = approach(this.sprintBlend, this.sprinting ? 1 : 0, dt * 6);
    let maxSpeed = this.crouching ? CROUCH : this.sprinting ? SPRINT : WALK;
    maxSpeed *= def.speed;
    if (this.ads > 0.5 || this.zoomLevel > 0) maxSpeed *= 0.62;
    maxSpeed *= analog;

    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    let wx = -sy * fwd + cy * str;
    let wz = -cy * fwd - sy * str;
    const wl = Math.hypot(wx, wz);
    if (wl > 0) { wx /= wl; wz /= wl; }
    const tx = wx * maxSpeed, tz = wz * maxSpeed;
    const accel = this.onGround ? (wl > 0 ? 45 : 32) : 7;
    const dvx = tx - this.vel.x, dvz = tz - this.vel.z;
    const dl = Math.hypot(dvx, dvz);
    if (dl > 0 && (this.onGround || wl > 0)) {
      const k = Math.min(1, (accel * dt) / dl);
      this.vel.x += dvx * k;
      this.vel.z += dvz * k;
    }
    const vyBefore = this.vel.y;
    const wasGround = this.onGround;
    if (this.climb) {
      // escalada: primeiro sobe junto à face, depois avança sobre o topo
      const c = this.climb;
      c.t = Math.min(1, c.t + dt / c.dur);
      const up = Math.min(1, c.t / 0.65), over = Math.max(0, (c.t - 0.65) / 0.35);
      this.pos.x = c.from.x + (c.to.x - c.from.x) * over;
      this.pos.z = c.from.z + (c.to.z - c.from.z) * over;
      this.pos.y = c.from.y + (c.to.y - c.from.y) * up;
      this.vel.x = this.vel.y = this.vel.z = 0;
      this.onGround = false;
      if (c.t >= 1) {
        this.climb = null;
        this.onGround = true;
        if (c.to.tree) {
          this.perch = c.to;
          game.hud.center('NA COPA', 'Camuflado até atirar. Pule para descer.', 3);
        } else this.crouching = !world.canStand(this, STAND_H);
      }
    } else if (this.perch) {
      this.vel.x = this.vel.y = this.vel.z = 0;
      this.onGround = true; // apoiado no galho: a mira não sofre a penalidade de quem está no ar
      if (canMove && input.justPressed('Space')) { this.perch = null; this.onGround = false; }
    } else {
      // Espaço (ou o botão Pular) diante de algo alto o bastante escala; senão, pula
      let to = null;
      if (canMove && input.justPressed('Space')) {
        to = world.climbTarget(this, -Math.sin(this.yaw), -Math.cos(this.yaw));
        if (to) {
          this.climb = { from: { x: this.pos.x, y: this.pos.y, z: this.pos.z }, to, t: 0, dur: 0.3 + (to.y - this.pos.y) * 0.16 };
          this.vel.x = this.vel.y = this.vel.z = 0;
          game.audio.jump();
          game.noise(this.pos, 10, this);
        } else if (this.onGround && this.crouchT < 0.5) {
          this.vel.y = JUMP_V;
          this.onGround = false;
          game.audio.jump();
        }
      }
      if (!to) world.move(this, dt);
    }
    if (!this.climb && !wasGround && this.onGround && vyBefore < -3) {
      this.landKick = Math.min(0.12, -vyBefore * 0.012);
      game.audio.land(Math.min(0.7, -vyBefore * 0.06));
    }
    this.speed = Math.hypot(this.vel.x, this.vel.z);

    // passos
    if (this.onGround && this.speed > 1.2 && !this.crouching) {
      this.stepDist += this.speed * dt;
      const stride = this.sprinting ? 2.5 : 2.1;
      if (this.stepDist > stride) {
        this.stepDist = 0;
        game.audio.footstep(this.sprinting ? 0.45 : 0.25);
        game.noise(this.pos, this.sprinting ? 16 : 9, this);
      }
    }

    // ---- espadas: esquerdo corta, direito desfere golpe pesado ----
    if (def.melee) {
      this.ads = approach(this.ads, 0, dt * 8);
      this.zoomLevel = 0;
      const canSwing = canShoot && !this.sprinting && this.switchT <= 0 && w.cooldown <= 0;
      if (canSwing && (input.mouse.right || input.mouse.rightPressed)) game.meleeAttack(this, true);
      else if (canSwing && (input.mouse.left || input.mouse.leftPressed)) game.meleeAttack(this, false);
      this.landKick = damp(this.landKick, 0, 8, dt);
      this.shake = damp(this.shake, 0, 6, dt);
      this.recoilPitch = approach(this.recoilPitch, 0, 20 * dt);
      this.recoilYaw = approach(this.recoilYaw, 0, 20 * dt);
      return;
    }

    // ---- mira com o botão direito ----
    if (def.zoom) {
      if (input.mouse.rightPressed && canShoot && !w.reloading && !this.sprinting) {
        this.zoomLevel = (this.zoomLevel + 1) % (def.zoom.length + 1);
        game.audio.zoom();
      }
      if (this.sprinting || w.reloading) this.zoomLevel = 0;
      this.ads = approach(this.ads, 0, dt * 8);
    } else if (def.spin) {
      // minigun: o botão direito (ou o gatilho) gira os canos; não há mira
      this.ads = approach(this.ads, 0, dt * 8);
      this.zoomLevel = 0;
    } else {
      const want = input.mouse.right && !this.sprinting && !w.reloading && this.switchT <= 0;
      this.ads = approach(this.ads, want ? 1 : 0, dt * 7);
      this.zoomLevel = 0;
    }

    // ---- recarga ----
    if (input.justPressed('KeyR') && w.startReload()) {
      game.audio.reload(def);
      this.zoomLevel = 0;
    }

    // ---- disparo ----
    const trigger = input.mouse.left || input.mouse.leftPressed; // cliques curtos entre quadros também contam
    if (def.spin) {
      const was = w.overheated;
      w.updateSpin(dt, (trigger || input.mouse.right) && canShoot && !this.sprinting && !w.reloading && this.switchT <= 0);
      if (w.overheated && !was) game.audio.overheat();
      game.audio.spin(w.spinT, w.overheated);
    }
    if (!input.mouse.left && !input.mouse.leftPressed) w.triggerReleased = true;
    if (trigger && canShoot && !this.sprinting && this.switchT <= 0) {
      if (!w.reloading) {
        if (w.mag <= 0) {
          if (w.triggerReleased) {
            w.triggerReleased = false;
            game.audio.dryFire();
            if (w.startReload()) game.audio.reload(def);
          }
        } else if (w.cooldown <= 0 && (def.auto || w.triggerReleased) && w.spunUp) {
          w.triggerReleased = false;
          // armas muito rápidas podem ter mais de um tiro no mesmo quadro em aparelhos lentos
          let n = 0;
          do game.playerFire(this); while (def.auto && ++n < 3 && w.cooldown <= 0 && w.mag > 0 && w.spunUp && !game.bulletCam.active);
        }
      }
    }
    // recarga automática quando o pente esvazia
    if (w.mag === 0 && !w.reloading && w.cooldown <= 0 && !input.mouse.left && (w.reserve > 0 || w.infinite)) {
      if (w.startReload()) game.audio.reload(def);
    }

    // ---- granada acoplada ----
    if (def.gl && input.justPressed('KeyG') && canShoot && !this.sprinting && this.switchT <= 0 && !w.reloading) game.launcherFire(this);

    // ---- recuperação do recuo ----
    if (w.sinceShot > 0.09) {
      const rr = def.recoilRecover * dt;
      this.recoilPitch = approach(this.recoilPitch, 0, rr * (1.6 + Math.abs(this.recoilPitch) * 0.35));
      this.recoilYaw = approach(this.recoilYaw, 0, rr * (1.2 + Math.abs(this.recoilYaw) * 0.3));
    }
    this.landKick = damp(this.landKick, 0, 8, dt);
    this.shake = damp(this.shake, 0, 6, dt);
  }

  applyCamera(camera, dt) {
    const eye = this.eyeHeight();
    const bobAmt = this.onGround ? Math.min(1, this.speed / 5) : 0;
    this.bob += dt * (5 + this.speed * 1.4) * (bobAmt > 0.1 ? 1 : 0);
    const bobY = Math.sin(this.bob * 2) * 0.025 * bobAmt * (1 - this.ads * 0.8);
    camera.position.set(this.pos.x, this.pos.y + eye + bobY - this.landKick, this.pos.z);
    const sh = this.shake;
    camera.rotation.order = 'YXZ';
    camera.rotation.y = this.yaw + this.recoilYaw * DEG + (Math.random() - 0.5) * sh * 0.03;
    camera.rotation.x = clamp(this.pitch + this.recoilPitch * DEG, -1.55, 1.55) + (Math.random() - 0.5) * sh * 0.03;
    camera.rotation.z = Math.sin(this.bob) * 0.004 * bobAmt;
  }
}
