// Guia das lunetas: explica cada retículo com o mesmo desenho que o jogo usa (js/scope.js) e calcula
// um exemplo de tiro com a mesma física do estande (js/balistica.js). Coordenadas em mil a partir do
// centro: x para a direita, y para baixo.
import { WEAPONS, PRIMARY_IDS, magOf } from './config.js';
import { OPTICS, SLOTS, cleanFit } from './acessorios.js';
import { RETICLES } from './scope.js';
import { settings, saveSettings } from './settings.js';
import { curveDrop, earth, loadOf, profile, zeroAngle } from './balistica.js';
import { CLICK, LAT } from './training.js';

const $ = (id) => document.getElementById(id);
const BLUE = '#0b6fb0', INK = '#0b0c0d';
const br = (v, d = 1) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const nx = (m) => `${br(m, Number.isInteger(m) ? 0 : 1)}×`;

// view: raio do desenho, em mil · hold: até onde há marcas abaixo, ao lado e acima do centro
// marks: [letra, x, y do ponto explicado, x, y da letra, nome, para que serve, meia largura e meia altura da moldura]
const GUIDE = {
  malha: { view: 7.6, hold: [10, 4, 6], marks: [
    ['A', 0, 0, 1.2, -1.1, 'Ponto central', 'É o ponto de mira na distância de regulagem.'],
    ['B', 0, -5.5, 1.5, -5.5, 'Escala de 0,1 mil, vertical', 'Mede a altura do alvo com precisão, para calcular a distância.', 0.25, 0.5],
    ['C', -5.5, 0, -5.5, -1.3, 'Escala de 0,1 mil, horizontal', 'Mede a largura do alvo. Encoste uma borda na marca 5 e leia a outra.', 0.5, 0.25],
    ['D', -3.3, 0.15, -3.3, 0.85, 'Marcas de 0,2 mil', 'Compensação fina do vento sobre a linha do centro.'],
    ['E', 4.5, 0, 4.5, -1.1, 'Marcas de 1 mil', 'Traços longos, numerados de 2 em 2.', 0.5, 0.32],
    ['F', 1.7, 1, 4.1, 1, 'Pontos de 0,2 mil', 'Queda e vento juntos: desça até a linha da queda e ande para o lado do vento.', 1.45, 0.2],
    ['G', -1.5, 3.5, -3.6, 3.5, 'Pontos de 0,5 mil', 'Linhas intermediárias, entre um mil inteiro e outro.', 1.2, 0.22],
    ['H', 3.32, 4, 4.2, 3.3, 'Número da linha', 'Quantos mil abaixo do centro está aquela linha.', 0.25, 0.25],
    ['I', -2.5, -0.1, -2.5, -1.2, 'Triângulos de meio mil', 'Marcam 0,5, 1,5, 2,5… para ler sem contar traços.']] },
  mildot: { view: 7.5, hold: [5, 5, 5], marks: [
    ['A', 0, 0, 1.2, -1.2, 'Centro da cruz', 'Ponto de mira na distância de regulagem.'],
    ['B', 2, 0, 2, -1.4, 'Pontos de 1 mil', 'De centro a centro há 1 mil. São quatro para cada lado.', 0.32, 0.32],
    ['C', 0, 3, 1.6, 3.4, 'Pontos de queda', 'Abaixo do centro: use quando o projétil chega baixo.', 0.32, 0.32],
    ['D', 5, 0, 5.4, 1.3, 'Início do poste grosso', 'Fica a 5 mil do centro e serve como quinta marca.'],
    ['E', -3.5, 0, -3.5, 1.4, 'Espaço entre pontos', 'Divida mentalmente em décimos para medir o alvo.', 0.5, 0.25]] },
  prisma: { view: 34, hold: [25, 4, 0], marks: [
    ['A', 0, 0, 7, -6, 'Ponta do chevron', 'Ponto de mira: apoie o alvo na ponta, não no meio.'],
    ['B', 0, 10, 13, 8, 'Primeira barra: 10 mil', 'Queda de 10 mil. As barras seguintes estão a 15, 20 e 25 mil.', 4.4, 0.9],
    ['C', 0, 25, 13, 25, 'Última barra: 25 mil', 'Limite de compensação desta mira.', 2.6, 0.9],
    ['D', -4, 6, -13, 9, 'Base do chevron', 'As pernas abrem 8 mil: um alvo de 0,8 m ocupa essa largura a 100 m.']] },
  lpvo: { view: 50, hold: [30, 30, 0], marks: [
    ['A', 0, 0, 8, -20, 'Ponto aceso', 'Ponto de mira. Em 1,5× funciona como um ponto vermelho.'],
    ['B', -9, 0, -17, -13, 'Ferradura', 'Tem raio de 9 mil em 6×. Enquadra rápido um alvo próximo.'],
    ['C', 0, 15, 14, 14, 'Barras de queda', 'A 15, 20, 25 e 30 mil do centro.', 4, 1.2],
    ['D', 20, 0, 22, -9, 'Marcas laterais', 'As mesmas distâncias, para o vento.', 1.2, 2.4],
    ['E', 45, 0, 40, 10, 'Poste', 'Começa a 45 mil do centro.']] },
  arvore: { view: 13, hold: [34, 5, 2], marks: [
    ['A', 0, 0, 1.6, -2.6, 'Ponto central', 'Isolado pela abertura da cruz, não cobre o alvo.'],
    ['B', 6, 0, 6, -1.8, 'Régua horizontal', 'Traços inteiros a cada 1 mil; os meios traços sobem a cada 0,5 mil.', 1.1, 0.4],
    ['C', 1, 2, 4.3, 2, 'Linhas pares', 'Réguas de vento com marcas de 0,25, 0,5 e 1 mil.', 0.9, 0.4],
    ['D', -1.5, 5, -5, 5, 'Linhas ímpares', 'Pontos a cada 0,5 mil; os inteiros são maiores.', 1.7, 0.35],
    ['E', 5.65, 10, 8.4, 9, 'Números', 'Quantos mil abaixo do centro está a linha.', 0.5, 0.5],
    ['F', 0, 11.6, -3, 12, 'Haste longa', 'Segue até 34 mil. Reduza a ampliação para ver tudo.'],
    ['G', 11.3, 0, 10.2, 3, 'Postes laterais', 'Começam a 11 mil e levam o olho ao centro.']] },
  grade: { view: 9, hold: [12, 6, 5], marks: [
    ['A', 0, 0, 1.2, -1.6, 'Ponto aceso', 'Centro aberto: a cruz só começa a 0,2 mil.'],
    ['B', 3, 0, 3, -1.8, 'Marcas de 0,2 mil', 'Traço curto a cada 0,2 mil, longo a cada 1 mil.', 0.55, 0.35],
    ['C', 0, -4, 1.7, -4, 'Régua de cima', 'Até 5 mil: mede altura e corrige tiros altos.', 0.35, 1],
    ['D', 1.5, 4, 5.4, 3.2, 'Grade de vento', 'Pontos a cada 0,5 mil; abre conforme desce.', 1.4, 0.3],
    ['E', 4.35, 6, 6.2, 6.4, 'Números', 'Mil abaixo do centro, nas linhas pares.', 0.35, 0.35]] },
  postes: { view: 9, hold: [4, 4, 4], marks: [
    ['A', 0, 0, 1.6, -2, 'Ponto aceso', 'Mira rápida, mesmo com pouca luz.'],
    ['B', 4, 0, 4.6, -2, 'Ponta do poste lateral', 'Fica a 4 mil do centro.'],
    ['C', 0, 4, 2.2, 4.6, 'Ponta do poste de baixo', 'Também a 4 mil: a única marca de queda desta luneta.'],
    ['D', -2, 0, -2, 1.6, 'Cruz fina', 'Metade dela equivale a 2 mil, a olho.']] },
  digital: { view: 125, hold: [70, 70, 70], marks: [
    ['A', 0, 0, 26, -48, 'Ponto central', 'Ponto de mira.'],
    ['B', 40, 0, 44, -20, 'Braços da cruz', 'Vão de 10 a 70 mil, com um traço a cada 10 mil.', 30, 6],
    ['C', 90, 90, 62, 100, 'Cantos do quadro', 'Só enquadram a imagem; não medem nada.']] },
  pso: { view: 15, hold: [5.9, 10, 0], marks: [
    ['A', 0, 0, 2.6, -3, 'Chevron principal', 'A ponta é o ponto de mira na distância de regulagem.'],
    ['B', 0, 4.7, 4.4, 5.6, 'Chevrons de correção', 'Pontas a 3,5, 4,7 e 5,9 mil abaixo da principal.', 0.9, 2.3],
    ['C', 5, 1.5, 6.6, -1.6, 'Escala lateral', 'Um traço por mil, maior a cada 5: vento e alvo em movimento.', 1.2, 0.9],
    ['D', -7.6, 6.55, -10.6, 3.6, 'Curva de distância', 'Para um alvo de 1,70 m: apoie a base na linha e ache onde o topo toca a curva.'],
    ['E', -2.8, 11.6, 0.6, 12.4, 'Números da curva', 'Distância em centenas de metros: 2 = 200 m, 10 = 1.000 m.']] },
  tree: { view: 12.5, hold: [10, 9, 6], marks: [
    ['A', 0, 0, 1.6, -2.6, 'Centro', 'Ponto de mira na distância de regulagem.'],
    ['B', 5, 0, 5, -1.8, 'Marcas de 0,5 mil', 'Traço curto a cada 0,5 mil, longo a cada 1 mil.', 0.8, 0.45],
    ['C', 0, 3, -2.2, 1.7, 'Linhas de queda', 'Uma por mil, até 10 mil abaixo do centro.', 0.5, 0.25],
    ['D', 3, 5, 7.8, 4.2, 'Pontos de vento', 'De 1 em 1 mil, sobre cada linha de queda.', 2.3, 0.3],
    ['E', 8.85, 8, 10.3, 6.4, 'Números', 'Mil abaixo do centro, nas linhas pares.', 0.45, 0.45]] },
};

