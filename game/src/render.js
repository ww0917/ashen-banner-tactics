// All drawing: the vale, its terrain, both war-bands, highlights, the
// turn-order ribbon, unit cards, combat forecasts and end screens.
// The renderer only reads state — rules live in world.js.

import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, PANEL_X, WIDTH, HEIGHT, MAP, OBJECTIVE } from './config.js';
import { stats, terrainAt, tileChar, turnOrder, unitAt, aliveOf, scoreOf } from './world.js';
import { tileHash } from './random.js';

export const BUTTONS = [
  { id: 'end', label: 'End Turn  (E)', x: PANEL_X, y: 724, w: 150, h: 44 },
  { id: 'wait', label: 'Wait  (Q)', x: PANEL_X + 162, y: 724, w: 118, h: 44 },
  { id: 'undo', label: 'Undo  (U)', x: PANEL_X + 292, y: 724, w: 118, h: 44 },
  { id: 'help', label: 'How to play  (H)', x: 24, y: 724, w: 170, h: 44 },
  { id: 'restart', label: 'Restart  (R)', x: 206, y: 724, w: 150, h: 44 },
  { id: 'mute', label: 'Sound  (M)', x: 368, y: 724, w: 140, h: 44 },
];

const INK = '#f3e9d2';
const DIM = '#b8a888';
const GOLD = '#e8b64c';
const PLAYER = '#3f7fbf';
const ENEMY = '#b0403a';

const tilePx = (x) => BOARD_X + x * TILE;
const tilePy = (y) => BOARD_Y + y * TILE;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, { size = 15, color = INK, align = 'left', bold = false, font = 'Georgia, serif' } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

export function draw(ctx, s, ui) {
  ctx.save();
  if (s.shake > 0) {
    const m = s.shake * 6;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }
  drawBackdrop(ctx);
  drawHeader(ctx, s);
  drawBoard(ctx, s, ui);
  drawPanel(ctx, s, ui);
  drawFooter(ctx, s, ui);
  drawFloaters(ctx, s);
  if (s.banner && s.bannerT > 0) drawBanner(ctx, s);
  if (s.over) drawEnd(ctx, s);
  if (s.showHelp) drawHelp(ctx);
  ctx.restore();
}

function drawBackdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  g.addColorStop(0, '#241a12');
  g.addColorStop(0.5, '#1d150f');
  g.addColorStop(1, '#140f0b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  // Faint ember motes drifting over the vale.
  ctx.fillStyle = 'rgba(232,150,70,0.16)';
  for (let i = 0; i < 42; i++) {
    const x = tileHash(i, 3, 9) * WIDTH;
    const y = (tileHash(i, 7, 4) * HEIGHT + (performance.now() / 90 + i * 37) % 60) % HEIGHT;
    ctx.beginPath(); ctx.arc(x, y, 1.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawHeader(ctx, s) {
  text(ctx, 'ASHEN BANNER', 24, 46, { size: 34, bold: true, color: GOLD });
  text(ctx, 'a turn-based tactics battle for the Vale of Cinders', 26, 70, { size: 15, color: DIM });
  text(ctx, OBJECTIVE, 26, 94, { size: 15, color: INK });
  // Phase plaque.
  const label = s.over ? (s.over === 'victory' ? 'VICTORY' : 'DEFEAT')
    : s.phase === 'player' ? 'YOUR TURN' : 'ENEMY TURN';
  const color = s.phase === 'player' && !s.over ? PLAYER : ENEMY;
  rr(ctx, 516, 18, 284, 64, 10);
  ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, label, 658, 50, { size: 24, bold: true, align: 'center', color: INK });
  text(ctx, `Round ${s.round} · Ashen left: ${aliveOf(s, 'enemy').length} · Score ${scoreOf(s)}`,
    658, 72, { size: 14, align: 'center', color: DIM });
  // Army strength bars.
  const p = aliveOf(s, 'player'), e = aliveOf(s, 'enemy');
  const pHp = p.reduce((n, u) => n + u.hp, 0), eHp = e.reduce((n, u) => n + u.hp, 0);
  text(ctx, `Banner ${p.length} standing`, PANEL_X, 40, { size: 15, bold: true, color: '#8fc3ee' });
  text(ctx, `Ashen host ${e.length} standing`, 1256, 40, { size: 15, bold: true, align: 'right', color: '#ef9a92' });
  rr(ctx, PANEL_X, 50, 440, 14, 7); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
  const share = pHp + eHp === 0 ? 0.5 : pHp / (pHp + eHp);
  rr(ctx, PANEL_X, 50, Math.max(14, 440 * share), 14, 7); ctx.fillStyle = PLAYER; ctx.fill();
  rr(ctx, PANEL_X + 440 * share, 50, Math.max(0, 440 * (1 - share)), 14, 7);
  ctx.fillStyle = ENEMY; ctx.fill();
  text(ctx, 'Move every banner unit, then end the turn.',
    PANEL_X, 90, { size: 13.5, color: DIM });
}

function drawBoard(ctx, s, ui) {
  // Frame.
  rr(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 10);
  ctx.fillStyle = '#0f0b08'; ctx.fill();
  ctx.strokeStyle = '#6b5322'; ctx.lineWidth = 2; ctx.stroke();

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, s, x, y);

  // Movement and attack highlights.
  if (ui.reach) for (const cell of ui.reach.values()) {
    if (!cell.stop) continue;
    ctx.fillStyle = 'rgba(86,156,255,0.34)';
    ctx.fillRect(tilePx(cell.x) + 2, tilePy(cell.y) + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(160,205,255,0.75)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(tilePx(cell.x) + 2.5, tilePy(cell.y) + 2.5, TILE - 5, TILE - 5);
  }
  if (ui.attackTiles) for (const t of ui.attackTiles) {
    ctx.fillStyle = 'rgba(232,76,60,0.30)';
    ctx.fillRect(tilePx(t.x) + 2, tilePy(t.y) + 2, TILE - 4, TILE - 4);
  }
  if (ui.path && ui.path.length > 1) {
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.setLineDash([2, 9]);
    ctx.beginPath();
    ui.path.forEach((p, i) => {
      const cx = tilePx(p.x) + TILE / 2, cy = tilePy(p.y) + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Target markers.
  for (const id of ui.targetIds || []) {
    const u = s.units.find((v) => v.id === id);
    if (!u) continue;
    const cx = tilePx(u.x) + TILE / 2, cy = tilePy(u.y) + TILE / 2;
    const pulse = 24 + Math.sin(s.time * 6) * 3;
    ctx.strokeStyle = '#ff5a47'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, pulse, 0, Math.PI * 2); ctx.stroke();
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * (pulse + 2), cy + dy * (pulse + 2));
      ctx.lineTo(cx + dx * (pulse + 10), cy + dy * (pulse + 10));
      ctx.stroke();
    }
  }
  for (const id of ui.healIds || []) {
    const u = s.units.find((v) => v.id === id);
    if (!u) continue;
    const cx = tilePx(u.x) + TILE / 2, cy = tilePy(u.y) + 12;
    ctx.fillStyle = '#7ee787';
    ctx.fillRect(cx - 3, cy - 9, 6, 18);
    ctx.fillRect(cx - 9, cy - 3, 18, 6);
  }

  // Units, back row first.
  const sorted = s.units.filter((u) => u.alive).slice().sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, s, u, ui);

  // Cursor and hover.
  const cur = s.hover || s.cursor;
  ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2.5;
  ctx.strokeRect(tilePx(cur.x) + 1.5, tilePy(cur.y) + 1.5, TILE - 3, TILE - 3);
  if (s.selectedId) {
    const u = s.units.find((v) => v.id === s.selectedId);
    if (u && u.alive) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
      const x = tilePx(u.x), y = tilePy(u.y);
      for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + TILE, y, -1, 1], [x, y + TILE, 1, -1], [x + TILE, y + TILE, -1, -1]]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * 16, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * 16);
        ctx.stroke();
      }
    }
  }
  // Particles.
  for (const p of s.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTile(ctx, s, x, y) {
  const px = tilePx(x), py = tilePy(y), ch = tileChar(x, y);
  const h = tileHash(x, y);
  const checker = (x + y) % 2 === 0;
  let base = checker ? '#7d9b52' : '#74934c';
  if (ch === 'F') base = checker ? '#4e7340' : '#476b3a';
  if (ch === 'H') base = checker ? '#a08b5a' : '#96814f';
  if (ch === '~') base = '#2e6d8f';
  if (ch === 'R' || ch === 'B') base = '#b59a68';
  if (ch === '+') base = '#8d8577';
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);

  if (ch === '.' || ch === 'F') {
    ctx.strokeStyle = 'rgba(40,70,30,0.35)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      const gx = px + 8 + tileHash(x, y, i + 1) * (TILE - 16);
      const gy = py + 10 + tileHash(x, y, i + 11) * (TILE - 18);
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 6);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 7);
      ctx.stroke();
    }
  }
  if (ch === 'R') {
    ctx.fillStyle = 'rgba(120,95,55,0.5)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 10 + tileHash(x, y, i + 21) * 44, py + 10 + tileHash(x, y, i + 31) * 44,
        5, 3.5, h * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (ch === '~') {
    ctx.strokeStyle = 'rgba(190,230,250,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(s.time * 2 + x + i) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 6, wy);
      ctx.quadraticCurveTo(px + 20, wy - 5, px + 34, wy);
      ctx.quadraticCurveTo(px + 46, wy + 5, px + 58, wy);
      ctx.stroke();
    }
  }
  if (ch === 'B') {
    ctx.fillStyle = '#2e6d8f'; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#9a7a4e';
    ctx.fillRect(px, py + 10, TILE, TILE - 20);
    ctx.strokeStyle = 'rgba(70,48,24,0.7)'; ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(px + i * 16, py + 10); ctx.lineTo(px + i * 16, py + TILE - 10); ctx.stroke();
    }
    ctx.fillStyle = '#6e5433';
    ctx.fillRect(px, py + 6, TILE, 6); ctx.fillRect(px, py + TILE - 12, TILE, 6);
  }
  if (ch === 'H') {
    ctx.fillStyle = 'rgba(90,70,40,0.55)';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 50); ctx.lineTo(px + 32, py + 14); ctx.lineTo(px + 56, py + 50);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(240,230,205,0.85)';
    ctx.beginPath();
    ctx.moveTo(px + 25, py + 25); ctx.lineTo(px + 32, py + 14); ctx.lineTo(px + 39, py + 25);
    ctx.lineTo(px + 32, py + 21); ctx.closePath(); ctx.fill();
  }
  if (ch === 'F') {
    drawTree(ctx, px + 20 + h * 8, py + 40, 1);
    drawTree(ctx, px + 42 - h * 6, py + 46, 0.8);
    drawTree(ctx, px + 32, py + 30, 0.65);
  }
  if (ch === '+') {
    ctx.fillStyle = '#6f675a'; ctx.fillRect(px + 8, py + 16, TILE - 16, TILE - 16);
    ctx.fillStyle = '#857c6c'; ctx.fillRect(px + 12, py + 10, TILE - 24, 12);
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 12 + i * 11, py + 4, 7, 9);
    ctx.fillStyle = '#3a332a'; ctx.fillRect(px + 26, py + 36, 12, 20);
    ctx.fillStyle = x < COLS / 2 ? PLAYER : ENEMY;
    ctx.beginPath();
    ctx.moveTo(px + 32, py + 4); ctx.lineTo(px + 46, py + 9); ctx.lineTo(px + 32, py + 14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3a332a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 32, py + 2); ctx.lineTo(px + 32, py + 16); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(20,26,14,0.28)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawTree(ctx, cx, baseY, scale) {
  ctx.fillStyle = '#5b4126';
  ctx.fillRect(cx - 2.5 * scale, baseY - 10 * scale, 5 * scale, 11 * scale);
  for (let i = 0; i < 3; i++) {
    const w = (26 - i * 6) * scale, y = baseY - 8 * scale - i * 11 * scale;
    ctx.fillStyle = ['#2f5d33', '#386b3a', '#41804a'][i];
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, y); ctx.lineTo(cx, y - 18 * scale); ctx.lineTo(cx + w / 2, y);
    ctx.closePath(); ctx.fill();
  }
}

