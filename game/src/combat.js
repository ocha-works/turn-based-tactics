// combat.js — hit/damage maths with a readable reason for every modifier,
// so the forecast panel (and a miss) always explains itself.
import { terrainAt, terrainCodeAt, manhattan } from './board.js';

export function inRange(attacker, defender) {
  const d = manhattan(attacker, defender);
  return d >= attacker.minRange && d <= attacker.maxRange;
}

// Full forecast of one strike: damage, hit %, crit %, and why.
export function forecastStrike(attacker, defender) {
  const reasons = [];
  const ground = terrainAt(defender.x, defender.y);
  let hit = 82 + (attacker.skill - defender.avoid) * 2;
  reasons.push(`Base aim ${82 + (attacker.skill - defender.avoid) * 2}% (skill ${attacker.skill} vs dodge ${defender.avoid})`);
  if (ground.avoid) { hit -= ground.avoid; reasons.push(`${ground.name} cover −${ground.avoid}% to hit`); }
  if (terrainCodeAt(attacker.x, attacker.y) === 'H' && attacker.maxRange > 1) {
    hit += 10; reasons.push('Shooting downhill from the hill +10%');
  }
  if (terrainCodeAt(defender.x, defender.y) === 'H' && attacker.maxRange === 1) {
    hit -= 8; reasons.push('Striking uphill −8%');
  }
  let dmg = attacker.atk - defender.def;
  reasons.push(`Attack ${attacker.atk} − armor ${defender.def} = ${dmg}`);
  if (ground.def) { dmg -= ground.def; reasons.push(`${ground.name} soaks ${ground.def} more`); }
  if (attacker.charge && attacker.movedTiles >= 4) {
    dmg += attacker.charge;
    reasons.push(`Lance charge after ${attacker.movedTiles} tiles +${attacker.charge}`);
  }
  if (attacker.splash) reasons.push(`Ember splash: ${attacker.splash} to foes beside the target`);
  return { dmg: Math.max(1, dmg), hit: Math.max(5, Math.min(100, hit)),
           crit: 10, reasons, kills: Math.max(1, dmg) >= defender.hp };
}

export function forecastHeal(cleric, ally) {
  const amount = Math.min(cleric.healPower, ally.maxHp - ally.hp);
  return { dmg: -amount, hit: 100, crit: 0,
           reasons: [`Mira's mend restores ${cleric.healPower} HP`, 'Healing never misses'],
           kills: false, heal: amount };
}

// Resolve one strike. Returns log lines and floating-text events.
export function resolveStrike(attacker, defender, units, rng = Math.random) {
  const f = forecastStrike(attacker, defender);
  const events = [];
  if (rng() * 100 >= f.hit) {
    events.push({ unit: defender, text: 'MISS', color: '#cfd8dc' });
    return { lines: [`${attacker.name} strikes at ${defender.name} — miss! (${f.hit}% to hit; ${f.reasons[1] || 'the dodge won'})`], events };
  }
  const crit = rng() * 100 < f.crit;
  const dmg = crit ? Math.round(f.dmg * 1.5) : f.dmg;
  defender.hp -= dmg;
  defender.flash = 1;
  events.push({ unit: defender, text: (crit ? 'CRIT ' : '') + '−' + dmg, color: crit ? '#ffd76a' : '#ff8a75' });
  const lines = [`${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' (critical!)' : ''}.`];
  if (attacker.splash) {
    for (const other of units) {
      if (other.hp > 0 && other.side !== attacker.side && other !== defender &&
          manhattan(other, defender) === 1) {
        other.hp -= attacker.splash; other.flash = 1;
        events.push({ unit: other, text: '−' + attacker.splash, color: '#ffb454' });
        lines.push(`Embers splash ${other.name} for ${attacker.splash}.`);
      }
    }
  }
  for (const u of units) if (u.hp <= 0 && !u.announcedDead) {
    u.announcedDead = true;
    lines.push(`☠ ${u.name} falls!`);
    events.push({ unit: u, text: '☠', color: '#ffffff' });
  }
  return { lines, events };
}

export function resolveHeal(cleric, ally) {
  const f = forecastHeal(cleric, ally);
  ally.hp += f.heal;
  return { lines: [`${cleric.name} mends ${ally.name} for ${f.heal} HP.`],
           events: [{ unit: ally, text: '+' + f.heal, color: '#7ee787' }] };
}

// Can the defender strike back from where it stands?
export function canCounter(defender, attacker) {
  return defender.hp > 0 && !defender.healPower && inRange(defender, attacker);
}