const RIFLES = PRIMARY_IDS.filter((id) => WEAPONS[id].zoom);
const DISTS = [100, 200, 300, 500, 800, 1000, 1500, 2000, 2500, 3000, 3500, 4000];

// lunetas do guia: as do arsenal e as originais dos rifles
const LIST = [
  ...Object.keys(OPTICS).filter((k) => OPTICS[k].zoom).map((k) => ({ key: k, name: OPTICS[k].name, o: k, ...OPTICS[k] })),
  ...RIFLES.map((id) => ({ key: `r:${id}`, name: `Original do ${WEAPONS[id].name}`, o: '', rifle: id, zoom: WEAPONS[id].zoom, reticle: WEAPONS[id].reticle, reticleFFP: WEAPONS[id].reticleFFP })),
].map((x) => ({ ...x, order: ['malha', 'arvore', 'grade'].indexOf(x.reticle) })).sort((a, b) => (a.rifle ? 1 : 0) - (b.rifle ? 1 : 0) || (b.key === 'lince' ? 1 : 0) - (a.key === 'lince' ? 1 : 0));

// Correção que o tiro pede, em mil: drop = quanto chega baixo; side = quanto chega à direita.
export function solve(id, d, wind) {
  const L = loadOf(WEAPONS[id]), a = zeroAngle(L, L.zero) || 0;
  const [q] = profile(L, a, [d], { x: wind, z: 0 }, earth(LAT, 90));
  if (!q || -q.y / d > 0.14) return null;
  return { drop: (-(q.y + curveDrop(d)) / d) * 1000, side: (q.x / d) * 1000, t: q.t, zero: L.zero };
}