function drawUnit(ctx, s, u, ui) {
  const cx = tilePx(u.px) + TILE / 2;
  const cy = tilePy(u.py) + TILE / 2 + 6 + Math.sin(s.time * 2.4 + u.x * 1.7 + u.y) * 1.2;
  const team = u.side === 'player' ? PLAYER : ENEMY;
  const dark = u.side === 'player' ? '#274d73' : '#6e2622';
  const spent = u.acted && s.phase === u.side && !s.over;
  ctx.save();
  if (spent) ctx.globalAlpha = 0.55;
  // Shadow and team ring.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 20, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = team; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy + 20, 18, 6.5, 0, 0, Math.PI * 2); ctx.stroke();

  if (u.cls === 'lancer') drawHorse(ctx, cx, cy, dark, team);
  // Cloak / body.
  ctx.fillStyle = team;
  ctx.beginPath();
  ctx.moveTo(cx - 11, cy + 19);
  ctx.quadraticCurveTo(cx - 13, cy - 4, cx - 6, cy - 12);
  ctx.lineTo(cx + 6, cy - 12);
  ctx.quadraticCurveTo(cx + 13, cy - 4, cx + 11, cy + 19);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = dark;
  ctx.fillRect(cx - 11, cy + 13, 22, 6);
  // Head.
  ctx.fillStyle = u.side === 'player' ? '#f0c8a0' : '#c9a189';
  ctx.beginPath(); ctx.arc(cx, cy - 18, 8.5, 0, Math.PI * 2); ctx.fill();
  drawGear(ctx, u, cx, cy, team, dark);
  if (u.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, u.flash);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(cx, cy - 4, 20, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = spent ? 0.55 : 1;
  }
  ctx.restore();

  // Name + HP bar.
  const bw = 46, bx = cx - bw / 2, by = tilePy(u.py) + TILE - 11;
  ctx.fillStyle = 'rgba(0,0,0,0.62)';
  rr(ctx, bx - 2, by - 13, bw + 4, 22, 4); ctx.fill();
  text(ctx, u.leader ? '★ ' + u.name.split(' ')[0] : u.name.split(' ')[0], cx, by - 3,
    { size: 10.5, align: 'center', bold: true, color: u.side === 'player' ? '#cfe6ff' : '#ffd2cb' });
  ctx.fillStyle = '#3a2c20'; ctx.fillRect(bx, by, bw, 5);
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#69c24a' : frac > 0.25 ? '#e8b64c' : '#e04c3a';
  ctx.fillRect(bx, by, bw * frac, 5);
  if (spent) text(ctx, '✓', cx + 20, cy - 14, { size: 15, bold: true, color: '#d8e6c8' });
}

