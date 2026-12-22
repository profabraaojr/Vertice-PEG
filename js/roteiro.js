// Roteiro da campanha: o que se vê e se ouve antes e depois de cada operação.
//
// As falas consultam o progresso salvo. Uma prova registrada na missão 1, um artefato desarmado sem
// erro ou a prisão de Vugo mudam o que a Central diz (e o que ela consegue informar) mais adiante.
import * as THREE from 'three';
import { script, glide, orbit } from './cinema.js';
import { cellToWorld as mapCell, PAD } from './map.js';
import { Bot } from './bot.js';
import { PRIMARY_IDS } from './config.js';

const X = (c) => mapCell(c + PAD);
const at = (cx, cy, y = 0) => [X(cx), y, X(cy)];
const C = 'Central', F = 'Falcão';

// ------------------------------------------------------------------ abertura
export const INTRO = {
  hostage(m) {
    const h = m.hostages[1].b;
    return [
      { ...script([[C, 'Distrito Ferrugem, zona industrial. Há vinte minutos, homens armados da Crakem tomaram um depósito.']]),
        cam: glide(at(10, 30, 17), at(17, 21, 12), at(27, 8, 0), at(28, 5, 1), 52) },
      { ...script([[C, 'Três funcionários estão lá dentro como reféns. Sete criminosos, e não sabemos o que eles vieram buscar.'], [F, 'Entendido, Central. Entrando.']]),
        cam: orbit(m.game.world, h.pos, { r: 4.2, h: 1.9, look: 0.8, sweep: 0.6, prefer: Math.PI }) },
    ];
  },
  bomb(m, prog) {
    const link = prog.m1 && prog.m1.evidence
      ? 'O material que você registrou no depósito era só uma parte do lote. O resto virou um artefato.'
      : 'A perícia encontrou restos de material explosivo no depósito do resgate. O resto virou um artefato.';
    return [
      { ...script([[C, prog.m1 && prog.m1.done ? link : 'Denúncia anônima: a Crakem armou um artefato explosivo no distrito.']]),
        cam: orbit(m.game.world, { ...m.bombPos, y: 0 }, { r: 1.5, h: 0.95, look: 0.2, sweep: 0.5, fov: 34 }), gain: 5 },
      { ...script([[C, 'Ele está em um destes três prédios. A energia foi cortada e o relógio já corre.'], [F, 'Um detector, três prédios. A caminho.']]),
        cam: glide(at(4, 34, 19), at(12, 25, 14), at(18, 14, 0), at(22, 10, 0), 54), gain: 6 },
    ];
  },
  capture(m, prog) {
    const src = prog.m2 && prog.m2.done ? 'O artefato que você desarmou tinha a assinatura de um só homem: Vugo, o chefe da Crakem.' : 'A inteligência localizou Vugo, o chefe da Crakem.';
    const boat = m.escape;
    return [
      { ...script([[C, src], [C, 'Ele se esconde numa cabana na Selva Esmeralda, cercado de guarda-costas.']]),
        cam: glide(at(15, 27, 20), at(27, 17, 15), at(29, 9, 1), at(31, 6.5, 1), 46) },
      { ...script([[C, 'Na casa de barcos, a oeste, há um barco pronto para descer o rio. Se Vugo chegar até ele, perdemos o rastro.'], [F, 'Ele não vai chegar.']]),
        cam: orbit(m.game.world, { x: boat.x - 2.2, z: boat.z }, { r: 6, h: 2.2, look: 0.5, sweep: 0.55, prefer: Math.PI / 2 }) },
    ];
  },
  sniper(m, prog) {
    const got = prog.m3 && prog.m3.done;
    return [
      { ...script([
        [C, got ? 'Vugo está preso. Mas o que resta da Crakem corre para apagar os rastros.' : 'Enquanto Vugo segue foragido, a Crakem corre para apagar os rastros.'],
        [C, 'As provas contra a organização inteira estão neste templo.']]),
      cam: glide(at(27, 14, 9), at(24.5, 10, 4), at(21, 4, 1), at(20.5, 2.4, 1), 48) },
      { ...script([['Agente Lima', 'Lima, Prado e Reis em posição. Vamos entrar a pé.'], [F, 'Do alto eu vejo o caminho inteiro. Podem avançar.']]),
        cam: orbit(m.game.world, m.allies[0].b.pos, { r: 4.4, h: 1.7, look: 1.2, sweep: 0.5, prefer: m.allies[0].b.yaw + Math.PI }) },
    ];
  },
};

