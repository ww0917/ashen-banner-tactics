// Screenshot setups (?shot=battle|move|enemy|victory). Each one stages a
// real mid-battle position through the same state the game itself uses —
// no mock UI — so the screenshots are honest renders of play.

import { unitById } from './world.js';

function place(s, id, x, y, hp = null) {
  const u = unitById(s, id);
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp !== null) u.hp = hp;
  return u;
}

function midBattle(s) {
  s.round = 4;
  place(s, 'mara', 6, 4, 24);    // in the forest, holding the centre
  place(s, 'fenn', 8, 5, 26);    // on the south bridge, mid-charge
  place(s, 'sylvi', 5, 3, 21);   // archer on the hill
  place(s, 'orin', 6, 3, 16);
  place(s, 'bea', 4, 5, 22);
  place(s, 'ghor', 9, 4, 19);
  place(s, 'sable', 9, 5, 14);   // Fenn's charge target
  place(s, 'karg', 9, 2, 30);
  place(s, 'vex', 9, 3, 15);
  place(s, 'mire', 10, 5, 19);
  place(s, 'ruun', 11, 6, 21);
  place(s, 'ashen', 11, 4, 36);
  s.kills = 0;
  s.log = [
    'Round 4 — the banner crosses the river.',
    'Sylvi shoots Vex from the hill for 7.',
    'Ghor lumbers toward the bridge.',
    'Bea mends Orin for 3.',
  ];
}

export function applyShot(s, name) {
  if (name === 'battle') {
    midBattle(s);
    const fenn = unitById(s, 'fenn');
    fenn.movedTiles = 4;
    s.selectedId = 'fenn';
    s.mode = 'action';
    s.hover = { x: 9, y: 5 };
    s.cursor = { x: 9, y: 5 };
    s.log.push('Fenn charges Sable on the bridge!');
  } else if (name === 'move') {
    midBattle(s);
    place(s, 'fenn', 5, 6, 26);
    s.selectedId = 'fenn';
    s.mode = 'move';
    s.hover = { x: 8, y: 5 };
    s.cursor = { x: 8, y: 5 };
    s.log.push('Fenn can reach the south bridge.');
  } else if (name === 'enemy') {
    midBattle(s);
    s.phase = 'enemy';
    s.selectedId = 'ghor';
    s.mode = 'move';
    s.banner = 'ENEMY TURN';
    s.bannerT = 1.2;
    s.hover = { x: 9, y: 4 };
    s.cursor = { x: 9, y: 4 };
    unitById(s, 'mara').acted = true;
    unitById(s, 'sylvi').acted = true;
    s.log.push('The Ashen host answers…');
  } else if (name === 'victory') {
    midBattle(s);
    s.round = 7;
    for (const u of s.units) {
      if (u.side === 'enemy') { u.alive = false; u.hp = 0; }
    }
    place(s, 'mara', 10, 4, 17);
    place(s, 'fenn', 9, 5, 12);
    place(s, 'bea', 8, 5, 22);
    s.kills = 7;
    s.over = 'victory';
    s.log.push('The Ashen Warden falls!');
  }
}
