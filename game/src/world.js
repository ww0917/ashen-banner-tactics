// The battle rules: movement flood-fill, combat forecasts, damage, healing
// and the enemy commander's plan. Pure state in, pure answers out — the
// renderer and the animation layer never decide what is legal.

import { COLS, ROWS, MAP, TERRAIN, CLASSES, ROSTER, HEAL_AMOUNT } from './config.js';
import { makeRng } from './random.js';

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const terrainAt = (x, y) => TERRAIN[MAP[y][x]];
export const tileChar = (x, y) => MAP[y][x];
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function newBattle(seed = 7) {
  const units = ROSTER.map((r) => {
    const c = CLASSES[r.cls];
    return { ...r, hp: c.hp, maxHp: c.hp, acted: false, alive: true,
             px: r.x, py: r.y, flash: 0, movedTiles: 0 };
  });
  return {
    seed, rng: makeRng(seed), units, round: 1, phase: 'player',
    selectedId: null, mode: 'idle', // idle | move | action
    cursor: { x: 2, y: 4 }, hover: null, log: [],
    over: null, kills: 0, banner: null, bannerT: 0,
    floaters: [], particles: [], shake: 0, time: 0,
    undo: null, muted: false, showHelp: false,
  };
}

export const unitById = (s, id) => s.units.find((u) => u.id === id);
export const unitAt = (s, x, y) => s.units.find((u) => u.alive && u.x === x && u.y === y);
export const stats = (u) => CLASSES[u.cls];
export const aliveOf = (s, side) => s.units.filter((u) => u.alive && u.side === side);

// Effective weapon range; archers shoot one tile farther from a hill.
export function rangeOf(s, u, from = u) {
  const [lo, hi] = stats(u).range;
  const bonus = u.cls === 'archer' && tileChar(from.x, from.y) === 'H' ? 1 : 0;
  return [lo, hi + bonus];
}
export const inRange = (s, u, target, from = u) => {
  const [lo, hi] = rangeOf(s, u, from);
  const d = dist(from, target);
  return d >= lo && d <= hi;
};

// Dijkstra over terrain costs. Allies may be passed through but not stopped
// on; enemies block outright. Returns Map key -> {x, y, cost, prev}.
export function reachable(s, u) {
  const budget = stats(u).move;
  const best = new Map([[key(u.x, u.y), { x: u.x, y: u.y, cost: 0, prev: null }]]);
  const frontier = [{ x: u.x, y: u.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const step = terrainAt(x, y).move;
      if (!isFinite(step)) continue;
      const occ = unitAt(s, x, y);
      if (occ && occ.side !== u.side) continue;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const k = key(x, y);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { x, y, cost, prev: key(cur.x, cur.y) });
        frontier.push({ x, y, cost });
      }
    }
  }
  // Tiles occupied by anyone (including the mover's allies) are not stops,
  // but they stay in the map so paths through allies keep their chain.
  for (const cell of best.values()) {
    const occ = unitAt(s, cell.x, cell.y);
    cell.stop = !occ || occ.id === u.id;
  }
  return best;
}

export function pathTo(reach, x, y) {
  const path = [];
  let k = key(x, y);
  while (k) { const c = reach.get(k); path.unshift({ x: c.x, y: c.y }); k = c.prev; }
  return path;
}

// Every tile a unit could strike from where it stands (for range display),
// and the enemies actually in reach right now.
export function attackTiles(s, u, from = u) {
  const [lo, hi] = rangeOf(s, u, from);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - from.x) + Math.abs(y - from.y);
    if (d >= lo && d <= hi) tiles.push({ x, y });
  }
  return tiles;
}
export const targetsFrom = (s, u, from = u) =>
  aliveOf(s, u.side === 'player' ? 'enemy' : 'player').filter((t) => inRange(s, u, t, from));
export const healTargets = (s, u) => u.cls !== 'cleric' ? [] :
  aliveOf(s, u.side).filter((t) => t.id !== u.id && t.hp < t.maxHp && dist(u, t) >= 1 && dist(u, t) <= 2);

// The forecast the player sees before committing: damage, hit chance and
// whether the defender strikes back. Charge and terrain are folded in.
export function forecast(s, attacker, defender) {
  const charge = attacker.cls === 'lancer' && attacker.movedTiles >= 3 ? 3 : 0;
  const dmg = Math.max(1, stats(attacker).atk + charge - stats(defender).def
    - terrainAt(defender.x, defender.y).def);
  const hit = Math.max(35, Math.min(100, 92 - terrainAt(defender.x, defender.y).avoid
    + (attacker.cls === 'archer' ? 5 : 0)));
  const counter = inRange(s, defender, attacker)
    ? Math.max(1, stats(defender).atk - stats(attacker).def
        - terrainAt(attacker.x, attacker.y).def)
    : 0;
  return { dmg, hit, counter, charge, lethal: dmg >= defender.hp };
}

