// render.js — draws the valley, terrain, range overlays and every unit's
// silhouette on the canvas. Overlays are translucent so the board, terrain
// and units always stay readable underneath them.
import { COLS, ROWS, terrainCodeAt, key } from './board.js';
import { CLASSES } from './units.js';

export const TILE = 75;
const TERRAIN_FILL = { '.': '#7d9b57', 'F': '#5d7f43', 'H': '#a08b5a', 'W': '#3e7cb1',
                       'B': '#9a7648', 'C': '#8d8577', 'R': '#b39b6d' };

function drawTerrainTile(ctx, code, x, y, t) {
  const px = x * TILE, py = y * TILE;
  ctx.fillStyle = TERRAIN_FILL[code];
  if ((x + y) % 2 === 0 && (code === '.' || code === 'R')) ctx.fillStyle = code === '.' ? '#86a65f' : '#bda678';
  ctx.fillRect(px, py, TILE, TILE);
  ctx.save();
  ctx.translate(px, py);
  if (code === 'F') {                       // pine trees
    for (const [tx, ty, s] of [[22, 30, 1], [48, 22, .8], [36, 50, .9]]) {
      ctx.fillStyle = '#4a3520'; ctx.fillRect(tx - 2, ty + 10 * s, 4, 8 * s);
      ctx.fillStyle = '#2e5d33';
      for (let i = 0; i < 3; i++) {
        const w = (26 - i * 6) * s, yy = ty + 12 * s - i * 11 * s;
        ctx.beginPath(); ctx.moveTo(tx - w / 2, yy); ctx.lineTo(tx + w / 2, yy);
        ctx.lineTo(tx, yy - 16 * s); ctx.closePath(); ctx.fill();
      }
    }
  } else if (code === 'H') {                // hill contours + peak
    ctx.strokeStyle = 'rgba(90,70,40,.55)'; ctx.lineWidth = 2.5;
    for (const r of [26, 17]) { ctx.beginPath(); ctx.arc(37, 44, r, Math.PI, 0); ctx.stroke(); }
    ctx.fillStyle = '#c9b586';
    ctx.beginPath(); ctx.moveTo(18, 52); ctx.lineTo(37, 18); ctx.lineTo(56, 52); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath(); ctx.moveTo(30, 31); ctx.lineTo(37, 18); ctx.lineTo(44, 31); ctx.lineTo(37, 27); ctx.closePath(); ctx.fill();
  } else if (code === 'W') {                // river waves
    ctx.strokeStyle = 'rgba(220,240,255,.65)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const wy of [18, 38, 58]) {
      ctx.beginPath();
      for (let wx = 6; wx <= 69; wx += 6) ctx.lineTo(wx, wy + Math.sin((wx + t / 300 + y * 9) / 9) * 3);
      ctx.stroke();
    }
  } else if (code === 'B') {                // bridge planks
    ctx.fillStyle = '#7c5c33'; ctx.fillRect(0, 8, TILE, 9); ctx.fillRect(0, 58, TILE, 9);
    ctx.fillStyle = '#a87f4e';
    for (let i = 0; i < 5; i++) ctx.fillRect(4 + i * 15, 12, 11, 51);
  } else if (code === 'C') {                // fort walls + banner
    ctx.fillStyle = '#6f675a'; ctx.fillRect(6, 16, 63, 53);
    ctx.fillStyle = '#8d8577';
    for (let i = 0; i < 4; i++) ctx.fillRect(8 + i * 16, 8, 11, 14);
    ctx.fillStyle = '#4a4238'; ctx.fillRect(29, 42, 17, 27);
    ctx.fillStyle = '#c24a3a'; ctx.beginPath();
    ctx.moveTo(37, 2); ctx.lineTo(56, 8); ctx.lineTo(37, 15); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(37, 2); ctx.lineTo(37, 30); ctx.stroke();
  } else if (code === 'R') {                // road stones
    ctx.fillStyle = 'rgba(120,95,60,.5)';
    for (const [sx, sy] of [[18, 22], [44, 36], [26, 54], [56, 58]])
      { ctx.beginPath(); ctx.ellipse(sx, sy, 7, 4.5, .4, 0, 7); ctx.fill(); }
  } else {                                  // grass tufts
    ctx.strokeStyle = 'rgba(60,90,40,.6)'; ctx.lineWidth = 2;
    for (const [gx, gy] of [[16, 56], [52, 24], [62, 60]]) {
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 4, gy - 9);
      ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 7, gy - 10); ctx.stroke();
    }
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(30,40,20,.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + .5, py + .5, TILE - 1, TILE - 1);
}

