// Ashen Banner — game flow: selection, movement, strikes, the enemy phase
// and animation. Rules are delegated to world.js; drawing to render.js.

import { TILE, BOARD_X, BOARD_Y } from './config.js';
import {
  newBattle, unitById, unitAt, stats, reachable, pathTo, attackTiles,
  targetsFrom, healTargets, forecast, strike, mend, phaseUpkeep,
  checkEnd, planEnemy, aliveOf,
} from './world.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { sfx, setMuted } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;

let s = newBattle(seed);
let busy = false;
let pendingTargetId = null;
const shot = params.get('shot');
if (shot) applyShot(s, shot);
window.__ashen = { get state() { return s; } };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const selected = () => (s.selectedId ? unitById(s, s.selectedId) : null);

function log(line) {
  s.log.push(line);
  if (s.log.length > 30) s.log.splice(0, s.log.length - 30);
}
if (!shot) log('Round 1 — your turn. Cross the river and break the Ashen host.');

function floater(unit, textValue, color, size = 22) {
  s.floaters.push({
    x: BOARD_X + unit.px * TILE + TILE / 2,
    y: BOARD_Y + unit.py * TILE + 6,
    text: textValue, color, size, life: 1.25,
  });
}

function burst(unit, color, n = 14) {
  const cx = BOARD_X + unit.px * TILE + TILE / 2;
  const cy = BOARD_Y + unit.py * TILE + TILE / 2;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 30 + Math.random() * 90;
    s.particles.push({
      x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      r: 2 + Math.random() * 3, color, life: 0.7 + Math.random() * 0.4,
    });
  }
}

async function animateMove(unit, path) {
  for (let i = 1; i < path.length; i++) {
    const from = { x: unit.px, y: unit.py };
    const to = path[i];
    const steps = 9;
    for (let k = 1; k <= steps; k++) {
      unit.px = from.x + (to.x - from.x) * (k / steps);
      unit.py = from.y + (to.y - from.y) * (k / steps)
        - Math.sin((k / steps) * Math.PI) * 0.08;
      await sleep(16);
    }
    unit.px = to.x; unit.py = to.y;
    sfx.step();
  }
  unit.x = path[path.length - 1].x;
  unit.y = path[path.length - 1].y;
}

async function animateLunge(attacker, defender) {
  const dx = Math.sign(defender.px - attacker.px) * 0.32;
  const dy = Math.sign(defender.py - attacker.py) * 0.32;
  const ox = attacker.px, oy = attacker.py;
  for (let k = 1; k <= 5; k++) {
    attacker.px = ox + dx * (k / 5);
    attacker.py = oy + dy * (k / 5);
    await sleep(16);
  }
  await sleep(60);
  for (let k = 5; k >= 0; k--) {
    attacker.px = ox + dx * (k / 5);
    attacker.py = oy + dy * (k / 5);
    await sleep(16);
  }
  attacker.px = ox; attacker.py = oy;
}

function attackSound(unit) {
  if (unit.cls === 'archer') sfx.bow();
  else if (unit.cls === 'mage') sfx.magic();
  else sfx.sword();
}

async function resolveStrike(attacker, defender) {
  attackSound(attacker);
  await animateLunge(attacker, defender);
  const events = strike(s, attacker, defender);
  for (const ev of events) {
    if (ev.type === 'hit' || ev.type === 'counter') {
      ev.to.flash = 0.9;
      s.shake = Math.max(s.shake, 0.5);
      floater(ev.to, `-${ev.amount}`, ev.to.side === 'player' ? '#ff8a76' : '#ffe9a8', 24);
      burst(ev.to, ev.from.cls === 'mage' ? '#ff9a3c' : '#e8dcc0');
      sfx.hurt();
      log(ev.type === 'counter'
        ? `${ev.from.name} counters ${ev.to.name} for ${ev.amount}.`
        : `${ev.from.name} hits ${ev.to.name} for ${ev.amount}${ev.charge ? ' (charge!)' : ''}.`);
    } else if (ev.type === 'splash') {
      ev.to.flash = 0.7;
      floater(ev.to, `-${ev.amount}`, '#ffb36b', 18);
      burst(ev.to, '#ff9a3c', 8);
      log(`Ember splash burns ${ev.to.name} for ${ev.amount}.`);
    } else if (ev.type === 'miss') {
      floater(ev.to, 'MISS', '#cfd8e3', 18);
      sfx.miss();
      log(`${ev.from.name} misses ${ev.to.name}.`);
    } else if (ev.type === 'fall') {
      floater(ev.unit, 'FALLEN', '#ff5a47', 20);
      burst(ev.unit, ev.unit.side === 'player' ? '#8fc3ee' : '#ef9a92', 22);
      sfx.fall();
      log(`${ev.unit.name} has fallen!`);
    }
    await sleep(190);
  }
  const end = checkEnd(s);
  if (end && !s.over) {
    s.over = end;
    if (end === 'victory') { sfx.victory(); log('Victory! The vale is free.'); }
    else { sfx.defeat(); log('Defeat — the banner has fallen.'); }
  }
}