// Resolve one strike. Returns events for the animation/log layer.
export function strike(s, attacker, defender) {
  const f = forecast(s, attacker, defender);
  const events = [];
  const hitRoll = s.rng() * 100;
  if (hitRoll < f.hit) {
    const spread = Math.floor(s.rng() * 3) - 1; // -1..+1
    const dealt = Math.max(1, f.dmg + spread);
    defender.hp -= dealt;
    events.push({ type: 'hit', from: attacker, to: defender, amount: dealt, charge: f.charge });
    if (attacker.cls === 'mage') {
      for (const other of aliveOf(s, defender.side)) {
        if (other.id !== defender.id && dist(other, defender) === 1) {
          const splash = Math.max(1, Math.floor(dealt / 2));
          other.hp -= splash;
          events.push({ type: 'splash', from: attacker, to: other, amount: splash });
        }
      }
    }
  } else {
    events.push({ type: 'miss', from: attacker, to: defender, amount: 0 });
  }
  for (const u of s.units) if (u.alive && u.hp <= 0) {
    u.hp = 0; u.alive = false;
    if (u.side === 'enemy') s.kills++;
    events.push({ type: 'fall', unit: u });
  }
  // Counterattack, if the defender still stands and can reach.
  if (defender.alive && attacker.alive && f.counter > 0) {
    const counterHit = s.rng() * 100 < 88 - terrainAt(attacker.x, attacker.y).avoid;
    if (counterHit) {
      attacker.hp -= f.counter;
      events.push({ type: 'counter', from: defender, to: attacker, amount: f.counter });
      if (attacker.hp <= 0) {
        attacker.hp = 0; attacker.alive = false;
        if (attacker.side === 'enemy') s.kills++;
        events.push({ type: 'fall', unit: attacker });
      }
    } else {
      events.push({ type: 'miss', from: defender, to: attacker, amount: 0 });
    }
  }
  return events;
}

export function mend(s, cleric, ally) {
  const healed = Math.min(HEAL_AMOUNT, ally.maxHp - ally.hp);
  ally.hp += healed;
  return healed;
}

// Forts mend their occupant at the start of that side's phase.
export function phaseUpkeep(s, side) {
  const healed = [];
  for (const u of aliveOf(s, side)) {
    const amount = terrainAt(u.x, u.y).heal;
    if (amount && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + amount);
      healed.push({ unit: u, amount });
    }
    u.acted = false;
    u.movedTiles = 0;
  }
  return healed;
}

export function checkEnd(s) {
  const mara = unitById(s, 'mara');
  if (!mara.alive || aliveOf(s, 'player').length === 0) return 'defeat';
  if (aliveOf(s, 'enemy').length === 0) return 'victory';
  return null;
}

export function turnOrder(s) {
  return s.units.filter((u) => u.alive)
    .slice().sort((a, b) => stats(b).spd - stats(a).spd || a.name.localeCompare(b.name));
}

// The enemy commander: take a kill if one is offered, else the hardest hit
// from the safest tile, else advance on the nearest banner unit (preferring
// forests and forts to end the move on). Returns {path, target|null}.
export function planEnemy(s, u) {
  const reach = reachable(s, u);
  const players = aliveOf(s, 'player');
  let best = null;
  for (const cell of reach.values()) {
    if (!cell.stop) continue;
    const from = { x: cell.x, y: cell.y };
    const ghost = { ...u, x: cell.x, y: cell.y, movedTiles: cell.cost };
    for (const target of players) {
      if (!inRange(s, ghost, target, from)) continue;
      const f = forecast(s, ghost, target);
      let score = f.dmg * (f.hit / 100) + (f.lethal ? 60 : 0)
        + (target.leader ? 8 : 0) - f.counter * 0.55
        + terrainAt(cell.x, cell.y).def * 1.6 - cell.cost * 0.1;
      if (u.cls === 'mage') score += players.filter(
        (p) => p.id !== target.id && dist(p, target) === 1).length * 4;
      if (!best || score > best.score) best = { score, cell, target };
    }
  }
  if (best) return { path: pathTo(reach, best.cell.x, best.cell.y), target: best.target };
  // No strike available: close the distance, favouring cover.
  let advance = null;
  for (const cell of reach.values()) {
    if (!cell.stop) continue;
    const nearest = Math.min(...players.map((p) => dist(cell, p)));
    const score = -nearest * 10 + terrainAt(cell.x, cell.y).def * 2
      + terrainAt(cell.x, cell.y).avoid * 0.05 - cell.cost * 0.2 + s.rng() * 0.5;
    if (!advance || score > advance.score) advance = { score, cell };
  }
  return { path: pathTo(reach, advance.cell.x, advance.cell.y), target: null };
}

export function scoreOf(s) {
  const survivors = aliveOf(s, 'player').length;
  const hpLeft = aliveOf(s, 'player').reduce((n, u) => n + u.hp, 0);
  return Math.max(0, s.kills * 120 + survivors * 90 + hpLeft * 2 - (s.round - 1) * 35);
}
