// Ponto de entrada: renderizador, laço principal e transições entre menu e partida.
import { renderHeat } from './termica.js';
import * as THREE from 'three';
import { settings, QUALITY, saveSettings } from './settings.js';
import { TouchControls, isTouchDevice, resolveTouchMode, watchInputKind } from './touch.js';
import { setupPWA } from './pwa.js';
import { ControlEditor } from './controleditor.js';
import { activeLayout, onLayoutChange } from './touchlayout.js';
import { Lobby } from './lobby.js';
import { Chat } from './chat.js';
import { buildMap, MAPS } from './map.js';
import { foliageTime, foliageWind, preloadScenery } from './cenario.js';
import { World } from './physics.js';
import { Nav } from './nav.js';
import { AudioEngine } from './audio.js';
import { Input } from './input.js';
import { Effects } from './effects.js';
import { ViewModel } from './viewmodel.js';
import { HeroModel, preloadCharacters } from './hero.js';
import { HUD } from './hud.js';
import { Game } from './game.js';
import { Menu } from './menu.js';
import { Net } from './net.js';
import { initGunEnvironment } from './guns.js';
import { WeaponPreview } from './preview.js';
import { showAgeNotice } from './idade.js';
import { showIntro } from './apresentacao.js';
import { activeLook, migrateProfiles } from './profiles.js';