// ------------------------------------------------------------------ fechamento das missões 1 a 3
export const OUTRO = {
  hostage(m) {
    const w = m.game.world;
    return [
      { ...script([[C, 'Os três reféns estão a salvo. Bom trabalho, Falcão.']]),
        cam: orbit(w, m.extract, { r: 5.6, h: 1.9, look: 1, sweep: 0.5, prefer: -2.6 }) },
      { ...script([
        [C, m.evidence ? 'O material que você registrou não é de assalto: são componentes de artefato explosivo.' : 'A perícia abriu esta caixa no depósito: componentes de artefato explosivo.'],
        [C, 'Falta metade do lote. A Crakem prepara alguma coisa maior.']]),
      cam: orbit(w, m.evidPos, { r: 1.9, h: 1.35, look: 0.35, sweep: 0.6, fov: 40 }) },
    ];
  },
  bomb(m) {
    const w = m.game.world;
    return [
      { ...script([[C, 'Artefato inerte. A perícia já está com ele.'], [C, 'São os mesmos componentes do depósito do resgate. É o mesmo lote.']]),
        cam: orbit(w, { ...m.bombPos, y: 0 }, { r: 1.5, h: 0.95, look: 0.2, sweep: 0.5, fov: 34 }), gain: 5 },
      { ...script([
        [C, m.wrong ? 'O circuito ficou danificado, mas a montagem tem dono: Vugo, o chefe da Crakem.' : 'Você o entregou intacto. A memória do circuito leva a um nome: Vugo, o chefe da Crakem.'],
        [F, 'Então é atrás dele que eu vou.']]),
      cam: glide(at(12, 25, 12), at(9, 30, 18), at(20, 12, 0), at(20, 12, 2), 54), gain: 6 },
    ];
  },
  capture(m) {
    const L = m.leader;
    return [
      { ...script([[F, 'Vugo, você está preso.'], ['Vugo', 'Você chegou tarde. A esta hora já estão queimando tudo no templo.']]),
        cam: orbit(m.game.world, L.pos, { r: 2.9, h: 1.25, look: 0.85, sweep: 0.55, fov: 42, prefer: L.yaw + Math.PI }) },
      { ...script([[C, 'Prisão confirmada. A Crakem perdeu o chefe.'], [C, 'O templo fica nas Ruínas de Aruanã. São as provas contra a organização inteira. A equipe de Lima já está a caminho.']]),
        cam: glide(at(27, 17, 15), at(15, 28, 21), at(31, 6.5, 1), at(29, 6, 8), 48) },
    ];
  },
};

