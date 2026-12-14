// Mouse and keyboard, translated into game intents. The board is a grid of
// 64px tiles; everything outside it is either a button or a dismissal.

import { COLS, ROWS, TILE, BOARD_X, BOARD_Y } from './config.js';
import { BUTTONS } from './render.js';

export function tileFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const px = (event.clientX - rect.left) * scaleX;
  const py = (event.clientY - rect.top) * scaleY;
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  const tile = x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
  const button = BUTTONS.find((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
  return { px, py, tile, button: button ? button.id : null };
}

export function attachInput(canvas, handlers) {
  canvas.addEventListener('mousemove', (event) => {
    const { tile } = tileFromEvent(canvas, event);
    handlers.onHover(tile);
  });
  canvas.addEventListener('mouseleave', () => handlers.onHover(null));
  canvas.addEventListener('click', (event) => {
    const { tile, button } = tileFromEvent(canvas, event);
    if (button) handlers.onButton(button);
    else handlers.onTile(tile);
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    handlers.onCancel();
  });
  window.addEventListener('keydown', (event) => {
    const k = event.key.toLowerCase();
    const moves = {
      arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
      arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
    };
    if (moves[k]) { event.preventDefault(); handlers.onCursor(...moves[k]); }
    else if (k === 'enter' || k === ' ') { event.preventDefault(); handlers.onConfirm(); }
    else if (k === 'escape') handlers.onCancel();
    else if (k === 'tab') { event.preventDefault(); handlers.onNextUnit(); }
    else if (k === 'e') handlers.onButton('end');
    else if (k === 'q' || k === 'w') handlers.onButton('wait');
    else if (k === 'u') handlers.onButton('undo');
    else if (k === 'h') handlers.onButton('help');
    else if (k === 'r') handlers.onButton('restart');
    else if (k === 'm') handlers.onButton('mute');
  });
}