class App {
  constructor() {
    showIntro(showAgeNotice);
    const canvas = document.getElementById('game');
    this.canvas = canvas;
    this.forceNoLock = new URLSearchParams(location.search).has('nolock');
    // celulares e tablets: sem captura de mouse, com controles na tela (ou conforme a escolha
    // do jogador em Configurações → Controles)
    this.touch = resolveTouchMode(settings.controlMode);
    this.noLock = this.forceNoLock || this.touch;
    document.body.classList.toggle('touch', this.touch);
    if (this.touch) {
      if (!settings.touchDefaults) {
        // primeira abertura no celular: qualidade mais leve para manter a fluidez
        settings.quality = 'media';
        settings.renderScale = 0.75;
        settings.touchDefaults = true;
        saveSettings();
      }
      // telefone (menor lado abaixo de 500 px): começa no gráfico leve, uma única vez; vale também para
      // quem já jogou com o antigo padrão "Média" e não muda quem escolheu outra qualidade
      if (!settings.phoneDefaults) {
        if (Math.min(window.screen.width, window.screen.height) < 500 && settings.quality === 'media') settings.quality = 'baixa';
        settings.phoneDefaults = true;
        saveSettings();
      }
    }
    // no gráfico leve do toque, sem suavização de bordas (vale a partir da próxima abertura)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !(this.touch && settings.quality === 'baixa'), powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoftShadowMap foi removido no three.js r18x
    this.renderer.autoClear = false;

    initGunEnvironment(this.renderer); // reflexos do metal das armas
    this.preview = new WeaponPreview(this.renderer);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(settings.fov, window.innerWidth / window.innerHeight, 0.05, 500);
    this.camera.rotation.order = 'YXZ';

    this.map = buildMap(this.scene, this.renderer, MAPS[settings.match.map] ? settings.match.map : 'ferrugem', settings.quality === 'baixa');
    this.nv = false;
    this.world = new World(this.map.boxes, this.map.half);
    this.world.trees = this.map.trees;
    this.nav = new Nav(this.map.walk);
    this.audio = new AudioEngine();
    this.input = new Input(canvas);
    this.effects = new Effects(this.scene);
    this.viewmodel = new ViewModel();
    this.hud = new HUD(this.map);
    this.game = new Game({
      scene: this.scene, camera: this.camera, world: this.world, nav: this.nav, map: this.map,
      audio: this.audio, input: this.input, effects: this.effects, viewmodel: this.viewmodel, hud: this.hud,
    });
    this.net = new Net();
    this.game.net = this.net;
    this.net.onMessage = (peerId, msg) => this.onNetMessage(peerId, msg);
    this.net.onPeerLost = (id, name) => {
      if (this.game.active && this.game.isHost) this.game.removePeer(id, name);
      this.lobby.peerLeft(name);
    };
    this.net.onHostLost = () => {
      this.toast('A conexão com o anfitrião foi encerrada.');
      if (this.state !== 'menu') this.quitToMenu();
      this.lobby.reset();
      if (this.menu.current === 'screen-coop') this.lobby.status('A sala foi encerrada pelo anfitrião ou a conexão caiu.', true);
    };
    this.net.onPeersChange = () => this.lobby.syncPeers();
    migrateProfiles(); // dados de perfis de versões anteriores são apagados do aparelho
    this.menu = new Menu(this);
    watchInputKind(this, () => settings.controlMode || 'auto');
    this.lobby = new Lobby(this);
    this.chat = new Chat(this);
    this.touchUI = this.touch ? new TouchControls(this) : null;
    this.ctlEditor = new ControlEditor(this);
    // perfil salvo ou trocado no editor: a partida passa a usar o novo layout na hora
    onLayoutChange(() => {
      if (this.touchUI) this.touchUI.relayout();
      this.lockOrientation();
      this.updateRotateHint();
    });
    const orientCheck = () => this.updateRotateHint();
    window.addEventListener('resize', orientCheck);
    window.addEventListener('orientationchange', () => setTimeout(orientCheck, 250));
    this.updateRotateHint();
    this.state = 'menu';
    this.menuT = 0;
    this.suppressPause = false;
    this.lastConfig = null;

    this.input.onLockChange = (locked) => {
      // pedido de captura atendido depois de a partida já ter sido encerrada: solta o ponteiro
      // para os cliques voltarem aos menus
      if (locked && (this.state !== 'playing' || this.noLock)) { this.suppressPause = true; this.input.exitLock(); if (this.noLock) this.input.locked = this.state === 'playing'; return; }
      if (locked || this.noLock) return;
      if (this.suppressPause) { this.suppressPause = false; return; }
      if (this.state === 'playing') this.pause();
    };
    // Se a captura do ponteiro for recusada (ex.: página dentro de um iframe), o jogo
    // passa a um modo alternativo: a mira segue o movimento do mouse e Esc/P pausam.
    this.input.onLockError = () => {
      if (this.noLock) return;
      this.lockFails = (this.lockFails || 0) + 1;
      if (this.lockFails >= 2 || window.self !== window.top) {
        this.noLock = true;
        this.fallbackMouse = true;
        if (this.state === 'playing') this.input.locked = true;
        this.toast('Captura do mouse indisponível: modo alternativo ativo. Use Esc ou P para pausar.');
      } else if (this.state === 'playing') {
        this.pause('O navegador recusou a captura do mouse. Aguarde um instante e clique em Continuar.');
      }
    };
    window.addEventListener('keydown', (e) => {
      if (this.fallbackMouse && this.state === 'playing' && (e.code === 'Escape' || e.code === 'KeyP')) this.pause();
    });
    this.game.onMatchEnd = (r) => this.endMatch(r);
    this.viewmodel.setLook(activeLook());

    // o áudio só pode iniciar após um gesto do usuário
    const unlock = () => {
      this.audio.init();
      this.applyAudio();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.pause();
      this.updateBackgroundTicker();
    });