// ------------------------------------------------------------------ encerramento da campanha
// Os três agentes (os que chegaram vivos) saem do templo com as provas; a Central confirma tudo.
export function finale(m, prog) {
  const g = m.game, w = g.world;
  const team = m.allies.map((a) => a.b).filter((b) => b.alive);
  const got = !!(prog.m3 && prog.m3.done);
  const lost = m.allies.length - team.length;
  // corredor em frente ao templo, livre de colunas
  const lane = (i) => 21.6 + (i - (team.length - 1) / 2) * 0.75;
  const walk = (b, z1, dt, speed) => {
    b.cineMoved = true;
    const go = b.pos.z < z1;
    b.yaw = Math.PI;
    b.vel.x = 0; b.vel.z = go ? speed : 0;
    if (go) b.pos.z += speed * dt;
    b.model.update(dt, b);
  };
  const kase = m.evidObj;
  let falcao = null;
  const carry = () => { const b = team[0]; kase.position.set(b.pos.x + 0.42, b.pos.y + 0.42, b.pos.z + 0.1); kase.rotation.set(0, Math.PI / 2, 0); kase.scale.setScalar(0.6); };
  const calm = (b) => { b.state = 'roam'; b.target = null; b.targetVisible = false; b.pitch = 0; b.ctrl = null; b.pose = null; b.crouching = false; b.crouchT = 0; b.vel.set(0, 0, 0); };
  return [
    // 1. os agentes deixam o templo
    { ...script([['Agente Lima', lost ? 'Provas na mão. Estamos saindo, e nem todos vão andando.' : 'Provas na mão. Os três estão de pé. Estamos saindo.']]),
      start() { team.forEach((b, i) => { calm(b); b.pos.set(X(lane(i)), 0, X(2.2 - (i % 2) * 0.7)); b.yaw = Math.PI; }); },
      tick(dt) { team.forEach((b) => walk(b, X(6.6), dt, 1.5)); carry(); },
      cam: glide(at(23.2, 9.2, 1.5), at(22.8, 8.6, 1.3), at(21.6, 3, 1.5), at(21.6, 5, 1.2), 46) },
    // 2. as provas recuperadas
    { ...script([['Agente Lima', 'Contratos, nomes, contas. Está tudo aqui, Central.']]),
      start() {
        kase.scale.setScalar(1); kase.rotation.set(0, 0.35, 0); kase.position.set(X(21.6), 0, X(7.2));
        if (kase.userData.lid) kase.userData.lid.rotation.x = -1.9;
        team.forEach((b, i) => { b.pos.set(X(21.6 + [0, -0.75, 0.75][i]), 0, X(6.4)); b.yaw = Math.PI; b.crouchT = i ? 0 : 1; });
      },
      cam: glide([X(22.5), 1.35, X(8.3)], [X(22.1), 1.05, X(8.0)], [X(21.6), 0.35, X(7.1)], [X(21.6), 0.4, X(7.0)], 42) },
    // 3. a Central confirma
    { ...script([
      [C, got ? 'Confirmado. Com Vugo preso e estas provas, a estrutura da Crakem está comprometida, de cima a baixo.' : 'Confirmado. Estas provas comprometem a estrutura da Crakem. Falta Vugo, que segue foragido.'],
      [C, 'Mandados saindo agora em todo o país.']]),
    start() { team.forEach((b) => { b.crouchT = 0; }); kase.visible = false; },
    cam: glide(at(24.5, 11, 5), at(28, 16, 13), at(21.6, 5, 1), at(21, 6, 0), 50) },
    // 4. a operação termina
    { ...script([[C, got ? 'Falcão, pode descer. A operação está encerrada.' : 'Falcão, pode descer. Esta parte acabou. A caçada a Vugo continua.'], [F, got ? 'Entendido. Voltando para casa.' : 'Entendido. Ele é o próximo.']]),
      start() {
        falcao = new Bot({ id: 90, name: F, team: 'A', color: 0x1c2532, style: { kind: 'swat' } }, 'recruta');
        const lo = g.player.loadout; // com as armas que o jogador levou
        falcao.fits = g.player.fits;
        falcao.setLoadout(PRIMARY_IDS.includes(lo.primary) ? lo.primary : 'longinus', lo.secondary, false, lo.melee);
        g.scene.add(falcao.model.root);
        falcao.spawnAt(m.player0.x, m.player0.z, Math.PI * 0.85);
        falcao.pos.y = g.player.pos.y;
        g.bots.push(falcao); // sai de cena com os outros quando a partida é desmontada
      },
      tick(dt) { falcao.cineMoved = true; falcao.vel.set(0, 0, 0); falcao.model.update(dt, falcao); },
      cam: (() => {
        const c = new THREE.Vector3(m.player0.x, 0, m.player0.z), p = new THREE.Vector3(), look = new THREE.Vector3();
        return (k) => { const y = g.player.pos.y, a = -0.5 + k * 0.7, r = 3.2 + k * k * 7; return { p: p.set(c.x + Math.sin(a) * r, y + 1.3 + k * k * 3.4, c.z + Math.cos(a) * r), look: look.set(c.x, y + 1.2, c.z), fov: 46 }; };
      })() },
  ];
}