function finishUnit(unit) {
  unit.acted = true;
  s.selectedId = null;
  s.mode = 'idle';
  s.undo = null;
  pendingTargetId = null;
  if (s.phase === 'player' && !s.over
      && aliveOf(s, 'player').every((u) => u.acted)) {
    log('Every banner unit has acted — end the turn (E).');
  }
}

function select(unit) {
  s.selectedId = unit.id;
  s.mode = 'move';
  s.cursor = { x: unit.x, y: unit.y };
  pendingTargetId = null;
  sfx.select();
}

async function onTile(tile) {
  if (s.showHelp) { s.showHelp = false; return; }
  if (!tile || busy || s.over || s.phase !== 'player') return;
  s.cursor = tile;
  const clicked = unitAt(s, tile.x, tile.y);
  const sel = selected();

  if (s.mode === 'action' && sel) {
    if (clicked && clicked.side === 'enemy' && targetsFrom(s, sel).includes(clicked)) {
      if (pendingTargetId !== clicked.id) {
        pendingTargetId = clicked.id;
        sfx.select();
        return;
      }
      busy = true;
      pendingTargetId = null;
      await resolveStrike(sel, clicked);
      finishUnit(sel);
      busy = false;
      return;
    }
    if (clicked && healTargets(s, sel).includes(clicked)) {
      busy = true;
      const healed = mend(s, sel, clicked);
      sfx.heal();
      floater(clicked, `+${healed}`, '#7ee787', 24);
      burst(clicked, '#7ee787', 12);
      log(`${sel.name} mends ${clicked.name} for ${healed}.`);
      await sleep(320);
      finishUnit(sel);
      busy = false;
      return;
    }
    if (clicked && clicked.id === sel.id) { finishUnit(sel); sfx.move(); return; }
    sfx.error();
    return;
  }

  // Idle / move mode.
  if (clicked && clicked.side === 'player' && !clicked.acted) {
    if (sel && clicked.id === sel.id) {
      s.mode = 'action';
      s.undo = { x: sel.x, y: sel.y, movedTiles: 0 };
      sfx.select();
    } else select(clicked);
    return;
  }
  if (sel && s.mode === 'move') {
    const reach = reachable(s, sel);
    const cell = reach.get(tile.x + ',' + tile.y);
    if (cell && cell.stop && (tile.x !== sel.x || tile.y !== sel.y)) {
      busy = true;
      s.undo = { x: sel.x, y: sel.y, movedTiles: sel.movedTiles };
      const path = pathTo(reach, tile.x, tile.y);
      sel.movedTiles = cell.cost;
      sfx.move();
      await animateMove(sel, path);
      s.mode = 'action';
      pendingTargetId = null;
      busy = false;
      const targets = targetsFrom(s, sel);
      if (targets.length) log(`${sel.name} can strike ${targets.map((t) => t.name).join(', ')}.`);
      else if (healTargets(s, sel).length) log(`${sel.name} can mend an ally.`);
      return;
    }
  }
  if (clicked && clicked.side === 'enemy') {
    s.selectedId = clicked.id; // inspect the enemy and its range
    s.mode = 'inspect';
    sfx.select();
    return;
  }
  s.selectedId = null;
  s.mode = 'idle';
}

async function enemyPhase() {
  busy = true;
  s.phase = 'enemy';
  s.selectedId = null;
  s.mode = 'idle';
  s.banner = 'ENEMY TURN';
  s.bannerT = 1.5;
  sfx.drum(true);
  log(`Round ${s.round} — the Ashen host moves.`);
  for (const healed of phaseUpkeep(s, 'enemy')) {
    floater(healed.unit, `+${healed.amount}`, '#7ee787', 18);
    log(`${healed.unit.name} recovers ${healed.amount} on the fort.`);
  }
  await sleep(1050);
  for (const unit of aliveOf(s, 'enemy').slice()
      .sort((a, b) => stats(b).spd - stats(a).spd)) {
    if (s.over || !unit.alive) break;
    s.selectedId = unit.id;
    s.mode = 'move';
    await sleep(260);
    const plan = planEnemy(s, unit);
    unit.movedTiles = plan.path.length - 1;
    if (plan.path.length > 1) await animateMove(unit, plan.path);
    s.mode = 'action';
    await sleep(160);
    if (plan.target && plan.target.alive) {
      await resolveStrike(unit, plan.target);
    }
    unit.acted = true;
    await sleep(180);
  }
  s.selectedId = null;
  s.mode = 'idle';
  if (!s.over) {
    s.round++;
    s.phase = 'player';
    s.banner = `ROUND ${s.round} — YOUR TURN`;
    s.bannerT = 1.5;
    sfx.drum(false);
    for (const healed of phaseUpkeep(s, 'player')) {
      floater(healed.unit, `+${healed.amount}`, '#7ee787', 18);
      log(`${healed.unit.name} recovers ${healed.amount} on the fort.`);
    }
    log(`Round ${s.round} — your turn.`);
    await sleep(700);
  }
  busy = false;
}