const beyond = (G, r) => r.drop > G.hold[0] || -r.drop > Math.max(G.hold[2], 0.3) || Math.abs(r.side) > G.hold[1]; // passa das marcas

export class Guia {
  constructor(menu) {
    this.menu = menu;
    this.sel = LIST[0].key;
    this.ex = { rifle: 'longinus', d: 500, wind: 0, how: 'ret' };
    window.addEventListener('resize', () => { if (menu.current === 'screen-miras') this.draw(); });
  }

  scope() { return LIST.find((x) => x.key === this.sel) || LIST[0]; }
  rifles(s) { return s.rifle ? [s.rifle] : PRIMARY_IDS.filter((id) => !WEAPONS[id].beam && !(WEAPONS[id].pellets > 1) && SLOTS[id] && SLOTS[id].o.includes(s.o)); }

  open(key) {
    if (key && LIST.some((x) => x.key === key)) this.sel = key;
    this.render();
    if (this.menu.current !== 'screen-miras') this.menu.show('screen-miras');
    requestAnimationFrame(() => this.draw());
  }
  // luneta em uso numa arma, para abrir o guia já nela
  openFor(id, fit) { const c = cleanFit(id, fit); if (PRIMARY_IDS.includes(id)) this.ex.rifle = id; this.open(c.o && OPTICS[c.o].zoom ? c.o : WEAPONS[id].zoom ? `r:${id}` : undefined); }