function drawHorse(ctx, cx, cy, dark, team) {
  ctx.fillStyle = '#7a5a3d';
  ctx.beginPath(); ctx.ellipse(cx, cy + 12, 21, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 14, cy + 8); ctx.lineTo(cx + 27, cy - 4); ctx.lineTo(cx + 31, cy + 1);
  ctx.lineTo(cx + 20, cy + 13); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5b4126'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (const dx of [-14, -6, 10, 17]) {
    ctx.beginPath(); ctx.moveTo(cx + dx, cy + 18); ctx.lineTo(cx + dx, cy + 27); ctx.stroke();
  }
  ctx.fillStyle = team;
  ctx.fillRect(cx - 10, cy + 2, 20, 8);
}

function drawGear(ctx, u, cx, cy, team, dark) {
  ctx.lineCap = 'round';
  if (u.cls === 'knight' || u.cls === 'warden') {
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath(); ctx.arc(cx, cy - 20, 9, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 9, cy - 20, 18, 4);
    ctx.strokeStyle = u.cls === 'warden' ? '#e04c3a' : GOLD; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(cx, cy - 29); ctx.quadraticCurveTo(cx + 8, cy - 34, cx + 12, cy - 26); ctx.stroke();
    // Shield.
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy - 8); ctx.lineTo(cx - 6, cy - 8); ctx.lineTo(cx - 6, cy + 8);
    ctx.quadraticCurveTo(cx - 12, cy + 15, cx - 18, cy + 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.stroke();
    // Sword.
    ctx.strokeStyle = '#e8ecf2'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx + 11, cy + 4); ctx.lineTo(cx + 22, cy - 14); ctx.stroke();
    ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(cx + 8, cy + 1); ctx.lineTo(cx + 14, cy + 7); ctx.stroke();
  } else if (u.cls === 'archer') {
    ctx.fillStyle = u.side === 'player' ? '#2f6b46' : '#4a2c33';
    ctx.beginPath(); ctx.arc(cx, cy - 21, 9, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx + 13, cy - 4, 15, -Math.PI * 0.55, Math.PI * 0.55); ctx.stroke();
    ctx.strokeStyle = '#e8e0cc'; ctx.lineWidth = 1.2;
    const a1 = -Math.PI * 0.55, a2 = Math.PI * 0.55;
    ctx.beginPath();
    ctx.moveTo(cx + 13 + Math.cos(a1) * 15, cy - 4 + Math.sin(a1) * 15);
    ctx.lineTo(cx + 13 + Math.cos(a2) * 15, cy - 4 + Math.sin(a2) * 15);
    ctx.stroke();
  } else if (u.cls === 'mage') {
    ctx.fillStyle = u.side === 'player' ? '#5b3a8f' : '#3d2440';
    ctx.beginPath();
    ctx.moveTo(cx - 13, cy - 22); ctx.lineTo(cx + 2, cy - 42); ctx.lineTo(cx + 12, cy - 22);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - 14, cy - 24, 28, 4);
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx + 14, cy + 16); ctx.lineTo(cx + 17, cy - 22); ctx.stroke();
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath(); ctx.arc(cx + 17, cy - 26, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,180,90,0.35)';
    ctx.beginPath(); ctx.arc(cx + 17, cy - 26, 10, 0, Math.PI * 2); ctx.fill();
  } else if (u.cls === 'cleric') {
    ctx.strokeStyle = '#f3e9d2'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy - 19, 10, Math.PI * 0.9, Math.PI * 2.1); ctx.stroke();
    ctx.strokeStyle = '#c8a24c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx + 14, cy + 16); ctx.lineTo(cx + 14, cy - 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 8, cy - 18); ctx.lineTo(cx + 20, cy - 18); ctx.stroke();
  } else if (u.cls === 'lancer') {
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath(); ctx.arc(cx, cy - 20, 8.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#d8b46a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx + 8, cy + 8); ctx.lineTo(cx + 30, cy - 20); ctx.stroke();
    ctx.fillStyle = team;
    ctx.beginPath();
    ctx.moveTo(cx + 24, cy - 14); ctx.lineTo(cx + 15, cy - 8); ctx.lineTo(cx + 22, cy - 5);
    ctx.closePath(); ctx.fill();
  } else if (u.cls === 'brute') {
    ctx.strokeStyle = '#3a2c20'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx - 8, cy - 24); ctx.quadraticCurveTo(cx - 16, cy - 30, cx - 15, cy - 36); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 8, cy - 24); ctx.quadraticCurveTo(cx + 16, cy - 30, cx + 15, cy - 36); ctx.stroke();
    ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx + 12, cy + 10); ctx.lineTo(cx + 22, cy - 12); ctx.stroke();
    ctx.fillStyle = '#9aa0aa';
    ctx.beginPath(); ctx.ellipse(cx + 24, cy - 16, 7, 10, 0.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPanel(ctx, s, ui) {
  const x = PANEL_X, w = 440;
  rr(ctx, x - 6, BOARD_Y - 8, w + 12, ROWS * TILE + 16, 10);
  ctx.fillStyle = 'rgba(16,11,8,0.72)'; ctx.fill();
  ctx.strokeStyle = '#6b5322'; ctx.lineWidth = 1.5; ctx.stroke();

  // Turn order ribbon.
  text(ctx, 'TURN ORDER', x, BOARD_Y + 16, { size: 14, bold: true, color: GOLD });
  text(ctx, 'by speed · ✓ = has acted', x + w, BOARD_Y + 16, { size: 12.5, color: DIM, align: 'right' });
  const order = turnOrder(s);
  order.forEach((u, i) => {
    const col = i % 6, row = Math.floor(i / 6);
    const cx = x + col * 74, cy = BOARD_Y + 26 + row * 52;
    const isSel = u.id === s.selectedId;
    const spent = u.acted && s.phase === u.side;
    rr(ctx, cx, cy, 68, 46, 7);
    ctx.fillStyle = isSel ? 'rgba(232,182,76,0.28)' : 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = u.side === 'player' ? PLAYER : ENEMY;
    ctx.lineWidth = isSel ? 2.5 : 1.4; ctx.stroke();
    ctx.globalAlpha = spent ? 0.45 : 1;
    text(ctx, (u.leader ? '★' : '') + u.name.split(' ')[0], cx + 34, cy + 19,
      { size: 12.5, bold: true, align: 'center' });
    text(ctx, `${stats(u).label} · ${stats(u).spd}${spent ? ' ✓' : ''}`, cx + 34, cy + 36,
      { size: 11, align: 'center', color: DIM });
    ctx.globalAlpha = 1;
  });

  drawUnitCard(ctx, s, ui, x, BOARD_Y + 140, w);
  drawForecast(ctx, s, ui, x, BOARD_Y + 322, w);

  // Battle log.
  const ly = BOARD_Y + 452;
  text(ctx, 'BATTLE LOG', x, ly, { size: 13, bold: true, color: GOLD });
  s.log.slice(-5).forEach((line, i) => {
    text(ctx, line, x, ly + 20 + i * 19, { size: 13.5, color: i === Math.min(4, s.log.length - 1) ? INK : DIM });
  });
}

function drawUnitCard(ctx, s, ui, x, y, w) {
  const focus = ui.focus;
  rr(ctx, x, y, w, 168, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fill();
  ctx.strokeStyle = 'rgba(232,182,76,0.4)'; ctx.lineWidth = 1.2; ctx.stroke();
  if (!focus) {
    const cur = s.hover || s.cursor;
    const t = terrainAt(cur.x, cur.y);
    text(ctx, `${t.name}`, x + 16, y + 34, { size: 21, bold: true });
    text(ctx, t.move === Infinity ? 'Impassable — cross at a bridge.'
      : `Move cost ${t.move} · defence +${t.def} · avoid +${t.avoid}${t.heal ? ` · heals ${t.heal}/round` : ''}`,
      x + 16, y + 62, { size: 15, color: DIM });
    text(ctx, 'Select a blue banner unit to move it.', x + 16, y + 96, { size: 15.5 });
    text(ctx, 'Blue tiles: movement. Red tiles: weapon range.', x + 16, y + 120, { size: 15, color: DIM });
    text(ctx, 'Click an enemy in range to see the forecast,', x + 16, y + 144, { size: 15, color: DIM });
    text(ctx, 'then click again to strike.', x + 16, y + 164 - 20, { size: 15, color: DIM });
    return;
  }
  const c = stats(focus);
  const team = focus.side === 'player' ? '#8fc3ee' : '#ef9a92';
  text(ctx, `${focus.leader ? '★ ' : ''}${focus.name}`, x + 16, y + 36, { size: 24, bold: true, color: team });
  text(ctx, `${c.label} · ${focus.side === 'player' ? 'Banner' : 'Ashen host'}`, x + w - 16, y + 36,
    { size: 15, align: 'right', color: DIM });
  // HP bar.
  rr(ctx, x + 16, y + 50, w - 32, 16, 8);
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
  const frac = Math.max(0, focus.hp / focus.maxHp);
  if (frac > 0) {
    rr(ctx, x + 16, y + 50, Math.max(16, (w - 32) * frac), 16, 8);
    ctx.fillStyle = frac > 0.5 ? '#69c24a' : frac > 0.25 ? '#e8b64c' : '#e04c3a'; ctx.fill();
  }
  text(ctx, `HP ${focus.hp} / ${focus.maxHp}`, x + w / 2, y + 63, { size: 13, bold: true, align: 'center' });
  const rows = [
    ['Attack', c.atk], ['Defence', c.def], ['Move', c.move],
    ['Range', c.range[0] === c.range[1] ? c.range[0] : `${c.range[0]}–${c.range[1]}`],
    ['Speed', c.spd], ['Ground', terrainAt(focus.x, focus.y).name],
  ];
  rows.forEach(([label, value], i) => {
    const cx = x + 16 + (i % 3) * 146, cy = y + 96 + Math.floor(i / 3) * 30;
    text(ctx, label, cx, cy, { size: 13, color: DIM });
    text(ctx, String(value), cx + 74, cy, { size: 16, bold: true });
  });
  text(ctx, c.skill, x + 16, y + 156, { size: 14.5, color: GOLD });
}

function drawForecast(ctx, s, ui, x, y, w) {
  rr(ctx, x, y, w, 116, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fill();
  ctx.strokeStyle = 'rgba(232,182,76,0.4)'; ctx.lineWidth = 1.2; ctx.stroke();
  if (ui.forecast) {
    const { attacker, defender, f } = ui.forecast;
    text(ctx, 'COMBAT FORECAST', x + 16, y + 28, { size: 13, bold: true, color: GOLD });
    text(ctx, `${attacker.name} → ${defender.name}`, x + 16, y + 56, { size: 19, bold: true });
    text(ctx, `${f.dmg} damage · ${f.hit}% to hit${f.charge ? ' · CHARGE +3' : ''}${f.lethal ? ' · LETHAL' : ''}`,
      x + 16, y + 80, { size: 15.5, color: f.lethal ? '#ff8a76' : INK });
    text(ctx, f.counter > 0 ? `Counter: ${f.counter} damage back` : 'No counterattack',
      x + 16, y + 102, { size: 14.5, color: DIM });
    text(ctx, 'Click again to strike', x + w - 16, y + 56, { size: 14, align: 'right', color: GOLD });
    return;
  }
  text(ctx, 'ORDERS', x + 16, y + 28, { size: 13, bold: true, color: GOLD });
  const lines = ui.hint || ['Select a unit.'];
  lines.slice(0, 3).forEach((line, i) =>
    text(ctx, line, x + 16, y + 56 + i * 24, { size: 15.5, color: i === 0 ? INK : DIM }));
}

function drawFooter(ctx, s, ui) {
  for (const b of BUTTONS) {
    const disabled = (b.id === 'end' && (s.phase !== 'player' || !!s.over || ui.busy))
      || (b.id === 'wait' && s.mode !== 'action')
      || (b.id === 'undo' && !s.undo);
    rr(ctx, b.x, b.y, b.w, b.h, 9);
    ctx.fillStyle = disabled ? 'rgba(255,255,255,0.04)' : 'rgba(232,182,76,0.16)';
    ctx.fill();
    ctx.strokeStyle = disabled ? 'rgba(184,168,136,0.35)' : GOLD;
    ctx.lineWidth = 1.4; ctx.stroke();
    const label = b.id === 'mute' ? (s.muted ? 'Sound off  (M)' : 'Sound on  (M)') : b.label;
    text(ctx, label, b.x + b.w / 2, b.y + 28,
      { size: 15, bold: true, align: 'center', color: disabled ? DIM : INK });
  }
  text(ctx, 'Mouse: select · move · strike    Keys: arrows/WASD cursor · Enter select · Tab next unit · E end turn',
    24, 792, { size: 13.5, color: DIM });
}

function drawFloaters(ctx, s) {
  for (const f of s.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    text(ctx, f.text, f.x, f.y, { size: f.size || 22, bold: true, align: 'center', color: f.color });
    ctx.globalAlpha = 1;
  }
}

function drawBanner(ctx, s) {
  const alpha = Math.min(1, s.bannerT / 0.35, (1.6 - s.bannerT) / 0.3 + 1);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const y = BOARD_Y + ROWS * TILE / 2 - 44;
  ctx.fillStyle = 'rgba(10,7,5,0.78)';
  ctx.fillRect(BOARD_X, y, COLS * TILE, 88);
  ctx.fillStyle = s.phase === 'player' ? PLAYER : ENEMY;
  ctx.fillRect(BOARD_X, y, COLS * TILE, 4);
  ctx.fillRect(BOARD_X, y + 84, COLS * TILE, 4);
  text(ctx, s.banner, BOARD_X + COLS * TILE / 2, y + 56,
    { size: 38, bold: true, align: 'center', color: INK });
  ctx.restore();
}

function drawEnd(ctx, s) {
  ctx.fillStyle = 'rgba(8,5,4,0.72)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const win = s.over === 'victory';
  rr(ctx, 340, 190, 600, 400, 16);
  ctx.fillStyle = '#211710'; ctx.fill();
  ctx.strokeStyle = win ? GOLD : ENEMY; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, win ? '★ VICTORY ★' : 'DEFEAT', 640, 280,
    { size: 54, bold: true, align: 'center', color: win ? GOLD : '#ef9a92' });
  text(ctx, win ? 'The Ashen Warden falls and the vale is free.'
    : 'The banner falls in the Vale of Cinders.', 640, 322, { size: 18, align: 'center', color: DIM });
  const rows = [
    ['Rounds fought', s.round],
    ['Ashen host defeated', `${s.kills} / 7`],
    ['Banner standing', `${aliveOf(s, 'player').length} / 5`],
    ['Final score', scoreOf(s)],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, 470, 378 + i * 36, { size: 17, color: DIM });
    text(ctx, String(value), 810, 378 + i * 36, { size: 19, bold: true, align: 'right' });
  });
  text(ctx, 'Press R or click Restart to fight again', 640, 548,
    { size: 16, align: 'center', color: GOLD });
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(8,5,4,0.78)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  rr(ctx, 290, 110, 700, 580, 16);
  ctx.fillStyle = '#211710'; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, 'HOW TO PLAY', 640, 168, { size: 34, bold: true, align: 'center', color: GOLD });
  const lines = [
    'Defeat all 7 of the Ashen host. If Mara (★) falls, you lose.',
    '',
    'Each round: move every blue banner unit once, in any order,',
    'then press End Turn and the Ashen host answers.',
    '',
    'Click a unit — blue tiles are its movement, red tiles its range.',
    'Click a blue tile to move, then click a ringed enemy to see',
    'the combat forecast; click again to strike. W waits, U undoes',
    'a move before you act. Bea the cleric mends allies instead.',
    '',
    'Terrain: forest +2 defence, hill +1 and +1 archer range,',
    'fort +3 and heals 4 a round. The river is impassable —',
    'cross at the bridges, and do not get caught on them.',
    '',
    'Skills: Fenn charges for +3 after moving 3+ tiles, Orin\'s',
    'ember magic splashes neighbours, Sylvi shoots 2–3 tiles.',
    '',
    'Keys: arrows/WASD + Enter, Tab next unit, E end turn,',
    'H help, M sound, R restart.  ?seed=N replays a battle.',
  ];
  lines.forEach((line, i) =>
    text(ctx, line, 640, 208 + i * 25, { size: 16.5, align: 'center', color: INK }));
  text(ctx, 'Click anywhere or press H to close', 640, 662,
    { size: 15, align: 'center', color: GOLD });
}