function onButton(id) {
  if (id === 'help') { s.showHelp = !s.showHelp; return; }
  if (id === 'mute') {
    s.muted = !s.muted;
    setMuted(s.muted);
    return;
  }
  if (id === 'restart') {
    const muted = s.muted;
    s = newBattle(seed);
    s.muted = muted;
    busy = false;
    pendingTargetId = null;
    log('Round 1 — your turn. Cross the river and break the Ashen host.');
    sfx.drum(false);
    return;
  }
  if (busy || s.over || s.phase !== 'player') return;
  if (id === 'end') { enemyPhase(); return; }
  const sel = selected();
  if (id === 'wait' && sel && s.mode === 'action') {
    log(`${sel.name} waits.`);
    finishUnit(sel);
    sfx.move();
  } else if (id === 'undo' && sel && s.undo && s.mode === 'action') {
    sel.x = s.undo.x; sel.y = s.undo.y;
    sel.px = sel.x; sel.py = sel.y;
    sel.movedTiles = s.undo.movedTiles;
    s.undo = null;
    s.mode = 'move';
    pendingTargetId = null;
    sfx.select();
  }
}

function computeUi() {
  const sel = selected();
  const ui = { busy, targetIds: [], healIds: [], hint: [], focus: null };
  const hoverUnit = s.hover ? unitAt(s, s.hover.x, s.hover.y) : null;
  ui.focus = hoverUnit || sel || unitAt(s, s.cursor.x, s.cursor.y);
  if (sel && (s.mode === 'move' || s.mode === 'inspect')) {
    ui.reach = reachable(s, sel);
    if (s.hover && ui.reach.get(s.hover.x + ',' + s.hover.y)?.stop
        && sel.side === 'player' && s.mode === 'move') {
      ui.path = pathTo(ui.reach, s.hover.x, s.hover.y);
      ui.attackTiles = attackTiles(s, sel, s.hover);
    }
  }
  if (sel && s.mode === 'action') {
    ui.attackTiles = attackTiles(s, sel);
    ui.targetIds = targetsFrom(s, sel).map((u) => u.id);
    ui.healIds = healTargets(s, sel).map((u) => u.id);
    const target = (pendingTargetId && unitById(s, pendingTargetId))
      || (hoverUnit && ui.targetIds.includes(hoverUnit.id) ? hoverUnit : null);
    if (target) ui.forecast = { attacker: sel, defender: target, f: forecast(s, sel, target) };
  }
  if (s.over) ui.hint = [s.over === 'victory' ? 'The vale is free.' : 'The banner has fallen.',
    'Press R to fight again.'];
  else if (s.phase === 'enemy') ui.hint = ['The Ashen host is moving…',
    'Watch the bridges and the fort.'];
  else if (!sel || s.mode === 'idle') ui.hint = [
    'Select a blue banner unit.',
    'Tab cycles units; E ends the turn.'];
  else if (s.mode === 'inspect') ui.hint = [
    `${sel.name} — ${stats(sel).label}, range ${stats(sel).range.join('–')}.`,
    'Blue tiles show where it can move.'];
  else if (s.mode === 'move') ui.hint = [
    `Move ${sel.name} (blue tiles), or click`,
    'the unit again to act from here.'];
  else ui.hint = [
    ui.targetIds.length ? 'Click a ringed enemy, then click again to strike.'
      : ui.healIds.length ? 'Click a wounded ally to mend them.'
      : 'No target in range — Wait (Q) or Undo (U).',
    'Click the unit itself to wait.'];
  return ui;
}

attachInput(canvas, {
  onHover(tile) { s.hover = tile; },
  onTile,
  onButton,
  onCancel() {
    if (s.showHelp) { s.showHelp = false; return; }
    if (busy) return;
    if (s.mode === 'action') onButton('undo');
    else { s.selectedId = null; s.mode = 'idle'; pendingTargetId = null; }
  },
  onCursor(dx, dy) {
    s.cursor = {
      x: Math.max(0, Math.min(11, s.cursor.x + dx)),
      y: Math.max(0, Math.min(8, s.cursor.y + dy)),
    };
    s.hover = null;
  },
  onConfirm() { onTile({ ...s.cursor }); },
  onNextUnit() {
    if (busy || s.phase !== 'player' || s.over) return;
    const ready = aliveOf(s, 'player').filter((u) => !u.acted);
    if (!ready.length) { sfx.error(); return; }
    const idx = ready.findIndex((u) => u.id === s.selectedId);
    select(ready[(idx + 1) % ready.length]);
  },
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  s.time += dt;
  if (s.bannerT > 0) s.bannerT -= dt;
  if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 1.6);
  for (const u of s.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 2.2);
  for (const f of s.floaters) { f.y -= dt * 34; f.life -= dt; }
  s.floaters = s.floaters.filter((f) => f.life > 0);
  for (const p of s.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.life -= dt;
  }
  s.particles = s.particles.filter((p) => p.life > 0);
  draw(ctx, s, computeUi());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
