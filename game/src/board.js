// board.js — the map: terrain types, the valley layout, and movement ranges.
export const COLS = 12;
export const ROWS = 9;

// Terrain: move = movement points to enter (Infinity = impassable),
// def = damage soaked, avoid = hit-chance penalty for attackers shooting in.
export const TERRAIN = {
  '.': { name: 'Plain',  move: 1,        def: 0, avoid: 0,  glyph: '' },
  'F': { name: 'Forest', move: 2,        def: 2, avoid: 15, glyph: '🌲' },
  'H': { name: 'Hill',   move: 2,        def: 1, avoid: 10, glyph: '⛰' },
  'W': { name: 'River',  move: Infinity, def: 0, avoid: 0,  glyph: '🌊' },
  'B': { name: 'Bridge', move: 1,        def: 0, avoid: 0,  glyph: '' },
  'C': { name: 'Fort',   move: 1,        def: 3, avoid: 20, glyph: '🏰', heal: 4 },
  'R': { name: 'Road',   move: 1,        def: 0, avoid: 0,  glyph: '' },
};

// The valley of Emberfall: a river splits the field, one bridge crosses it,
// forests and hills guard both banks, and a fort crowns the far side.
const MAP_ROWS = [
  '..FF...W..H.',
  '.F....RW.F..',
  '....H.RW..F.',
  '..F...RB...C',
  '.H....RW.F..',
  '...FF.RW....',
  '..F...RW.HF.',
  '.H....RW..F.',
  '..FF..RW....',
];

export function terrainAt(x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[MAP_ROWS[y][x]];
}
export function terrainCodeAt(x, y) { return MAP_ROWS[y][x]; }
export const key = (x, y) => x + ',' + y;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// Dijkstra over terrain costs. Occupied tiles block passage for enemies and
// cannot be stopped on by anyone; allies may be passed through.
export function reachableTiles(unit, units) {
  const occupied = new Map(units.filter(u => u.hp > 0 && u !== unit).map(u => [key(u.x, u.y), u]));
  const cost = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [{ x: unit.x, y: unit.y, c: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.c - b.c);
    const cur = queue.shift();
    if (cur.c > cost.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      const t = terrainAt(nx, ny);
      if (!t || t.move === Infinity) continue;
      const blocker = occupied.get(key(nx, ny));
      if (blocker && blocker.side !== unit.side) continue;
      const nc = cur.c + t.move;
      if (nc > unit.mov) continue;
      if (nc < (cost.get(key(nx, ny)) ?? Infinity)) {
        cost.set(key(nx, ny), nc);
        prev.set(key(nx, ny), key(cur.x, cur.y));
        queue.push({ x: nx, y: ny, c: nc });
      }
    }
  }
  const stops = new Map();
  for (const [k, c] of cost) {
    if (occupied.has(k) && k !== key(unit.x, unit.y)) continue;
    const [x, y] = k.split(',').map(Number);
    stops.set(k, { x, y, cost: c });
  }
  return { stops, prev };
}

// Rebuild the walked path (list of tiles) from a reachableTiles result.
export function pathTo(reach, unit, tx, ty) {
  const path = [];
  let k = key(tx, ty);
  while (k && k !== key(unit.x, unit.y)) {
    const [x, y] = k.split(',').map(Number);
    path.unshift({ x, y });
    k = reach.prev.get(k);
  }
  return path;
}

// Every tile a unit could strike from where it stands (its weapon ring).
export function attackTilesFrom(unit, x = unit.x, y = unit.y) {
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
    const d = Math.abs(tx - x) + Math.abs(ty - y);
    if (d >= unit.minRange && d <= unit.maxRange) tiles.push({ x: tx, y: ty });
  }
  return tiles;
}