// One readable silhouette per class: shield, hood+bow, pointed hat, robe,
// plumed helm, horns, crown — team color fills the body.
function drawUnitFigure(ctx, u, cx, cy, t) {
  const player = u.side === 'player';
  const body = player ? '#1f7a72' : '#8e2f26';
  const trim = player ? '#ffd76a' : '#2b2b33';
  const shape = CLASSES[u.cls].shape;
  const bob = Math.sin(t / 420 + u.id * 1.7) * 1.6;
  ctx.save(); ctx.translate(cx, cy + bob);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(0, 26 - bob, 21, 6.5, 0, 0, 7); ctx.fill();
  // body cloak
  ctx.fillStyle = body; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-17, 26); ctx.quadraticCurveTo(-19, -4, -9, -12);
  ctx.lineTo(9, -12); ctx.quadraticCurveTo(19, -4, 17, 26); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = trim; ctx.fillRect(-17, 20, 34, 5);
  // head
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(0, -19, 10.5, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#26221e';
  ctx.beginPath(); ctx.arc(-3.6, -19, 1.7, 0, 7); ctx.arc(3.6, -19, 1.7, 0, 7); ctx.fill();
  // class silhouette
  ctx.fillStyle = trim; ctx.strokeStyle = 'rgba(0,0,0,.5)';
  if (shape === 'shield') {
    ctx.fillStyle = '#cfd8dc';
    ctx.beginPath(); ctx.moveTo(-26, -8); ctx.lineTo(-12, -8); ctx.lineTo(-12, 12);
    ctx.quadraticCurveTo(-19, 24, -26, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = body; ctx.fillRect(-21.5, -6, 5, 22);
    ctx.strokeStyle = '#e8eef2'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(16, 8); ctx.lineTo(27, -16); ctx.stroke();
  } else if (shape === 'hood') {
    ctx.fillStyle = player ? '#2e5d33' : '#3a3f4a';
    ctx.beginPath(); ctx.arc(0, -20, 13.5, Math.PI * .95, Math.PI * 2.05);
    ctx.quadraticCurveTo(0, -34, -13, -19); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#7c5c33'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(20, 2, 15, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#eee'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(24.5, -12); ctx.lineTo(24.5, 16); ctx.stroke();
  } else if (shape === 'hat') {
    ctx.fillStyle = player ? '#5b3a8e' : '#33272e';
    ctx.beginPath(); ctx.moveTo(-15, -25); ctx.lineTo(15, -25); ctx.lineTo(4, -52);
    ctx.quadraticCurveTo(-2, -40, -6, -34); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#7c5c33'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(17, 24); ctx.lineTo(22, -18); ctx.stroke();
    ctx.fillStyle = player ? '#ffb454' : '#b06ee8';
    ctx.beginPath(); ctx.arc(22.5, -22, 6.5, 0, 7); ctx.fill(); ctx.stroke();
  } else if (shape === 'robe') {
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath(); ctx.arc(0, -20, 13, Math.PI, 0); ctx.lineTo(13, -8); ctx.lineTo(-13, -8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c24a3a';
    ctx.fillRect(-3, 0, 6, 17); ctx.fillRect(-8.5, 5, 17, 6);
  } else if (shape === 'helm') {
    ctx.fillStyle = '#b8c4cc';
    ctx.beginPath(); ctx.arc(0, -20, 12, Math.PI, 0); ctx.lineTo(12, -14); ctx.lineTo(-12, -14);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c24a3a';
    ctx.beginPath(); ctx.ellipse(0, -35, 5, 9, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#d8c9a3'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(19, 26); ctx.lineTo(25, -30); ctx.stroke();
    ctx.fillStyle = '#e8eef2';
    ctx.beginPath(); ctx.moveTo(21, -28); ctx.lineTo(29, -28); ctx.lineTo(25, -40); ctx.closePath(); ctx.fill();
  } else if (shape === 'horns') {
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-13, -24, 8, 2.6, 5.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(13, -24, 8, 3.8, .5); ctx.stroke();
    ctx.fillStyle = '#5a4632'; ctx.fillRect(-12, -30, 24, 7);
    ctx.strokeStyle = '#7c5c33'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(18, 18); ctx.lineTo(26, -12); ctx.stroke();
    ctx.fillStyle = '#cfd8dc';
    ctx.beginPath(); ctx.moveTo(26, -20); ctx.quadraticCurveTo(38, -8, 27, 2); ctx.closePath(); ctx.fill();
  } else if (shape === 'crown') {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(-12, -26); ctx.lineTo(-12, -38); ctx.lineTo(-6, -30); ctx.lineTo(0, -41);
    ctx.lineTo(6, -30); ctx.lineTo(12, -38); ctx.lineTo(12, -26); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#e8eef2'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(17, 10); ctx.lineTo(29, -18); ctx.stroke();
    ctx.fillStyle = '#8e2f26'; ctx.fillRect(-24, -6, 9, 30);
  }
  ctx.restore();
}

export function drawBoard(ctx, state, t) {
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
    drawTerrainTile(ctx, terrainCodeAt(x, y), x, y, t);

  // movement range (translucent blue, board stays visible)
  if (state.moveTiles) for (const tile of state.moveTiles.values()) {
    ctx.fillStyle = 'rgba(64,156,255,.38)';
    ctx.fillRect(tile.x * TILE + 2, tile.y * TILE + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(160,210,255,.85)'; ctx.lineWidth = 2;
    ctx.strokeRect(tile.x * TILE + 3, tile.y * TILE + 3, TILE - 6, TILE - 6);
  }
  // weapon range ring (red outline only — never hides the board)
  if (state.rangeTiles) for (const tile of state.rangeTiles) {
    ctx.fillStyle = 'rgba(255,70,50,.13)';
    ctx.fillRect(tile.x * TILE + 2, tile.y * TILE + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(255,90,70,.55)'; ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.strokeRect(tile.x * TILE + 4, tile.y * TILE + 4, TILE - 8, TILE - 8);
    ctx.setLineDash([]);
  }
  // path preview dots
  if (state.pathPreview) {
    ctx.fillStyle = '#ffe9bd';
    for (const p of state.pathPreview) {
      ctx.beginPath(); ctx.arc(p.x * TILE + 37.5, p.y * TILE + 37.5, 6, 0, 7); ctx.fill();
      ctx.strokeStyle = '#8a5a24'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  // cursor
  if (state.cursor) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5;
    ctx.strokeRect(state.cursor.x * TILE + 3, state.cursor.y * TILE + 3, TILE - 6, TILE - 6);
  }

  const sorted = [...state.units].filter(u => u.hp > 0).sort((a, b) => a.py - b.py);
  for (const u of sorted) {
    const cx = u.px * TILE + TILE / 2, cy = u.py * TILE + TILE / 2 + 4;
    if (u === state.active) {           // pulsing ring + bouncing arrow
      const r = 31 + Math.sin(t / 180) * 3;
      ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(cx, cy + 24, r, 11, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = '#ffd76a';
      const ay = cy - 52 + Math.sin(t / 180) * 4;
      ctx.beginPath(); ctx.moveTo(cx - 10, ay); ctx.lineTo(cx + 10, ay); ctx.lineTo(cx, ay + 13);
      ctx.closePath(); ctx.fill();
    }
    if (state.targets && state.targets.has(u.id)) {   // strikeable foe ring
      ctx.strokeStyle = '#ff4030'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(cx, cy + 24, 30, 11, 0, 0, 7); ctx.stroke();
    }
    drawUnitFigure(ctx, u, cx, cy, t);
    if (u.flash > 0) {
      ctx.fillStyle = `rgba(255,60,40,${u.flash * .45})`;
      ctx.beginPath(); ctx.arc(cx, cy - 4, 30, 0, 7); ctx.fill();
    }
    // name + HP bar
    ctx.font = 'bold 14px Georgia, serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.75)';
    ctx.strokeText(u.name, cx, cy + 44);
    ctx.fillStyle = u.side === 'player' ? '#b9f2ec' : '#ffc9bd';
    ctx.fillText(u.name, cx, cy + 44);
    const w = 52, frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(cx - w / 2 - 1, cy + 47, w + 2, 9);
    ctx.fillStyle = frac > .5 ? '#57d977' : frac > .25 ? '#ffb454' : '#ff5040';
    ctx.fillRect(cx - w / 2, cy + 48, w * frac, 7);
    ctx.font = 'bold 11px Georgia, serif'; ctx.fillStyle = '#fff';
    ctx.fillText(`${Math.max(0, u.hp)}/${u.maxHp}`, cx, cy + 55);
  }

  // floating combat text
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.font = 'bold 27px Georgia, serif';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.8)';
    const fy = f.y * TILE + 18 - f.age * 42;
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1.15);
    ctx.strokeText(f.text, f.x * TILE + 37.5, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x * TILE + 37.5, fy);
    ctx.globalAlpha = 1;
  }
  void key;
}
