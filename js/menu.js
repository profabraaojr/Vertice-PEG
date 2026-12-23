// Navegação entre telas, opções de partida, seleção de armas e configurações.
import { settings, saveSettings, resetSettings } from './settings.js';
import { Guia } from './guia.js';
import { drawStats } from './grafico.js';
import { OPTICS, MUZZLES, COLORS, SLOTS, cleanFit, fitted, fitOf } from './acessorios.js';
import { WEAPONS, PRIMARY_IDS, HEAVY_IDS, SECONDARY_IDS, MELEE_IDS, MODE_INFO, weaponStats, TEAMS, storyKit } from './config.js';
import { EMBEDDED, BLOCKED_MSG } from './net.js';
import { MAPS, MAP_IDS } from './map.js';
import { pwa, isStandalone, platform, promptInstall } from './pwa.js';
import { CAMPAIGN, missionById, storyProgress, campaignTotals, starText } from './story.js';
import { isTouchDevice } from './touch.js';
import { trainingBest } from './training.js';
import { progress, reportMatch, fetchTop100, deleteMine, rankingConfigured } from './ranking.js';
import { HEROES, FACES, SKINS, EYES, HAIRS, HAIR_COLORS, CAMOS, HEADGEAR, FACEGEAR, GEAR_COLORS, gearConflict, getLook, defaultLook, sanitizeLook, activeProfile, camoCanvas, cleanNickname, nicknameProblem, saveProfile, deleteProfile } from './profiles.js';

const $ = (id) => document.getElementById(id);
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

// imagens das missões (capturadas no próprio jogo); caminhos literais: o build as embute no arquivo único
const MISSION_IMG = { m1: 'assets/historia/m1.webp', m2: 'assets/historia/m2.webp', m3: 'assets/historia/m3.webp', m4: 'assets/historia/m4.webp' };
const DIFF = { recruta: 'Recruta', soldado: 'Soldado', veterano: 'Veterano' };

export class Menu {
  constructor(app) {
    this.app = app;
    this.stack = [];
    this.current = 'screen-main';
    this.loSel = { ...settings.loadout };
    this.loFit = { ...(settings.loadout.fit || {}) };
    this.loContext = 'main';
    this.loFocus = this.loSel.primary;

    document.querySelectorAll('#menus [data-action]').forEach((b) => {
      b.addEventListener('click', () => { app.audio.init(); app.audio.uiClick(); this.action(b.dataset.action); });
    });
    document.getElementById('menus').addEventListener('mouseover', (e) => {
      const t = e.target.closest('.btn, .mode-card, .wcard');
      if (t && t !== this.lastHover) { this.lastHover = t; app.audio.uiHover(); }
    });
    this.initPlay();
    this.initProfiles();
    this.initInstall();
    this.initSettings();
    this.buildLoadout();
    this.guide = new Guia(this);
  }

  show(id, push = true) {
    if (push && this.current && this.current !== id) this.stack.push(this.current);
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    this.current = id;
  }

  hideAll() {
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
    this.current = null;
    this.stack = [];
  }

  reset(id) {
    this.stack = [];
    this.current = null;
    this.show(id, false);
  }

  back() {
    const prev = this.stack.pop();
    if (prev) this.show(prev, false);
    else if (this.app.state === 'paused') this.show('screen-pause', false);
    else this.show('screen-main', false);
  }

  action(a) {
    const app = this.app;
    switch (a) {
      case 'play': this.show('screen-play'); break;
      case 'profile': this.openProfiles(); break;
      case 'ranking': this.openRanking(); break;
      case 'install': this.openInstall(); break;
      case 'story': if (app.state === 'ended') app.quitToMenu(); this.openStory(); break;
      case 'story-start': this.startStory(); break;
      case 'story-next': if (this.nextMission) { this.storySel = this.nextMission; app.quitToMenu(); this.openStory(); } break;
      case 'campaign': this.showFinal(null); break;
      case 'final-report': this.reset('screen-end'); break;
      case 'training': if (app.state === 'ended') app.quitToMenu(); this.openTraining(); break;
      case 'miras': this.guide.open(); break;
      case 'miras-treino': { const id = this.trainOpt.rifle; this.guide.openFor(id, (settings.loadout.fit || {})[id]); break; }
      case 'miras-treinar': this.guide.train(); break;
      case 'train-range': this.startTraining('range'); break;
      case 'train-dojo': this.startTraining('dojo'); break;
      case 'coop': this.openCoop(); break;
      case 'quick-training': app.startMatch({ map: settings.match.map, mode: 'training', bots: 6, difficulty: settings.match.difficulty, botsShoot: true, timeLimit: 0, scoreLimit: 0, rounds: 0 }); break;
      case 'loadout': this.openLoadout('main'); break;
      case 'loadout-from-play': this.openLoadout('play'); break;
      case 'loadout-ingame': this.openLoadout('ingame'); break;
      case 'loadout-story': this.openLoadout('story'); break;
      case 'story-kit-reset': if (settings.storyLoadouts) { delete settings.storyLoadouts[this.storySel]; saveSettings(); } this.openStory(); break;
      case 'loadout-confirm': this.confirmLoadout(); break;
      case 'settings': this.syncSettings(); this.show('screen-settings'); break;
      case 'controls': this.show('screen-controls'); break;
      case 'ctl-editor': app.ctlEditor.open(); break;
      case 'back': this.back(); break;
      case 'start': app.startMatch(this.matchConfig()); break;
      case 'resume': app.resume(); break;
      case 'restart': app.restart(); break;
      case 'quit': app.quitToMenu(); break;
      case 'reset-settings':
        resetSettings();
        this.syncSettings();
        app.applySettings();
        app.toast('Configurações restauradas.');
        break;
      default: break;
    }
  }

  // ---------- seleção de partida ----------
  matchConfig() {
    const m = settings.match;
    return { map: m.map, mode: m.mode, bots: m.bots, difficulty: m.difficulty, timeLimit: m.timeLimit, scoreLimit: m.scoreLimit, rounds: m.rounds, botsShoot: m.botsShoot };
  }

