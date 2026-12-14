// input.js — mouse picking and keyboard cursor for the board.
import { TILE } from './render.js';
import { COLS, ROWS } from './board.js';

export function tileFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) * (canvas.width / rect.width) / TILE);
  const y = Math.floor((event.clientY - rect.top) * (canvas.height / rect.height) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

// Wire mouse + keys to game callbacks: onHover(tile), onClick(tile),
// onCursor(tile), onConfirm(), onWait(), onRestart().
export function attachInput(canvas, game) {
  canvas.addEventListener('mousemove', e => {
    const tile = tileFromEvent(canvas, e);
    if (tile) { game.cursor = tile; game.onHover(tile); }
  });
  canvas.addEventListener('click', e => {
    const tile = tileFromEvent(canvas, e);
    if (tile) game.onClick(tile);
  });
  window.addEventListener('keydown', e => {
    const cur = game.cursor || { x: 0, y: 0 };
    const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
                    a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
    if (moves[e.key]) {
      e.preventDefault();
      game.cursor = { x: Math.max(0, Math.min(COLS - 1, cur.x + moves[e.key][0])),
                      y: Math.max(0, Math.min(ROWS - 1, cur.y + moves[e.key][1])) };
      game.onHover(game.cursor);
    } else if (e.key === 'Enter') { e.preventDefault(); game.onClick(game.cursor); }
    else if (e.key === ' ') { e.preventDefault(); game.onWait(); }
    else if (e.key === 'r' || e.key === 'R') game.onRestart();
  });
}
