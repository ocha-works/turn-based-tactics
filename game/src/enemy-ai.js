// enemy-ai.js — how Brakk's raiders think: finish the wounded, prefer soft
// targets they can actually reach, take cover when they cannot strike, and
// never walk into the river. The warlord holds his fort until you come close.
import { reachableTiles, manhattan, terrainAt, key } from './board.js';
import { forecastStrike } from './combat.js';

// Choose { moveTo, target|null } for one enemy unit's turn.
export function planEnemyTurn(unit, units, round) {
  const foes = units.filter(u => u.hp > 0 && u.side !== unit.side);
  const reach = reachableTiles(unit, units);
  let best = null;

  for (const stop of reach.stops.values()) {
    const ghost = { ...unit, x: stop.x, y: stop.y, movedTiles: stop.cost };
    for (const foe of foes) {
      const d = manhattan(ghost, foe);
      if (d < unit.minRange || d > unit.maxRange) continue;
      const f = forecastStrike(ghost, foe);
      let score = f.dmg * (f.hit / 100) * 10;
      if (f.kills) score += 400;                       // finish them
      score += (foe.maxHp - foe.hp) * 2;               // hunt the wounded
      if (foe.healPower) score += 60;                  // kill the cleric
      if (foe.maxRange > 1) score += 25;               // then the shooters
      score += terrainAt(stop.x, stop.y).def * 8;      // strike from cover
      score -= stop.cost;                              // small laziness tax
      if (!best || score > best.score) best = { score, moveTo: stop, target: foe };
    }
  }
  if (best) return best;

  // Nobody in reach: advance toward the nearest foe, ending on good ground.
  // Brakk guards the fort until round 3 or a foe comes within 5 tiles.
  const nearest = foes.reduce((a, b) => manhattan(unit, a) <= manhattan(unit, b) ? a : b);
  if (unit.cls === 'warlord' && round < 3 && manhattan(unit, nearest) > 5) {
    return { moveTo: { x: unit.x, y: unit.y, cost: 0 }, target: null };
  }
  let bestStop = { x: unit.x, y: unit.y, cost: 0 }, bestScore = -Infinity;
  for (const stop of reach.stops.values()) {
    const d = Math.min(...foes.map(f => manhattan(stop, f)));
    const t = terrainAt(stop.x, stop.y);
    // Ranged units keep their distance; melee units close in.
    const want = unit.maxRange > 1 ? -Math.abs(d - unit.maxRange) * 10 : -d * 10;
    const score = want + t.def * 6 + t.avoid * 0.2 - stop.cost * 0.5;
    if (score > bestScore) { bestScore = score; bestStop = stop; }
  }
  return { moveTo: bestStop, target: null };
}

export { key };