  chips(box, items, cur, pick) {
    box.innerHTML = '';
    for (const [v, label] of items) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.classList.toggle('active', v === cur); b.setAttribute('aria-pressed', String(v === cur));
      b.onclick = () => { this.menu.app.audio.uiClick(); pick(v); };
      box.appendChild(b);
    }
  }

  render() {
    const s = this.scope(), G = GUIDE[s.reticle], top = magOf(Math.min(...s.zoom)), low = magOf(Math.max(...s.zoom));
    const again = () => { this.render(); this.draw(); };
    this.chips($('gm-list'), LIST.filter((x) => !x.rifle).map((x) => [x.key, x.name]), this.sel, (v) => { this.sel = v; again(); });
    this.chips($('gm-orig'), LIST.filter((x) => x.rifle).map((x) => [x.key, WEAPONS[x.rifle].name]), this.sel, (v) => { this.sel = v; again(); });
    $('gm-name').textContent = s.name;
    const mags = s.zoom.map((f) => nx(Math.round(magOf(f) * 10) / 10));
    $('gm-type').textContent = `${s.modes ? 'Mira digital' : `Ampliações: ${mags.join(' · ')}`} · ${s.modes || s.zoom.length === 1 ? 'ampliação única: as marcas valem sempre' : s.reticleFFP ? 'primeiro plano focal (FFP): as marcas valem em qualquer ampliação' : `segundo plano focal (SFP): as marcas só valem 1 mil em ${nx(Math.round(top))}`}`;
    $('gm-table').innerHTML = '<tbody></tbody>';
    for (const [l, , , , , name, use] of G.marks) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<th scope="row"></th><td><b></b><span></span></td>';
      tr.querySelector('th').textContent = l; tr.querySelector('b').textContent = name; tr.querySelector('span').textContent = use;
      $('gm-table').tBodies[0].appendChild(tr);
    }
    const steps = [
      ['Regule e confira', 'A mira já vem regulada para uma distância (a do rifle aparece no painel do estande). Nela, o centro do retículo acerta o centro do alvo, sem vento. A tecla Z troca essa distância.'],
      s.reticle === 'pso' ? ['Calcule a distância', 'Para um alvo de 1,70 m, use a curva D. Para os alvos do estande, meça pela escala lateral: distância (m) = tamanho do alvo (m) × 1.000 ÷ tamanho lido (mil).']
        : s.reticle === 'postes' || s.reticle === 'digital' ? ['Calcule a distância', 'Este retículo tem poucas marcas, então a medida é aproximada: distância (m) = tamanho do alvo (m) × 1.000 ÷ tamanho lido (mil).']
          : ['Calcule a distância', 'Meça o alvo com as marcas. Distância (m) = tamanho do alvo (m) × 1.000 ÷ tamanho lido (mil). Exemplo: a placa de 2 m de diâmetro que ocupa 4 mil está a 500 m.'],
      ['Corrija a queda', `Veja na tabela do painel quantos mil o tiro chega baixo. Há dois jeitos: colocar o alvo sobre a marca dessa altura, ou girar a torre de elevação (cada clique vale ${br(CLICK)} mil; 10 cliques, 1 mil) e mirar com o centro. Aqui há marcas até ${br(G.hold[0], G.hold[0] % 1 ? 1 : 0)} mil; acima disso, só com a torre.`],
      ['Corrija o vento', 'Leia as birutas ao longo da pista. Vento da esquerda empurra o tiro para a direita: coloque o alvo sobre a marca do lado direito, ou gire a torre lateral para a esquerda.'],
      ['Além de 2.000 m', 'O giro do projétil desvia o tiro para a direita, a rotação da Terra muda a altura conforme o rumo da pista, e a curvatura baixa o terreno. A tabela já soma tudo isso; o vento fica por sua conta.'],
      ['Leia o erro e repita', 'O observador informa o desvio em mil. Se errou 0,6 mil baixo, suba 6 cliques, ou desça o alvo 0,6 mil no retículo, e atire de novo.'],
    ];
    if (!s.reticleFFP && s.zoom.length > 1 && !s.modes) steps.splice(1, 0, ['Use a ampliação máxima para medir', `Em ${nx(Math.round(top))}, cada marca vale o que está na tabela. Em ampliação menor ela cobre mais: em ${nx(Math.round(low * 10) / 10)}, uma marca de 1 mil passa a valer ${br(top / low)} mil.`]);
    const ol = $('gm-steps'); ol.innerHTML = '';
    for (const [t, x] of steps) { const li = document.createElement('li'); li.innerHTML = '<b></b> <span></span>'; li.querySelector('b').textContent = `${t}.`; li.querySelector('span').textContent = x; ol.appendChild(li); }
    // exemplo
    const rs = this.rifles(s), e = this.ex;
    if (!rs.includes(e.rifle)) e.rifle = rs.includes('longinus') ? 'longinus' : rs[0];
    this.chips($('gm-rifle'), rs.map((id) => [id, WEAPONS[id].name]), e.rifle, (v) => { e.rifle = v; again(); });
    this.chips($('gm-dist'), DISTS.map((d) => [d, `${d.toLocaleString('pt-BR')} m`]), e.d, (v) => { e.d = v; again(); });
    this.chips($('gm-wind'), [[0, 'Sem vento'], [3, '3 m/s da esquerda'], [6, '6 m/s da esquerda'], [-3, '3 m/s da direita'], [-6, '6 m/s da direita']], e.wind, (v) => { e.wind = v; again(); });
    this.chips($('gm-how'), [['ret', 'Pelo retículo'], ['torre', 'Pelas torres']], e.how, (v) => { e.how = v; again(); });
    const r = (this.res = solve(e.rifle, e.d, e.wind)), out = $('gm-res');
    const dist = `${e.d.toLocaleString('pt-BR')} m`;
    if (!r) { out.textContent = `A munição do ${WEAPONS[e.rifle].name} não chega a ${dist} com o ajuste desta mira. Escolha uma distância menor ou outro rifle.`; return; }
    const ud = r.drop >= 0 ? 'baixo' : 'alto', lr = r.side >= 0 ? 'direita' : 'esquerda', op = r.side >= 0 ? 'esquerda' : 'direita';
    const over = beyond(G, r);
    const base = `${WEAPONS[e.rifle].name}, regulado para ${r.zero.toLocaleString('pt-BR')} m, atirando a ${dist}: o projétil voa ${br(r.t, 2)} s e chega ${br(Math.abs(r.drop))} mil ${ud} e ${br(Math.abs(r.side))} mil à ${lr}. `;
    const ce = Math.round(Math.abs(r.drop) / CLICK), cw = Math.round(Math.abs(r.side) / CLICK), max = r.drop >= 0 ? 600 : 100;
    out.textContent = base + (e.how === 'torre'
      ? ce > max ? `São ${ce} cliques, e a torre só tem ${max}. Mude antes a regulagem (tecla Z) para uma distância maior e corrija o que faltar.`
        : `Gire ${ce} cliques para ${r.drop >= 0 ? 'cima' : 'baixo'} e ${cw} para a ${op}, e mire com o centro.`
      : over ? 'Isso passa das marcas deste retículo: use as torres.' : `Coloque o alvo ${br(Math.abs(r.drop))} mil ${r.drop >= 0 ? 'abaixo' : 'acima'} do centro e ${br(Math.abs(r.side))} mil à ${lr}, como no desenho.`);
  }

  // desenha um retículo no canvas, com `view` mil de raio; devolve a escala
  plate(cv, s, view, under) {
    const w = cv.clientWidth, dpr = Math.min(3, window.devicePixelRatio || 1);
    if (!w) return null;
    cv.width = cv.height = Math.round(w * dpr);
    const ctx = cv.getContext('2d'), c = w / 2, R = c - 3, mil = R / view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    ctx.beginPath(); ctx.arc(c, c, R, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.clip();
    if (under) under(ctx, c, mil);
    RETICLES[s.reticle](ctx, c, c, mil, R, INK);
    ctx.restore();
    ctx.beginPath(); ctx.arc(c, c, R, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.stroke();
    return { ctx, c, mil, R };
  }

  draw() {
    const s = this.scope(), G = GUIDE[s.reticle];
    const p = this.plate($('gm-canvas'), s, G.view);
    if (p) {
      const { ctx, c, mil } = p, fs = Math.max(13, c * 0.07);
      ctx.strokeStyle = ctx.fillStyle = BLUE; ctx.lineWidth = Math.max(1.4, c * 0.007);
      ctx.font = `700 ${fs}px Arial, Helvetica, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const [l, x, y, lx, ly, , , hw, hh] of G.marks) {
        const X = c + x * mil, Y = c + y * mil, A = c + lx * mil, B = c + ly * mil, a = Math.atan2(B - Y, A - X), len = Math.hypot(A - X, B - Y);
        let from = Math.max(3, mil * 0.12);
        if (hw) {
          const W = Math.max(5, hw * mil), H = Math.max(5, hh * mil);
          ctx.beginPath(); ctx.roundRect(X - W, Y - H, W * 2, H * 2, Math.min(W, H)); ctx.stroke();
          from = Math.min(W / Math.max(1e-6, Math.abs(Math.cos(a))), H / Math.max(1e-6, Math.abs(Math.sin(a))));
        }
        const to = len - fs * 0.62;
        if (to > from + 2) {
          ctx.beginPath(); ctx.moveTo(X + Math.cos(a) * from, Y + Math.sin(a) * from); ctx.lineTo(X + Math.cos(a) * to, Y + Math.sin(a) * to); ctx.stroke();
          if (!hw) for (const t of [-0.45, 0.45]) { ctx.beginPath(); ctx.moveTo(X + Math.cos(a) * from, Y + Math.sin(a) * from); ctx.lineTo(X + Math.cos(a) * from + Math.cos(a + t) * fs * 0.45, Y + Math.sin(a) * from + Math.sin(a + t) * fs * 0.45); ctx.stroke(); }
        }
        ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.strokeText(l, A, B); ctx.restore();
        ctx.fillText(l, A, B);
      }
    }
    // exemplo: o alvo aparece onde precisa ficar para o tiro acertar
    const r = this.res, e = this.ex;
    const over = r && beyond(G, r);
    const on = r && (e.how === 'torre' || !over), tx = on && e.how === 'ret' ? r.side : 0, ty = on && e.how === 'ret' ? r.drop : 0;
    const size = e.d >= 2500 ? { 2500: 6, 3000: 6.8, 3500: 7.6, 4000: 8.4 }[e.d] : e.d >= 500 ? 2 + (e.d - 500) / 470 : 0.5 + e.d / 220;
    const rad = ((size / e.d) * 1000) / 2;
    const view = Math.max(G.view * 0.55, Math.hypot(tx, ty) * 1.25 + rad, rad * 2.2);
    this.plate($('gm-ex'), s, view, (ctx, c, mil) => {
      ctx.fillStyle = '#e9efe2'; ctx.fillRect(0, 0, c * 2, c * 2);
      if (!on) return;
      for (let i = 5; i > 0; i--) { ctx.beginPath(); ctx.arc(c + tx * mil, c + ty * mil, Math.max(1.5, rad * mil) * (i / 5), 0, Math.PI * 2); ctx.fillStyle = i === 1 ? '#c8262e' : i % 2 ? '#fff' : '#9aa3ab'; ctx.fill(); ctx.strokeStyle = '#59626a'; ctx.lineWidth = 0.8; ctx.stroke(); }
    });
  }

  // leva a luneta e o rifle do exemplo para o estande
  train() {
    const s = this.scope(), e = this.ex, m = this.menu, fits = settings.loadout.fit || (settings.loadout.fit = {});
    fits[e.rifle] = { ...cleanFit(e.rifle, fits[e.rifle]), o: s.rifle ? '' : s.o };
    saveSettings();
    m.trainOptions();
    m.trainOpt.rifle = e.rifle;
    m.trainOpt.lane = e.d >= 2500 ? 'ultra' : e.d >= 500 ? 'extreme' : 'standard';
    m.openTraining();
  }
}