    this.applySettings();
    this.last = performance.now();
    this.renderer.setAnimationLoop((t) => this.frame(t));
    window.__vertice = this; // útil para depuração no console
  }

  // Perfil ativo mudou: atualiza mangas da arma em primeira pessoa e o rótulo do menu.
  onProfileChange() {
    this.viewmodel.setLook(activeLook());
    this.menu.updateProfileLabel();
  }

  // ---------- mapas ----------
  // Troca o cenário: descarta o atual e monta o escolhido, com colisores e navegação novos.
  loadMap(id) {
    if (!MAPS[id]) id = 'ferrugem';
    const low = settings.quality === 'baixa';
    if (this.map && this.map.id === id && this.map.low === low) return;
    this.setNightVision(false);
    this.game.cleanup();
    this.effects.clear();
    this.map.dispose();
    this.map = buildMap(this.scene, this.renderer, id, low);
    this.world = new World(this.map.boxes, this.map.half);
    this.world.trees = this.map.trees;
    this.nav = new Nav(this.map.walk);
    this.game.map = this.map;
    this.game.world = this.world;
    this.game.nav = this.nav;
    this.hud.map = this.map;
    this.applySettings();
  }

  // Óculos de visão noturna (só no mapa noturno): amplificam a pouca luz e tingem a imagem de verde.
  setNightVision(on) {
    on = !!on && !!this.map.night;
    if (this.nv === on) return;
    this.nv = on;
    document.getElementById('app').classList.toggle('nv', on);
    this.sight = undefined;
    this.map.hemi.intensity = this.map.baseHemi * (on ? 3 : 1);
    this.hud.setNightVision(on, this.map.night);
    if (this.audio.ctx) {
      this.audio.beep(on ? 1400 : 700, 0.08, 0.1);
      if (on) setTimeout(() => this.audio.beep(2100, 0.25, 0.06), 90);
    }
  }

  // ---------- configurações ----------
  applySettings() {
    const q = QUALITY[settings.quality] || QUALITY.alta;
    const r = this.renderer;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, q.pixelRatio) * settings.renderScale * (this.autoScale ??= 1);
    r.setPixelRatio(this.pixelRatio);
    if (r.shadowMap.enabled !== q.shadows) {
      r.shadowMap.enabled = q.shadows;
      this.scene.traverse((o) => {
        if (!o.material) return;
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; });
      });
    }
    const sun = this.map.sun;
    sun.castShadow = q.shadows;
    if (sun.shadow.mapSize.x !== q.shadowSize) {
      sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    this.map.interiorLights.forEach((l) => { l.visible = q.lights; });
    this.effects.density = q.particles;
    this.effects.gore = settings.gore;
    if (!this.game.active) this.game.currentFov = settings.fov;
    this.hud.applySettings();
    this.applyAudio();
    this.resize();
  }

  applyAudio() {
    this.audio.setVolumes(settings.master, settings.sfx, settings.music);
    // no menu as seções se revezam sozinhas; na partida o jogo dita a intensidade
    if (this.state !== 'playing' && this.state !== 'paused') this.audio.setMusicIntensity(null);
    if (!this.audio.ctx) return;
    const wantMusic = settings.music > 0 && (this.state !== 'playing' || settings.musicInGame);
    if (wantMusic) this.audio.startMusic(); else this.audio.stopMusic();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.viewmodel.setAspect(w / h);
    this.game.renderHeight = h * this.pixelRatio;
    this.effects.setScale(h * this.pixelRatio, this.camera.fov);
  }

  toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this.toastId);
    this.toastId = setTimeout(() => t.classList.remove('show'), 2600);
  }

  // ---------- simulação com a aba oculta ----------
  // O navegador congela requestAnimationFrame em abas ocultas. Em cooperativo isso pararia
  // a partida de todos, então um Web Worker (cujos temporizadores não são congelados)
  // passa a ditar o ritmo da simulação enquanto a aba estiver em segundo plano.
  updateBackgroundTicker() {
    const want = document.hidden && this.net.active && this.game.active && this.game.coop;
    if (want && !this.bgOn) {
      this.bgOn = true;
      this.bgLast = performance.now();
      try {
        if (!this.bgWorker) {
          const src = 'let id=null;onmessage=(e)=>{clearInterval(id);if(e.data>0)id=setInterval(()=>postMessage(0),e.data);};';
          this.bgWorker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
          this.bgWorker.onmessage = () => this.backgroundTick();
        }
        this.bgWorker.postMessage(33);
      } catch (e) {
        this.bgWorker = null;
        this.bgInterval = setInterval(() => this.backgroundTick(), 33);
      }
    } else if (!want && this.bgOn) {
      this.bgOn = false;
      if (this.bgWorker) this.bgWorker.postMessage(0);
      if (this.bgInterval) { clearInterval(this.bgInterval); this.bgInterval = null; }
      this.last = performance.now();
    }
  }

  backgroundTick() {
    if (!this.bgOn || !this.game.active || !this.game.coop) return;
    const now = performance.now();
    let dt = Math.min(1, (now - this.bgLast) / 1000);
    this.bgLast = now;
    this.game.inputBlocked = true;
    while (dt > 0.0001) { const step = Math.min(0.05, dt); this.game.update(step); dt -= step; }
  }

  // ---------- rede ----------
  onNetMessage(peerId, msg) {
    if (this.net.role === 'host') {
      if (this.lobby.isLobbyMsg(msg.t)) this.lobby.hostHandle(peerId, msg);
      else if (this.game.active && this.game.coop) this.game.hostHandle(peerId, msg);
      return;
    }
    if (msg.t === 'lobby') this.lobby.onLobby(msg);
    else if (msg.t === 'chat') this.lobby.onChat(msg);
    else if (msg.t === 'full') this.lobby.onFull();
    else if (msg.t === 'start') this.startCoopClient(msg);
    else if (msg.t === 'bye') this.net.lost(0);
    else if (this.game.active && this.game.isClient) this.game.clientHandle(msg);
  }

  startCoopClient(msg) {
    this.audio.init();
    this.lastConfig = null;
    this.menu.hideAll();
    this.loadMap(msg.config.map || 'ferrugem');
    this.setNightVision(false);
    this.game.startClient(msg);
    this.hud.setNightVision(false, this.map.night);
    if (this.map.night) this.toast('Mapa noturno: pressione X para ligar os óculos de visão noturna.');
    this.updateBackgroundTicker();
    this.input.enabled = true;
    this.state = 'playing';
    this.applyAudio();
    // sem um clique do jogador o navegador não libera a captura do mouse
    if (this.noLock) this.lockPointer();
    else this.pause('A partida começou! Clique em Continuar para entrar.');
  }

  // Troca o modo de controle sem recarregar a página (Configurações → Controles).
  applyControlMode() {
    const touch = resolveTouchMode(settings.controlMode);
    if (touch === this.touch) return touch;
    this.touch = touch;
    this.noLock = this.forceNoLock || touch;
    document.body.classList.toggle('touch', touch);
    if (touch && !this.touchUI) {
      this.touchUI = new TouchControls(this);
    } else if (!touch && this.touchUI) {
      this.touchUI.destroy();
      this.touchUI = null;
      document.body.classList.remove('rotate');
    }
    this.input.locked = false;
    this.updateRotateHint();
    this.menu.updateFoot();
    this.resize();
    return touch;
  }

  // ---------- tela cheia ----------
  // Precisa partir de um toque ou clique; no iPhone o Safari não oferece tela cheia para páginas
  // (o app instalado na Tela de Início já abre em tela cheia).
  enterFullscreen() {
    const doc = document;
    if (doc.fullscreenElement || doc.webkitFullscreenElement) return;
    const el = doc.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) return;
    const lock = () => this.lockOrientation();
    try {
      const p = req.call(el, { navigationUI: 'hide' });
      if (p && p.then) p.then(lock).catch(() => {}); else lock();
    } catch (e) { /* navegador recusou */ }
  }

  // Trava a orientação conforme o perfil de controles (só funciona em tela cheia no Android).
  lockOrientation() {
    const want = activeLayout().orient;
    try {
      const o = screen.orientation;
      if (!o) return;
      if (want === 'any') { if (o.unlock) o.unlock(); return; }
      const doc = document;
      if ((doc.fullscreenElement || doc.webkitFullscreenElement) && o.lock) o.lock(want).catch(() => {});
    } catch (e) { /* orientação livre */ }
  }

  // Aviso para girar o aparelho apenas quando o perfil exige uma orientação diferente da atual.
  updateRotateHint() {
    if (!this.touch) { document.body.classList.remove('rotate'); return; }
    const want = activeLayout().orient;
    const land = window.innerWidth >= window.innerHeight;
    const wrong = (want === 'landscape' && !land) || (want === 'portrait' && land);
    document.body.classList.toggle('rotate', wrong);
    const t = document.getElementById('rotate-text');
    if (t) t.textContent = want === 'portrait' ? 'Gire o aparelho para a vertical' : 'Gire o aparelho para a horizontal';
  }

  toggleFullscreen() {
    const doc = document;
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
      if (exit) try { exit.call(doc); } catch (e) { /* já saiu */ }
    } else this.enterFullscreen();
  }

  // ---------- transições ----------
  lockPointer() {
    if (this.touchUI) { this.touchUI.show(true); this.enterFullscreen(); }
    if (this.noLock) { this.input.locked = true; return; }
    this.input.requestLock();
  }

  releasePointer() {
    if (this.touchUI) this.touchUI.show(false);
    if (this.noLock) {
      this.input.locked = false;
      // um pedido de captura antigo pode ter sido atendido depois: solta mesmo assim
      if (document.pointerLockElement) { this.suppressPause = true; this.input.exitLock(); }
      return;
    }
    if (document.pointerLockElement) {
      this.suppressPause = true;
      this.input.exitLock();
    }
  }

  startMatch(cfg) {
    this.audio.init();
    cfg = { ...cfg };
    this.lastConfig = { ...cfg };
    this.menu.hideAll();
    this.loadMap(cfg.map || 'ferrugem');
    this.viewmodel.setLook(cfg.mode === 'story' ? { uniform: 'swat' } : activeLook());
    this.setNightVision(false);
    this.game.start(cfg);
    this.state = 'playing';
    this.hud.setNightVision(false, this.map.night);
    if (this.map.night) this.toast('Mapa noturno: pressione X para ligar os óculos de visão noturna.');
    this.updateBackgroundTicker();
    this.input.enabled = true;
    this.applyAudio();
    this.lockPointer();
  }

  pause(note) {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.game.paused = true;
    this.game.closeScope(); // o menu nunca fica atrás da ocular da luneta
    this.input.enabled = false;
    this.releasePointer();
    this.menu.showPause(note);
    this.applyAudio();
  }

  resume() {
    if (!this.game.active) return;
    this.menu.hideAll();
    this.state = 'playing';
    this.game.paused = false;
    this.input.enabled = true;
    this.applyAudio();
    this.lockPointer();
  }

  openIngameLoadout() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.game.paused = true;
    this.game.closeScope();
    this.input.enabled = false;
    this.releasePointer();
    this.menu.openLoadout('ingame');
  }

  // Multijogador: depois da partida, todos voltam para a sala sem desconectar.
  backToRoom() {
    this.setNightVision(false);
    this.game.cleanup();
    this.effects.clear();
    this.hud.show(false);
    this.state = 'menu';
    this.input.enabled = false;
    this.releasePointer();
    this.menu.reset('screen-coop');
    this.lobby.matchOver();
    this.lobby.open();
    this.applyAudio();
  }

  restart() {
    if (this.net.active && this.state === 'ended') { this.backToRoom(); return; }
    if (this.net.role === 'guest') { this.backToRoom(); return; }
    if (this.lastConfig) this.startMatch({ ...this.lastConfig, intro: false }); // na repetição, direto para a ação
  }

  quitToMenu() {
    if (this.net.active) this.net.close();
    if (this.lobby) this.lobby.reset();
    this.setNightVision(false);
    this.game.cleanup();
    this.effects.clear();
    this.hud.show(false);
    this.state = 'menu';
    this.input.enabled = false;
    this.releasePointer();
    this.menu.reset('screen-main');
    this.applyAudio();
  }

  endMatch(r) {
    if (this.net.active) this.lobby.matchOver();
    this.state = 'ended';
    this.input.enabled = false;
    this.releasePointer();
    this.hud.show(false);
    this.menu.showEnd(r);
    this.applyAudio();
  }

  // ---------- laço ----------
  // Aparelho lento: a resolução cai aos poucos (até 60%). No toque a meta é ~32 quadros por segundo e,
  // se a resolução mínima não bastar, a qualidade passa para "Baixa".
  adaptResolution(dt) {
    if (this.state !== 'playing' || !this.map.scenery || dt > 0.5) { this.slowT = this.slowN = 0; return; }
    this.slowT += dt; this.slowN++;
    if (this.slowT < 2.5) return;
    const mean = this.slowT / this.slowN;
    this.slowT = this.slowN = 0;
    if (mean < (this.touch ? 0.031 : 0.036)) return;
    if (this.autoScale > 0.6) this.autoScale = Math.max(0.6, this.autoScale * 0.85);
    else if (this.touch && settings.quality !== 'baixa') {
      settings.quality = 'baixa';
      saveSettings();
      this.toast('Gráfico reduzido para manter a fluidez. Ajuste em Configurações → Gráficos.');
    } else return;
    this.applySettings();
  }

  frame(now) {
    let dt = (now - this.last) / 1000;
    this.last = now;
    this.adaptResolution(dt);
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;

    document.body.classList.toggle('ingame', this.state === 'playing');
    if (this.state === 'playing') {
      if (this.touchUI && this.game.active) this.touchUI.sync(this.game);
      this.game.inputBlocked = false;
      if (this.input.justPressed('KeyX') && this.map.night && !this.game.cine && this.game.player && this.game.player.alive) this.setNightVision(!this.nv);
      if (this.net.active && !this.chat.isOpen && (this.input.justPressed('Enter') || this.input.justPressed('KeyT'))) { this.chat.open(); this.input.keys.clear(); }
      if (this.input.justPressed('KeyB') && !this.game.bulletCam.active && !this.game.cine) this.openIngameLoadout();
      else this.game.update(dt);
    } else if (this.state === 'paused' && this.game.active && this.game.coop) {
      // cooperativo: a partida segue enquanto o menu está aberto
      this.game.inputBlocked = true;
      this.game.update(dt);
    } else if (this.state === 'menu' || this.state === 'ended') {
      this.menuT += dt;
      const a = this.menuT * 0.045 + 0.6;
      this.camera.position.set(Math.cos(a) * 34, 15 + Math.sin(this.menuT * 0.2) * 2, Math.sin(a) * 34);
      this.camera.lookAt(0, 1.5, 0);
      if (this.camera.fov !== settings.fov) { this.camera.fov = settings.fov; this.camera.updateProjectionMatrix(); }
      this.effects.update(dt);
    }

    if (this.menu.current === 'screen-loadout') this.menu.tickPreview(dt);
    if (this.menu.current === 'screen-profile') this.menu.tickProfile(dt);

    foliageTime.value += dt;
    foliageWind.value = 0.35 + Math.min(1.3, (this.game.wind ? this.game.wind.speed : 2) * 0.16);
    this.map.followSun(this.camera, this.state === 'menu' || this.state === 'ended');
    HeroModel.eye.copy(this.camera.position);
    HeroModel.zoom = Math.tan((this.camera.fov * Math.PI) / 360) / 0.7;
    const r = this.renderer;
    // sombras do sol refeitas em quadros alternados: metade do custo, sem diferença visível
    this.odd = !this.odd;
    r.shadowMap.autoUpdate = false;
    r.shadowMap.needsUpdate = this.odd || !this.map.sun.shadow.map;
    r.clear();
    // nas cenas, os óculos saem dos olhos; à noite, a câmera clareia por conta própria
    const cine = this.state === 'playing' || this.state === 'paused' ? this.game.cine : null;
    if (cine && this.nv) this.setNightVision(false);
    const sight = this.state === 'playing' || this.state === 'paused' ? this.game.sightMode() : '';
    if (sight !== this.sight) {
      this.sight = sight;
      const cl = document.getElementById('app').classList;
      cl.toggle('termica', sight === 'termica');
      cl.toggle('nv', this.nv || sight === 'noturna');
      if (this.map.night) this.map.hemi.intensity = this.map.baseHemi * (this.nv || sight ? 3 : 1);
    }
    // miras eletrônicas: a noturna amplia a luz; a térmica escurece o cenário e pinta os corpos de branco
    const gain = sight === 'termica' ? (this.map.night ? 2.4 : 0.42) : sight === 'noturna' ? (this.map.night ? 4.5 : 0.9) : cine ? cine.gain : this.nv ? 4.5 : 1;
    r.toneMappingExposure = this.map.exposure * gain;
    r.render(this.scene, this.camera);
    if (sight === 'termica') renderHeat(r, this.scene, this.camera, this.game);
    const inGame = (this.state === 'playing' || this.state === 'paused') && this.game.active && this.game.player && this.game.player.alive && !this.game.bulletCam.active && !this.game.cine;
    if (inGame) {
      r.clearDepth();
      r.toneMappingExposure = this.map.vmLight * (this.nv ? 5 : 1); // a arma acompanha a luz do mapa
      r.render(this.viewmodel.scene, this.viewmodel.camera);
    }
    this.input.endFrame();

    if (!this.loaded) {
      this.loaded = true;
      document.getElementById('loading').classList.add('done');
      preloadCharacters(); // os corpos já ficam prontos antes da primeira partida
    }
  }
}

setupPWA();

try {
  new App();
} catch (e) {
  console.error(e);
  const l = document.getElementById('loading');
  if (l) l.querySelector('p').textContent = `Falha ao iniciar o WebGL: ${e.message}`;
}