  initPlay() {
    const cards = $('map-cards');
    MAP_IDS.forEach((id) => {
      const m = MAPS[id];
      const el = document.createElement('button');
      el.className = 'map-card';
      el.dataset.map = id;
      el.innerHTML = '<small></small><b></b>';
      el.querySelector('small').textContent = m.tag;
      el.querySelector('b').textContent = m.name;
      el.addEventListener('click', () => {
        this.app.audio.uiClick();
        settings.match.map = id;
        saveSettings();
        this.syncPlay();
        if (this.app.state === 'menu') this.app.loadMap(id); // mostra o mapa escolhido ao fundo
      });
      cards.appendChild(el);
    });
    document.querySelectorAll('.mode-card').forEach((card) => {
      card.querySelector('p').textContent = MODE_INFO[card.dataset.mode].desc;
      card.addEventListener('click', () => { settings.match.mode = card.dataset.mode; saveSettings(); this.syncPlay(); });
    });
    const bindRange = (id, out, key, fmt = (v) => v) => {
      const el = $(id);
      el.addEventListener('input', () => {
        settings.match[key] = Number(el.value);
        $(out).textContent = fmt(settings.match[key]);
        saveSettings();
      });
    };
    bindRange('opt-bots', 'out-bots', 'bots');
    bindRange('opt-rounds', 'out-rounds', 'rounds');
    bindRange('opt-score', 'out-score', 'scoreLimit');
    bindRange('opt-time', 'out-time', 'timeLimit');
    $('opt-diff').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      settings.match.difficulty = b.dataset.v; saveSettings(); this.syncPlay();
    }));
    $('opt-botshoot').addEventListener('change', (e) => { settings.match.botsShoot = e.target.checked; saveSettings(); });
    this.syncPlay();
  }

  syncPlay() {
    const m = settings.match;
    document.querySelectorAll('.mode-card').forEach((c) => c.classList.toggle('active', c.dataset.mode === m.mode));
    if (!MAPS[m.map]) m.map = 'ferrugem';
    document.querySelectorAll('.map-card').forEach((c) => c.classList.toggle('active', c.dataset.map === m.map));
    $('map-desc').textContent = `${MAPS[m.map].name}: ${MAPS[m.map].desc}`;
    document.querySelectorAll('.opts [data-for]').forEach((o) => o.classList.toggle('hidden', o.dataset.for !== m.mode));
    const set = (id, out, v) => { $(id).value = v; $(out).textContent = v; };
    set('opt-bots', 'out-bots', m.bots);
    set('opt-rounds', 'out-rounds', m.rounds);
    set('opt-score', 'out-score', m.scoreLimit);
    set('opt-time', 'out-time', m.timeLimit);
    $('opt-diff').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.v === m.difficulty));
    $('opt-botshoot').checked = m.botsShoot;
  }

  // ---------- seleção de armas ----------
  buildLoadout() {
    const mk = (ids, box, slot) => {
      box.innerHTML = '';
      ids.forEach((id) => {
        const def = WEAPONS[id];
        const b = document.createElement('button');
        b.className = 'wcard';
        b.dataset.id = id;
        b.innerHTML = `<small></small><b></b><canvas></canvas>`;
        b.querySelector('small').textContent = def.category;
        b.querySelector('b').textContent = def.name;
        b.addEventListener('click', () => { this.app.audio.uiClick(); this.loSel[slot] = id; this.loFocus = id; this.renderLoadout(); });
        b.addEventListener('mouseenter', () => { this.loFocus = id; this.renderDetail(); });
        box.appendChild(b);
      });
    };
    mk([...PRIMARY_IDS, ...HEAVY_IDS], $('lo-primary'), 'primary');
    mk(SECONDARY_IDS, $('lo-secondary'), 'secondary');
    mk(MELEE_IDS, $('lo-melee'), 'melee');
  }

  openLoadout(ctx) {
    this.loContext = ctx;
    const game = this.app.game;
    this.loSel = ctx === 'ingame' && game.player ? { ...(game.pendingLoadout || game.player.loadout) } : ctx === 'story' ? this.missionKit(this.storySel) : { ...settings.loadout };
    this.loFit = { ...(settings.loadout.fit || {}) };
    if (!this.loSel.melee) this.loSel.melee = 'katana';
    this.loFocus = this.loSel.primary;
    const btn = $('lo-confirm');
    btn.textContent = ctx === 'play' ? 'Iniciar partida' : ctx === 'ingame' ? 'Equipar e voltar' : ctx === 'story' ? 'Usar nesta missão' : 'Salvar';
    let note = 'Escolha uma arma principal, uma pistola e uma lâmina. Abaixo da prévia, troque a mira e a boca do cano.';
    if (ctx === 'story') note = `Armas para a missão ${missionById(this.storySel).n}, ${missionById(this.storySel).title}. A escolha fica guardada só para ela; miras e bocas do cano valem no jogo todo.`;
    if (ctx === 'ingame' && !game.canChangeLoadoutNow()) note = 'Fora da fase de preparação: a escolha valerá na próxima rodada.';
    else if (ctx === 'ingame' && game.config.mode === 'ffa') note = 'Nos primeiros segundos após renascer a troca é imediata; depois, vale no próximo renascimento.';
    $('loadout-note').textContent = note;
    if (ctx === 'ingame') this.reset('screen-loadout'); else this.show('screen-loadout');
    this.previewYaw = 0.5;
    this.previewAuto = 0;
    requestAnimationFrame(() => {
      // miniaturas 3D dos cartões (desenhadas uma vez por abertura)
      // peças carregadas depois (manoplas): refaz a miniatura e a prévia
      this.app.preview.onGunReady = (id) => {
        const cv = document.querySelector(`.wcard[data-id="${id}"] canvas`);
        if (!cv || !cv.clientWidth) return;
        this.app.preview.render(this.fitDef(id), cv, 0.32, 0.1);
        if (this.loFocus === id) this.renderDetail();
      };
      document.querySelectorAll('.wcard').forEach((c) => this.app.preview.render(this.fitDef(c.dataset.id), c.querySelector('canvas'), 0.32, 0.1));
      this.renderLoadout();
    });
  }

  renderLoadout() {
    document.querySelectorAll('.wcard').forEach((c) => {
      const id = c.dataset.id;
      c.classList.toggle('active', this.loSel.primary === id || this.loSel.secondary === id || this.loSel.melee === id);
    });
    this.renderDetail();
  }

  fitDef(id) { return fitted(WEAPONS[id], this.loFit && this.loFit[id]); }

  // escolha de mira e de dispositivo de boca da arma em foco
  renderFits(box, id) {
    const s = SLOTS[id], root = box.querySelector('.fits');
    if (!s) { root.remove(); return; }
    const cur = cleanFit(id, this.loFit[id]), base = WEAPONS[id];
    for (const [k, title, table, list, orig] of [['o', 'Mira', OPTICS, s.o, base.optic], ['m', 'Boca do cano', MUZZLES, s.m, base.suppressed ? 'Supressor original' : 'Original'], ['c', 'Pintura', COLORS, s.c || [], '']]) {
      if (!list.length) continue;
      const h = document.createElement('h5'), row = document.createElement('div'), info = document.createElement('p');
      h.textContent = title; row.className = 'chips'; info.className = 'fit-info';
      info.textContent = cur[k] ? table[cur[k]].info : k === 'o' ? `Original: ${orig}.` : k === 'c' ? 'Cores originais da arma.' : 'Sem acessório.';
      for (const x of ['', ...list]) {
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.fit = `${k}:${x}`;
        b.textContent = x ? table[x].name : 'Original';
        b.classList.toggle('active', cur[k] === x);
        b.setAttribute('aria-pressed', String(cur[k] === x));
        b.addEventListener('click', () => {
          this.app.audio.uiClick();
          this.loFit[id] = { ...cur, [k]: x };
          const card = document.querySelector(`.wcard[data-id="${id}"] canvas`);
          if (card) this.app.preview.render(this.fitDef(id), card, 0.32, 0.1);
          this.renderDetail();
        });
        row.appendChild(b);
      }
      root.append(h, row, info);
    }
  }

  renderDetail() {
    const def = this.fitDef(WEAPONS[this.loFocus] ? this.loFocus : this.loSel.primary);
    const box = $('lo-detail');
    const st = weaponStats(def);
    box.innerHTML = `<div class="cat"></div><h3></h3><canvas id="lo-preview" title="Arraste para girar"></canvas><div class="fits"></div><p></p><div class="bars"></div><div class="specs"></div>`;
    this.previewDef = def;
    const cv = box.querySelector('canvas');
    cv.addEventListener('pointerdown', (e) => { this.previewDrag = { x: e.clientX, yaw: this.previewYaw }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => { if (this.previewDrag) this.previewYaw = this.previewDrag.yaw + (e.clientX - this.previewDrag.x) * 0.012; });
    const end = () => { this.previewDrag = null; };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    box.querySelector('.cat').textContent = def.category;
    box.querySelector('h3').textContent = def.name;
    box.querySelector('p').textContent = def.desc;
    this.renderFits(box, def.id);
    const bars = box.querySelector('.bars');
    for (const [k, v] of Object.entries(st)) {
      const row = document.createElement('div');
      row.className = 'stat';
      row.innerHTML = `<span></span><div class="bar"><i></i></div><em></em>`;
      row.querySelector('span').textContent = k;
      row.querySelector('i').style.width = `${Math.round(v * 100)}%`;
      row.querySelector('em').textContent = Math.round(v * 100);
      bars.appendChild(row);
    }
    const specs = def.melee ? [
      ['Corte', def.damage],
      ['Golpe pesado', def.heavyDamage],
      ['Pelas costas', `${def.damage * 2} / ${def.heavyDamage * 2}`],
      ['Alcance', `${def.reach.toFixed(1)} m`],
      ['Golpes/min', def.rpm],
      ['Mobilidade', `${Math.round(def.speed * 100)}%`],
    ] : [
      ['Calibre', def.caliber || '—'],
      ['Mira', def.optic || '—'],
      ...(def.muzzleName ? [['Boca do cano', def.muzzleName]] : []),
      ['Distância prevista', def.rangeText || '—'],
      ...[['Alcance eficaz (real)', def.effective], ['Peso', def.weight], ['Cano', def.barrel], ['Comprimento', def.length], ['Acabamento', def.finish]].filter((x) => x[1]),
      ['Dano', def.pellets > 1 ? `${def.damage} × ${def.pellets}` : def.damage],
      ['Cadência', `${def.rpm} dpm`],
      [def.spin ? 'Cinta' : def.rocket ? 'Foguetes' : 'Pente', `${def.mag} / ${def.reserve}`],
      ['Recarga', `${def.reload.toFixed(1)} s`],
      ['Ação', def.rocket ? 'Foguete com explosão em área' : def.spin ? 'Rotativa (gira antes de disparar)' : def.beam ? 'Feixe perfurante' : def.auto ? 'Automático' : def.action === 'bolt' ? 'Ferrolho' : def.action === 'single' ? 'Tiro único, com ferrolho' : def.pellets > 1 ? 'Bombeamento' : 'Semiautomático'],
      ...(def.heavy ? [['Onde usar', def.id === 'm134' ? 'Modo história e treino; nas partidas, quem achar a foto do professor' : 'Modo história e treino; nas partidas, quem achar a caixa de armamento']] : []),
      ...(def.zoom ? [['Ampliações', def.zoom.map((f, i) => `${String(Math.round(800 / f) / 10).replace('.', ',')}×${def.zoomModes ? ` ${def.zoomModes[i] === 'termica' ? 'térmica' : 'noturna'}` : ''}`).join(' · ')]] : []),
      ['Mobilidade', `${Math.round(def.speed * 100)}%`],
    ];
    const sp = box.querySelector('.specs');
    specs.forEach(([k, v]) => { const d = document.createElement('div'); d.innerHTML = '<span></span>: <b></b>'; d.querySelector('span').textContent = k; d.querySelector('b').textContent = v; sp.appendChild(d); });
  }

  // Chamado a cada quadro enquanto o arsenal está aberto: gira a prévia 3D.
  tickPreview(dt) {
    if (this.current !== 'screen-loadout' || !this.previewDef) return;
    const cv = document.getElementById('lo-preview');
    if (!cv || !cv.clientWidth) return;
    if (!this.previewDrag) { this.previewAuto += dt; this.previewYaw += dt * 0.35; }
    this.app.preview.render(this.previewDef, cv, this.previewYaw, 0.14);
  }

  confirmLoadout() {
    // no modo história, a escolha pertence à missão e não mexe no arsenal das partidas
    const g = this.app.game, sel = { primary: this.loSel.primary, secondary: this.loSel.secondary, melee: this.loSel.melee };
    const mission = this.loContext === 'story' ? this.storySel : this.loContext === 'ingame' && g.config.mode === 'story' ? g.config.mission : null;
    if (mission) {
      settings.loadout = { ...settings.loadout, fit: { ...this.loFit } };
      settings.storyLoadouts = { ...(settings.storyLoadouts || {}), [mission]: sel };
      if (this.app.lastConfig && this.app.lastConfig.mission === mission) this.app.lastConfig.storyLoadout = sel; // vale ao repetir a missão
    } else settings.loadout = { ...this.loSel, fit: { ...this.loFit } };
    saveSettings();
    if (this.loContext === 'story') {
      this.app.toast('Armas da missão salvas.');
      this.back();
      this.openStory();
    } else if (this.loContext === 'play') {
      this.app.startMatch(this.matchConfig());
    } else if (this.loContext === 'ingame') {
      const msg = this.app.game.setPlayerLoadout(this.loSel.primary, this.loSel.secondary, this.loSel.melee);
      this.app.toast(msg);
      this.app.resume();
    } else {
      this.app.toast('Arsenal salvo.');
      this.back();
    }
  }

  // ---------- configurações ----------
  initSettings() {
    document.querySelectorAll('#set-tabs button').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('#set-tabs button').forEach((x) => x.classList.toggle('active', x === b));
      document.querySelectorAll('.tab-body').forEach((t) => t.classList.toggle('active', t.dataset.tab === b.dataset.tab));
    }));
    const pct = (v) => `${Math.round(v * 100)}%`;
    this.ranges = [
      ['set-scale', 'out-scale', 'renderScale', pct],
      ['set-fov', 'out-fov', 'fov', (v) => `${v}°`],
      ['set-master', 'out-master', 'master', pct],
      ['set-sfx', 'out-sfx', 'sfx', pct],
      ['set-music', 'out-music', 'music', pct],
      ['set-sens', 'out-sens', 'sensitivity', (v) => v.toFixed(2)],
      ['set-touch', 'out-touch', 'touchSens', (v) => v.toFixed(2)],
      ['set-scope', 'out-scope', 'scopeSens', (v) => v.toFixed(2)],
    ];
    for (const [id, out, key, fmt] of this.ranges) {
      $(id).addEventListener('input', (e) => {
        settings[key] = Number(e.target.value);
        $(out).textContent = fmt(settings[key]);
        this.app.applySettings();
        saveSettings();
      });
    }
    this.checks = [['set-fps', 'showFps'], ['set-music-game', 'musicInGame'], ['set-invert', 'invertY'], ['set-ch-dot', 'crosshairDot'], ['set-ch-dyn', 'crosshairDynamic'], ['set-radar', 'radar'], ['set-wind-hud', 'windHud']];
    for (const [id, key] of this.checks) {
      $(id).addEventListener('change', (e) => { settings[key] = e.target.checked; this.app.applySettings(); saveSettings(); });
    }
    $('set-control').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      settings.controlMode = b.dataset.v;
      saveSettings();
      const touch = this.app.applyControlMode();
      this.syncSettings();
      this.app.toast(touch ? 'Controles de toque ativados.' : 'Modo PC ativado: teclado e mouse.');
    }));
    $('set-gore').addEventListener('change', (e) => { settings.gore = e.target.value; saveSettings(); this.app.effects.gore = settings.gore; });
    $('set-bulletcam').addEventListener('change', (e) => { settings.bulletCam = e.target.value; saveSettings(); });
    $('set-quality').addEventListener('change', (e) => { settings.quality = e.target.value; this.app.applySettings(); saveSettings(); });
    $('set-ch-color').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      settings.crosshairColor = b.dataset.v; this.syncSettings(); this.app.applySettings(); saveSettings();
    }));
    this.syncSettings();
  }

  syncSettings() {
    for (const [id, out, key, fmt] of this.ranges) { $(id).value = settings[key]; $(out).textContent = fmt(settings[key]); }
    for (const [id, key] of this.checks) $(id).checked = !!settings[key];
    $('set-quality').value = settings.quality;
    $('set-gore').value = settings.gore;
    $('set-bulletcam').value = settings.bulletCam;
    const cm = ['auto', 'touch', 'pc'].includes(settings.controlMode) ? settings.controlMode : 'auto';
    $('set-control').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.v === cm));
    $('set-control-note').textContent = cm === 'auto'
      ? `Detectado: ${isTouchDevice() ? 'aparelho de toque (controles na tela)' : 'computador (teclado e mouse)'}. Troca sozinho conforme o uso: tocar na tela ou mover o mouse.`
      : cm === 'touch' ? 'Controles na tela, sem captura do mouse.' : 'Teclado e mouse, sem controles na tela.';
    $('set-ch-color').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.v === settings.crosshairColor));
  }

  updateFoot() {
    $('main-foot').textContent = this.app.touch
      ? 'Toque em Jogar para entrar em tela cheia · use os controles na tela'
      : 'Clique em jogar para capturar o mouse · Esc libera o cursor e pausa';
  }

  // ---------- instalação ----------
  initInstall() {
    const refresh = () => {
      const standalone = isStandalone();
      $('btn-install').classList.toggle('hidden', standalone);
      const btn = $('install-now');
      btn.disabled = !pwa.prompt;
      btn.textContent = pwa.prompt ? 'Instalar agora' : pwa.installed ? 'Instalado' : 'Use o menu do navegador';
    };
    pwa.onChange = refresh;
    $('install-now').addEventListener('click', async () => {
      const r = await promptInstall();
      if (r === 'accepted') this.app.toast('Instalando o VÉRTICE…');
      refresh();
    });
    $('install-url').textContent = location.href.split('?')[0].split('#')[0];
    this.updateFoot();
    refresh();
  }

  openInstall() {
    const pf = platform();
    ['android', 'ios', 'desktop'].forEach((k) => $(`install-${k}`).classList.toggle('current', k === pf));
    // mostra primeiro as instruções do aparelho atual
    const box = $(`install-${pf}`);
    box.parentNode.insertBefore(box, box.parentNode.querySelector('.install-box'));
    if (pwa.prompt) $('install-desktop').appendChild($('install-now'));
    if (pf === 'android' || !pwa.prompt) $('install-android').appendChild($('install-now'));
    this.show('screen-install');
  }

  // ---------- perfil ----------
  // Cada pessoa cria o próprio perfil (apelido e aparência), salvo só neste aparelho.
  // O rascunho (pfDraft) só vale depois de "Salvar perfil".
  initProfiles() {
    this.pfYaw = 0.5;
    const hex = (h) => `#${h.toString(16).padStart(6, '0')}`;
    const swatches = (box, list, key) => list.forEach((o) => {
      const b = document.createElement('button');
      b.style.setProperty('--c', hex(o.hex));
      b.title = o.name;
      b.setAttribute('aria-label', o.name);
      b.dataset.v = o.id;
      b.addEventListener('click', () => this.pfSet({ [key]: o.id }));
      box.appendChild(b);
    });
    swatches($('pf-skin'), SKINS, 'skin');
    swatches($('pf-eyes'), EYES, 'eyes');
    swatches($('pf-haircolor'), HAIR_COLORS, 'hairColor');
    HAIRS.forEach((o) => {
      const b = document.createElement('button');
      b.textContent = o.name;
      b.dataset.v = o.id;
      b.addEventListener('click', () => this.pfSet({ hair: o.id }));
      $('pf-hair').appendChild(b);
    });
    CAMOS.forEach((o) => {
      const b = document.createElement('button');
      b.dataset.v = o.id;
      b.title = o.name;
      b.appendChild(camoCanvas(o.id, 64));
      const t = document.createElement('span');
      t.textContent = o.name;
      b.appendChild(t);
      b.addEventListener('click', () => this.pfSet({ camo: o.id }));
      $('pf-camo').appendChild(b);
    });
    // equipamento de cabeça e rosto, cor e sigla
    const chips = (box, list, key) => list.forEach((o) => {
      const b = document.createElement('button');
      b.textContent = o.name;
      b.dataset.v = o.id;
      b.addEventListener('click', () => { if (!b.disabled) this.pfSet({ [key]: o.id }); });
      box.appendChild(b);
    });
    chips($('pf-hero'), HEROES, 'hero');
    chips($('pf-rosto'), FACES, 'rosto');
    chips($('pf-head'), HEADGEAR, 'head');
    chips($('pf-facegear'), FACEGEAR, 'face');
    swatches($('pf-gear'), GEAR_COLORS, 'gear');
    $('pf-swat').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => this.pfSet({ swat: b.dataset.v === '1' })));
    $('pf-random').addEventListener('click', () => {
      const r = (list) => list[Math.floor(Math.random() * list.length)].id;
      const head = Math.random() < 0.5 ? 'none' : r(HEADGEAR);
      let face = Math.random() < 0.6 ? 'none' : r(FACEGEAR);
      if (gearConflict(head, face)) face = 'none';
      this.pfSet({ skin: r(SKINS), eyes: r(EYES), hair: r(HAIRS), hairColor: r(HAIR_COLORS), camo: r(CAMOS), head, face, gear: r(GEAR_COLORS), rosto: r(FACES), hero: 'none' });
    });
    const nick = $('pf-nick');
    nick.addEventListener('input', () => { this.pfDraftName = nick.value; this.renderProfiles(false); });
    $('pf-use').addEventListener('click', () => {
      const problem = nicknameProblem(this.pfDraftName);
      if (problem) { this.renderProfiles(false); nick.focus(); return; }
      saveProfile(this.pfDraftName, this.pfDraft);
      this.app.audio.uiClick();
      this.app.onProfileChange();
      this.app.toast(`Perfil de ${activeProfile()} salvo neste aparelho.`);
      this.renderProfiles();
    });
    $('pf-delete').addEventListener('click', () => {
      if (!activeProfile()) return;
      if (!window.confirm('Apagar o perfil deste aparelho? O apelido e a aparência serão removidos.')) return;
      deleteProfile();
      this.app.onProfileChange();
      this.app.toast('Perfil apagado.');
      this.openProfiles();
    });
    const cv = $('pf-body');
    cv.addEventListener('pointerdown', (e) => { this.pfDrag = { x: e.clientX, yaw: this.pfYaw }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => { if (this.pfDrag) this.pfYaw = this.pfDrag.yaw + (e.clientX - this.pfDrag.x) * 0.012; });
    const end = () => { this.pfDrag = null; };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    this.updateProfileLabel();
  }

  pfSet(patch) {
    this.app.audio.uiClick();
    this.pfDraft = sanitizeLook({ ...this.pfDraft, ...patch });
    this.renderProfiles(false);
  }

  openProfiles() {
    const name = activeProfile();
    this.pfDraftName = name;
    this.pfDraft = name ? getLook() : defaultLook(String(Math.random()));
    $('pf-nick').value = name;
    this.show('screen-profile');
    requestAnimationFrame(() => this.renderProfiles());
  }

  // saved = false: houve mudança ainda não salva
  renderProfiles(saved = true) {
    const look = this.pfDraft || getLook();
    const active = activeProfile();
    const name = cleanNickname(this.pfDraftName);
    const problem = this.pfDraftName ? nicknameProblem(this.pfDraftName) : '';
    const mark = (id, v) => $(id).querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.v === v));
    mark('pf-skin', look.skin); mark('pf-eyes', look.eyes); mark('pf-hair', look.hair); mark('pf-haircolor', look.hairColor); mark('pf-camo', look.camo);
    mark('pf-hero', look.hero); mark('pf-rosto', look.rosto); mark('pf-head', look.head); mark('pf-facegear', look.face); mark('pf-gear', look.gear); mark('pf-swat', look.swat ? '1' : '0');
    // combinações que não encaixam ficam indisponíveis
    $('pf-facegear').querySelectorAll('button').forEach((b) => { b.disabled = gearConflict(look.head, b.dataset.v); b.title = b.disabled ? 'Não encaixa com o equipamento de cabeça escolhido' : ''; });
    $('pf-head').querySelectorAll('button').forEach((b) => { b.disabled = gearConflict(b.dataset.v, look.face); b.title = b.disabled ? 'Não encaixa com a máscara de gás' : ''; });
    // cabelo escondido sob capacete, capuz ou balaclava
    const hidden = look.head !== 'none' || look.face === 'balaclava';
    $('pf-hair').closest('.pf-row').classList.toggle('dim', hidden);
    // personagem pronto: mudam a camuflagem e o equipamento; a sigla só aparece no capacete antidistúrbio
    const hero = look.hero !== 'none';
    for (const id of ['pf-rosto', 'pf-skin', 'pf-eyes', 'pf-haircolor']) $(id).closest('.pf-row').classList.toggle('hidden', hero);
    $('pf-hair').closest('.pf-row').classList.toggle('hidden', hero);
    $('pf-swat').closest('.pf-row').classList.toggle('hidden', hero && look.head !== 'antidist');
    $('pf-name').textContent = name || 'Seu apelido';
    const msg = $('pf-nick-msg');
    msg.textContent = problem || 'De 2 a 16 caracteres. Aparece para os outros jogadores e no ranking; evite usar o nome completo.';
    msg.classList.toggle('err', !!problem);
    const dirty = !saved || name !== active || JSON.stringify(sanitizeLook(look)) !== JSON.stringify(active ? getLook() : null);
    $('pf-team').textContent = active ? (dirty ? 'Alterações ainda não salvas' : 'Perfil salvo neste aparelho') : 'Perfil ainda não criado';
    const use = $('pf-use');
    use.textContent = active ? 'Salvar alterações' : 'Criar perfil';
    use.disabled = !name || !!problem || (active && !dirty);
    $('pf-delete').classList.toggle('hidden', !active);
    this.pfDirty = true;
  }

  tickProfile(dt) {
    if (this.current !== 'screen-profile') return;
    const body = $('pf-body'), face = $('pf-face');
    if (!body.clientWidth) return;
    if (!this.pfDrag) this.pfYaw += dt * 0.5;
    const look = this.pfDraft || getLook();
    const color = 0xff7a2f;
    this.app.preview.onReady = () => { this.pfDirty = true; };
    this.app.preview.renderCharacter(look, color, body, this.pfYaw, false);
    if (this.pfDirty) { this.app.preview.renderCharacter(look, color, face, 0, true); this.pfDirty = false; }
  }

  updateProfileLabel() {
    const p = activeProfile();
    const lv = progress().level;
    $('current-profile').textContent = p ? `Perfil: ${p} · nível ${lv}` : `Sem perfil · clique em Perfil para criar o seu · nível ${lv}`;
  }

  // ---------- multijogador (a lógica fica em lobby.js) ----------
  openCoop() {
    if (EMBEDDED) { this.show('screen-coop'); this.coopStatus(BLOCKED_MSG, true); return; }
    this.app.lobby.open();
  }

  coopStatus(text, err = false) {
    if (this.app.lobby) this.app.lobby.status(text, err); else { const el = $('coop-status'); el.textContent = text; el.classList.toggle('err', err); }
  }

  renderCoopList() { if (this.app.lobby) this.app.lobby.render(); }

  // ---------- pausa e fim ----------
  showPause(note = '') {
    const coop = this.app.game.coop;
    $('pause-note').textContent = note || (coop ? 'Partida cooperativa: o jogo continua enquanto você está no menu.' : 'A partida está pausada.');
    document.querySelector('#screen-pause [data-action="restart"]').classList.toggle('hidden', this.app.game.isClient);
    document.querySelector('#screen-pause [data-action="quit"]').textContent = this.app.net.active ? (this.app.net.role === 'host' ? 'Encerrar a sala' : 'Sair da sala') : 'Sair para o menu';
    const canLo = this.app.game.config && (this.app.game.config.mode !== 'team' || true);
    document.querySelector('[data-action="loadout-ingame"]').classList.toggle('hidden', !canLo);
    this.reset('screen-pause');
  }

  // ---------- modo história ----------
  openStory() {
    const prog = storyProgress();
    const list = $('story-list');
    list.innerHTML = '';
    if (!this.storySel || !missionById(this.storySel).ready) this.storySel = 'm1';
    if (!this.storyDiff) this.storyDiff = 'soldado';
    CAMPAIGN.forEach((m) => {
      const b = document.createElement('button');
      b.className = `story-card${m.id === this.storySel ? ' active' : ''}${m.ready ? '' : ' soon'}`;
      const pr = prog[m.id];
      b.innerHTML = '<img alt=""><div><small></small><b></b><span class="sc-stars"></span><span class="sc-state"></span></div>';
      b.querySelector('img').src = MISSION_IMG[m.id];
      b.querySelector('small').textContent = `Missão ${m.n} · ${m.tag}`;
      b.querySelector('b').textContent = m.title;
      const ok = !!(pr && pr.done);
      b.classList.toggle('done', ok);
      b.querySelector('.sc-stars').textContent = starText(ok ? pr.stars : 0);
      b.querySelector('.sc-state').textContent = !m.ready ? 'Em produção' : ok ? `Concluída · recorde ${pr.best.toLocaleString('pt-BR')}` : 'Não concluída';
      b.addEventListener('click', () => { this.storySel = m.id; this.openStory(); });
      list.appendChild(b);
    });
    const m = missionById(this.storySel);
    $('sb-img').src = MISSION_IMG[m.id];
    $('sb-tag').textContent = `Missão ${m.n} · ${m.tag} · nível ${['', 'fácil', 'médio', 'difícil'][m.level || 1]}`;
    $('sb-title').textContent = m.title;
    const t = $('sb-text');
    t.innerHTML = '';
    m.brief.forEach((line) => { const p = document.createElement('p'); p.textContent = line; t.appendChild(p); });
    const gl = $('sb-goals');
    gl.innerHTML = '';
    (m.goals || []).forEach((x) => { const li = document.createElement('li'); li.textContent = x; gl.appendChild(li); });
    $('sb-controls').textContent = m.ready ? m.controls : 'Esta missão está em produção e chega numa próxima atualização.';
    $('sb-diff-wrap').classList.toggle('hidden', !m.ready);
    $('sb-start').classList.toggle('hidden', !m.ready);
    $('sb-diff').querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b.dataset.v === this.storyDiff);
      b.onclick = () => { this.storyDiff = b.dataset.v; this.openStory(); };
    });
    $('sb-wpn-wrap').classList.toggle('hidden', !m.ready);
    this.renderKit(m);
    const pr = prog[m.id];
    $('sb-best').textContent = pr && pr.done ? `Melhor resultado: ${pr.best.toLocaleString('pt-BR')} pontos · ${starText(pr.stars)}${pr.run ? ` · ${DIFF[pr.run.diff] || ''}` : ''}` : 'Missão ainda não concluída.';
    $('sb-best').classList.toggle('none', !(pr && pr.done));
    $('sb-campaign').classList.toggle('hidden', !CAMPAIGN.some((x) => prog[x.id] && prog[x.id].done));
    if (this.current !== 'screen-story') this.show('screen-story');
  }

  missionKit(id) { return storyKit(missionById(id).kit, (settings.storyLoadouts || {})[id]); }

  // armas que vão para a missão, com miniatura
  renderKit(m) {
    const kit = this.missionKit(m.id), own = !!(settings.storyLoadouts || {})[m.id];
    this.loFit = { ...(settings.loadout.fit || {}) };
    $('sb-wpn-tag').textContent = own ? 'escolhidas por você' : 'padrão da missão';
    $('sb-arms-reset').classList.toggle('hidden', !own);
    const box = $('sb-kit');
    box.innerHTML = '';
    for (const [slot, label] of [['primary', 'Principal'], ['secondary', 'Pistola'], ['melee', 'Lâmina']]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = '<small></small><canvas></canvas><b></b>';
      b.querySelector('small').textContent = label;
      b.querySelector('b').textContent = WEAPONS[kit[slot]].name;
      b.addEventListener('click', () => { this.app.audio.uiClick(); this.openLoadout('story'); });
      box.appendChild(b);
    }
    const draw = () => box.querySelectorAll('canvas').forEach((cv, i) => { if (cv.clientWidth) this.app.preview.render(this.fitDef(kit[['primary', 'secondary', 'melee'][i]]), cv, 0.32, 0.1); });
    this.app.preview.onGunReady = draw; // peças que terminam de carregar depois
    requestAnimationFrame(draw);
    const def = this.fitDef(kit.primary);
    $('sb-arms-note').textContent = m.kind === 'sniper' && !def.zoom ? 'Nesta missão os alvos ficam a até 60 m. Uma arma com luneta facilita muito.'
      : m.hostages && def.rocket ? 'Cuidado: explosão perto de um refém encerra a missão.' : m.civilians && def.rocket ? 'Cuidado: explosão perto de um civil encerra a missão.' : '';
  }

  startStory() {
    const m = missionById(this.storySel || 'm1');
    if (!m || !m.ready) return;
    this.app.startMatch({ mode: 'story', mission: m.id, map: m.map, difficulty: this.storyDiff || 'soldado', bots: 0, timeLimit: 0, scoreLimit: 0, rounds: 0, botsShoot: true, storyLoadout: this.missionKit(m.id), intro: true });
  }

  // ---------- encerramento e desempenho da campanha ----------
  // r: resultado da missão 4 recém-concluída; null quando a tela é aberta pelo menu de missões
  showFinal(r) {
    const c = campaignTotals();
    $('fn-sub').textContent = c.complete ? 'Operação Crakem encerrada' : `Campanha em andamento · ${CAMPAIGN.length - c.missing.length} de ${CAMPAIGN.length} missões concluídas`;
    $('fn-rank').innerHTML = '<small></small><b></b><span></span>';
    $('fn-rank').querySelector('small').textContent = 'Classificação final';
    $('fn-rank').querySelector('b').textContent = c.complete ? c.rank : 'Pendente';
    $('fn-rank').querySelector('span').textContent = `${c.stars} de ${CAMPAIGN.length * 3} estrelas`;
    const box = $('fn-stats');
    box.innerHTML = '';
    [['Pontuação acumulada', c.score.toLocaleString('pt-BR')], ['Presos', c.arrested], ['Rendidos', c.surrendered], ['Abatidos', c.down], ['Civis protegidos', c.civil]].forEach(([k, v]) => {
      const d = document.createElement('div'); d.innerHTML = '<b></b><span></span>'; d.querySelector('b').textContent = v; d.querySelector('span').textContent = k; box.appendChild(d);
    });
    const ms = $('fn-missions');
    ms.innerHTML = '';
    for (const m of c.missions) {
      const d = document.createElement('div');
      d.innerHTML = '<small></small><b></b><i></i><span></span>';
      d.querySelector('small').textContent = `Missão ${m.n}`;
      d.querySelector('b').textContent = m.title;
      d.querySelector('i').textContent = starText(m.stars);
      d.querySelector('span').textContent = m.done ? `${m.best.toLocaleString('pt-BR')} pontos` : 'Não concluída';
      ms.appendChild(d);
    }
    const names = (l) => `${l.length > 1 ? 'missões' : 'missão'} ${l.map((m) => m.n).join(', ').replace(/, (\d)$/, ' e $1')}`;
    const note = [];
    if (c.missing.length) note.push(`Para fechar a campanha, falta concluir: ${names(c.missing)}.`);
    if (c.undetailed.length) note.push(`Presos, rendidos, abatidos e civis ainda não contam nestas missões, concluídas antes de o jogo guardar esses números: ${names(c.undetailed)}. Jogue de novo para somar.`);
    $('fn-note').textContent = note.join(' ');
    $('fn-report').classList.toggle('hidden', !r);
    if (r) this.reset('screen-final'); else this.show('screen-final');
  }

  // ---------- centro de treinamento ----------
  trainOptions() {
    if (!this.trainOpt) this.trainOpt = { rangeVariant: 'free', weapon: 'katana', dojoVariant: 'free', wind: 'none', lane: 'standard', rifle: 'longinus', heading: 'leste', dope: 'show' };
  }

  openTraining() {
    this.trainOptions();
    const o = this.trainOpt;
    const best = trainingBest();
    // arma vinda do guia das lunetas que não está entre os rifles do estande
    const rb = $('tr-rifle');
    rb.querySelectorAll('[data-extra]').forEach((b) => { if (b.dataset.v !== o.rifle) b.remove(); });
    if (!rb.querySelector(`[data-v="${o.rifle}"]`)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = o.rifle; b.dataset.extra = '1'; b.textContent = WEAPONS[o.rifle].name; rb.appendChild(b); }
    for (const [id, key] of [['tr-lane', 'lane'], ['tr-rifle', 'rifle'], ['tr-wind', 'wind'], ['tr-head', 'heading'], ['tr-dope', 'dope'], ['tr-rvar', 'rangeVariant'], ['tr-weapon', 'weapon'], ['tr-dvar', 'dojoVariant']]) {
      $(id).querySelectorAll('button').forEach((b) => {
        b.classList.toggle('active', b.dataset.v === o[key]);
        b.onclick = () => { o[key] = b.dataset.v; this.openTraining(); };
      });
    }
    $('tr-range-best').textContent = o.lane === 'ultra' ? `Recorde da pista ultra: ${best['range-ultra-real'] || 0} pontos` : o.lane === 'extreme'
      ? `Recorde da pista extrema: ${best['range-extreme-real'] || 0} pontos`
      : `Recorde do desafio: ${best['range-real'] || 0} pontos`;
    this.trainOptics(o.rifle);
    const rd = fitOf(o.rifle, settings.loadout.fit);
    $('tr-rifle-info').textContent = rd ? `${rd.caliber} · ${rd.optic} · distância prevista ${rd.rangeText}` : '';
    if (rd) drawStats($('tr-chart'), rd, { lane: o.lane, heading: o.heading });
    $('tr-dojo-best').textContent = `Recordes do desafio: katana ${best['dojo-katana'] || 0} · nodachi ${best['dojo-nodachi'] || 0} pontos`;
    if (this.current !== 'screen-training') this.show('screen-training');
  }

  // luneta do rifle escolhido para o estande: a mesma escolha do arsenal, salva no aparelho
  trainOptics(id) {
    const box = $('tr-optic'), fits = settings.loadout.fit || (settings.loadout.fit = {}), cur = cleanFit(id, fits[id]);
    box.innerHTML = '';
    for (const x of ['', ...SLOTS[id].o.filter((k) => OPTICS[k].zoom)]) {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.v = x;
      b.textContent = x ? OPTICS[x].name : 'Original';
      b.classList.toggle('active', cur.o === x);
      b.onclick = () => { fits[id] = { ...cur, o: x }; saveSettings(); this.openTraining(); };
      box.appendChild(b);
    }
    const cs = SLOTS[id].c || [], cor = $('tr-color');
    $('tr-color-row').classList.toggle('hidden', !cs.length);
    cor.innerHTML = '';
    for (const x of cs.length ? ['', ...cs] : []) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = x ? COLORS[x].name : 'Original';
      b.classList.toggle('active', cur.c === x);
      b.onclick = () => { fits[id] = { ...cur, c: x }; saveSettings(); this.openTraining(); };
      cor.appendChild(b);
    }
  }

  startTraining(area) {
    const o = this.trainOpt;
    this.app.startMatch({
      mode: 'range', map: 'estande', area, bots: 0, timeLimit: 0, scoreLimit: 0, rounds: 0, botsShoot: false, difficulty: 'soldado',
      variant: area === 'range' ? o.rangeVariant : o.dojoVariant, weapon: o.weapon, wind: area === 'range' ? o.wind : 'weak',
      lane: o.lane, rifle: o.rifle, heading: o.heading, dope: o.dope,
    });
  }

  showStoryEnd(r) {
    const st = r.story;
    $('end-title').textContent = r.title;
    $('end-title').style.color = r.color || '';
    $('end-sub').textContent = st.success ? `${r.subtitle} · ${'★'.repeat(st.stars)}${'☆'.repeat(3 - st.stars)}` : r.subtitle;
    const box = $('end-stats');
    box.innerHTML = '';
    [['Pontuação', st.score], ['Estrelas', `${st.stars}/3`], ['Precisão', `${r.acc}%`], ['Tempo', `${Math.round(r.time)} s`]].forEach(([k, v]) => {
      const d = document.createElement('div'); d.innerHTML = '<b></b><span></span>'; d.querySelector('b').textContent = v; d.querySelector('span').textContent = k; box.appendChild(d);
    });
    const board = $('end-board');
    board.innerHTML = '';
    const t = document.createElement('table');
    t.className = 'story-score';
    t.innerHTML = `<thead><tr><th>${st.training ? 'Relatório do treino' : 'Relatório da operação'}</th><th>Qtd.</th><th>Pontos</th></tr></thead>`;
    const tb = document.createElement('tbody');
    for (const [label, n, pts] of st.lines) {
      const tr = document.createElement('tr');
      [label, n, pts > 0 ? `+${pts}` : `${pts}`].forEach((v) => { const td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
      if (pts < 0) tr.className = 'neg';
      tb.appendChild(tr);
    }
    t.appendChild(tb);
    board.appendChild(t);
    if (st.criteria) {
      const u = document.createElement('ul');
      u.className = 'story-crit';
      for (const [name, ok, text] of st.criteria) {
        const li = document.createElement('li');
        li.className = ok ? 'ok' : '';
        li.innerHTML = '<i></i><b></b><span></span>';
        li.querySelector('i').textContent = ok ? '★' : '☆';
        li.querySelector('b').textContent = name;
        li.querySelector('span').textContent = text;
        u.appendChild(li);
      }
      board.appendChild(u);
    }
    if (st.success && st.isBest) { const p = document.createElement('p'); p.className = 'story-best'; p.textContent = st.training ? 'Novo recorde neste desafio!' : 'Novo recorde nesta missão!'; board.appendChild(p); }
    $('end-story').classList.remove('hidden');
    $('end-story').textContent = st.backLabel || 'Missões';
    $('end-story').dataset.action = st.backAction || 'story';
    $('end-restart').textContent = st.training ? 'Repetir desafio' : st.success ? 'Repetir missão' : 'Tentar de novo';
    // a campanha continua: depois de concluir, o caminho natural é a missão seguinte
    const next = !st.training && st.success && st.next && st.next.ready ? st.next : null;
    this.nextMission = next ? next.id : null;
    $('end-next').classList.toggle('hidden', !next);
    $('end-restart').classList.toggle('primary', !next);
    if (st.finale) { this.showFinal(r); return; }
    this.reset('screen-end');
  }

  // pontos da partida: soma no aparelho e envia ao ranking (uma vez por partida)
  showXp(r) {
    const box = $('end-xp');
    box.classList.add('hidden');
    if (r._xp) return;
    r._xp = true;
    reportMatch(r).then((o) => {
      if (!o.points) return;
      box.classList.remove('hidden');
      $('ex-points').textContent = `+${o.points.toLocaleString('pt-BR')} pontos`;
      const up = o.after.level > o.before.level;
      $('ex-level').textContent = up ? `SUBIU PARA O NÍVEL ${o.after.level}!` : `NÍVEL ${o.after.level}`;
      $('ex-level').style.color = up ? '#6dff9e' : '';
      const fill = $('ex-fill');
      fill.style.width = `${Math.round((up ? 0 : o.before.frac) * 100)}%`;
      requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = `${Math.round(o.after.frac * 100)}%`; }));
      const rest = `${(o.after.next - o.after.xp).toLocaleString('pt-BR')} pontos para o nível ${o.after.level + 1}`;
      $('ex-note').textContent = o.sent ? `${rest} · ranking: ${o.pos}º lugar` : o.reason === 'noprofile' ? `${rest} · crie um perfil para entrar no ranking` : o.error ? `${rest} · ranking indisponível agora (${o.error})` : rest;
      this.updateProfileLabel();
    });
  }

  // ---------- ranking ----------
  async openRanking() {
    if (this.current !== 'screen-ranking') this.show('screen-ranking');
    const pr = progress();
    const nick = activeProfile();
    $('rk-me').innerHTML = `<div class="lv"><div>${pr.level}<small>NÍVEL</small></div></div><div class="nm"></div><div class="bar"><i style="width:${Math.round(pr.frac * 100)}%"></i></div><div class="sub"></div>`;
    $('rk-me').querySelector('.nm').textContent = nick || 'Sem perfil';
    $('rk-me').querySelector('.sub').textContent = `${pr.xp.toLocaleString('pt-BR')} pontos · faltam ${(pr.next - pr.xp).toLocaleString('pt-BR')} para o nível ${pr.level + 1}`;
    const st = $('rk-status');
    st.classList.remove('err');
    const body = $('rk-body');
    body.innerHTML = '';
    $('rk-delete').classList.toggle('hidden', !settings.rankId);
    if (!rankingConfigured()) { st.textContent = 'O ranking on-line ainda não foi ativado neste jogo. Seus pontos e seu nível continuam contando neste aparelho.'; return; }
    st.textContent = nick ? 'Carregando…' : 'Carregando… (crie um perfil para aparecer no ranking)';
    if (!this.rkBound) {
      this.rkBound = true;
      $('rk-refresh').addEventListener('click', () => this.openRanking());
      $('rk-delete').addEventListener('click', async () => {
        if (!window.confirm('Remover seu apelido e seus pontos do ranking on-line? O nível neste aparelho continua.')) return;
        try { await deleteMine(); this.app.toast('Seus dados foram removidos do ranking.'); } catch (e) { this.app.toast(`Não foi possível remover agora: ${e.message}`); }
        this.openRanking();
      });
    }
    try {
      const rows = await fetchTop100();
      if (this.current !== 'screen-ranking') return;
      if (!rows || !rows.length) { st.textContent = 'Ninguém pontuou ainda. Seja o primeiro!'; return; }
      st.textContent = `${rows.length} ${rows.length === 1 ? 'jogador' : 'jogadores'} no ranking.${nick ? '' : ' Crie um perfil para aparecer aqui.'}`;
      for (const r of rows) {
        const tr = document.createElement('tr');
        if (nick && r.nickname === nick) tr.className = 'me';
        for (const v of [`${r.pos}º`, r.nickname, r.level, Number(r.score).toLocaleString('pt-BR'), r.matches]) { const td = document.createElement('td'); td.textContent = v; tr.appendChild(td); }
        body.appendChild(tr);
      }
    } catch (e) {
      st.textContent = e.pending ? 'O ranking on-line está em preparação e abre em breve. Seus pontos e seu nível já contam neste aparelho.' : `Não foi possível carregar o ranking agora (${e.message}). Tente de novo em instantes.`;
      if (!e.pending) st.classList.add('err');
    }
  }

  showEnd(r) {
    this.showXp(r);
    $('end-story').classList.add('hidden');
    $('end-story').dataset.action = 'story';
    $('end-restart').textContent = 'Jogar novamente';
    $('end-restart').classList.add('primary');
    $('end-next').classList.add('hidden');
    if (r.story) { this.showStoryEnd(r); return; }
    $('end-title').textContent = r.title;
    $('end-title').style.color = r.color || '';
    $('end-sub').textContent = r.subtitle;
    const p = r.rows.find((c) => c.isPlayer);
    const stats = [
      ['Eliminações', p.kills], ['Mortes', p.deaths], ['Precisão', `${r.acc}%`], ['Na cabeça', `${r.hs}%`],
    ];
    const box = $('end-stats');
    box.innerHTML = '';
    stats.forEach(([k, v]) => { const d = document.createElement('div'); d.innerHTML = '<b></b><span></span>'; d.querySelector('b').textContent = v; d.querySelector('span').textContent = k; box.appendChild(d); });
    const board = $('end-board');
    board.innerHTML = '';
    const table = (title, list, color) => {
      const wrap = document.createElement('div');
      wrap.className = 'sb-team';
      const h = document.createElement('h3');
      h.textContent = title;
      if (color) h.style.color = color;
      wrap.appendChild(h);
      const t = document.createElement('table');
      t.innerHTML = '<thead><tr><th>Combatente</th><th>Elim.</th><th>Mortes</th><th>Cabeça</th><th>Dano</th></tr></thead>';
      const tb = document.createElement('tbody');
      list.forEach((c) => {
        const tr = document.createElement('tr');
        if (c.isPlayer) tr.className = 'me';
        [c.name, c.kills, c.deaths, c.headshots, Math.round(c.damageDealt)].forEach((v, i) => {
          const td = document.createElement('td');
          td.textContent = v;
          if (i === 0) {
            const dot = document.createElement('i');
            dot.className = 'sb-dot';
            dot.style.background = r.mode === 'ffa' ? hex(c.color) : (TEAMS[c.team]?.css || '#ccc');
            td.prepend(dot);
          }
          tr.appendChild(td);
        });
        tb.appendChild(tr);
      });
      t.appendChild(tb);
      wrap.appendChild(t);
      return wrap;
    };
    if (r.mode === 'team') {
      board.appendChild(table(`${TEAMS.A.name} — ${r.teamScore.A}`, r.rows.filter((c) => c.team === 'A'), TEAMS.A.css));
      board.appendChild(table(`${TEAMS.B.name} — ${r.teamScore.B}`, r.rows.filter((c) => c.team === 'B'), TEAMS.B.css));
    } else {
      board.appendChild(table('Classificação', r.rows, null));
    }
    const rb = document.querySelector('#screen-end [data-action="restart"]');
    rb.textContent = this.app.net.active ? 'Voltar à sala' : 'Jogar novamente';
    document.querySelector('#screen-end [data-action="quit"]').textContent = this.app.net.active ? 'Sair da sala' : 'Menu principal';
    this.reset('screen-end');
  }
}
