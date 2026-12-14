// units.js — unit classes (silhouette, weapon, stats) and the two armies.
// Each class fights differently: knights hold ground, archers shoot over the
// river, the mage splashes clustered foes, the cleric keeps everyone alive,
// and the lancer charges farther than anyone.

export const CLASSES = {
  knight: { label: 'Knight', icon: '⚔', shape: 'shield', hp: 30, atk: 11, def: 6, spd: 5,
            mov: 4, minRange: 1, maxRange: 1, skill: 8, avoid: 4,
            blurb: 'Armored wall. Shrugs off blows and counterattacks hard.' },
  archer: { label: 'Archer', icon: '🏹', shape: 'hood', hp: 20, atk: 10, def: 3, spd: 8,
            mov: 5, minRange: 2, maxRange: 3, skill: 12, avoid: 9,
            blurb: 'Shoots 2–3 tiles. Deadly from a hill, helpless up close.' },
  mage:   { label: 'Mage', icon: '🔮', shape: 'hat', hp: 18, atk: 13, def: 2, spd: 6,
            mov: 4, minRange: 1, maxRange: 2, skill: 10, avoid: 6, splash: 4,
            blurb: 'Ember blast splashes 4 damage onto foes beside the target.' },
  cleric: { label: 'Cleric', icon: '✚', shape: 'robe', hp: 20, atk: 6, def: 3, spd: 7,
            mov: 5, minRange: 1, maxRange: 2, skill: 8, avoid: 7, heal: 12,
            blurb: 'Mends an ally for 12 HP instead of attacking.' },
  lancer: { label: 'Lancer', icon: '🔱', shape: 'helm', hp: 24, atk: 10, def: 4, spd: 9,
            mov: 7, minRange: 1, maxRange: 1, skill: 9, avoid: 8, charge: 3,
            blurb: 'Rides 7 tiles. +3 damage after moving 4 or more.' },
  brute:  { label: 'Brute', icon: '🪓', shape: 'horns', hp: 28, atk: 11, def: 4, spd: 4,
            mov: 4, minRange: 1, maxRange: 1, skill: 6, avoid: 2,
            blurb: 'Slow, huge, and hits like a falling tree.' },
  raider: { label: 'Raider', icon: '🗡', shape: 'hood', hp: 20, atk: 9, def: 3, spd: 8,
            mov: 6, minRange: 1, maxRange: 1, skill: 9, avoid: 9,
            blurb: 'Fast knife-work; hunts your back line.' },
  hexer:  { label: 'Hexer', icon: '☠', shape: 'hat', hp: 17, atk: 11, def: 2, spd: 6,
            mov: 4, minRange: 1, maxRange: 2, skill: 10, avoid: 5,
            blurb: 'Curses from two tiles away.' },
  slinger:{ label: 'Slinger', icon: '🎯', shape: 'hood', hp: 18, atk: 8, def: 2, spd: 7,
            mov: 5, minRange: 2, maxRange: 3, skill: 10, avoid: 8,
            blurb: 'Stones from across the river.' },
  warlord:{ label: 'Warlord', icon: '👑', shape: 'crown', hp: 40, atk: 14, def: 7, spd: 6,
            mov: 5, minRange: 1, maxRange: 1, skill: 10, avoid: 5,
            blurb: 'Brakk himself. Bring him down and the raid breaks.' },
};

let nextId = 1;
export function makeUnit(cls, name, side, x, y) {
  const c = CLASSES[cls];
  return { id: nextId++, cls, name, side, x, y, px: x, py: y,
           hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, spd: c.spd, mov: c.mov,
           minRange: c.minRange, maxRange: c.maxRange, skill: c.skill, avoid: c.avoid,
           splash: c.splash || 0, healPower: c.heal || 0, charge: c.charge || 0,
           movedTiles: 0, flash: 0 };
}

export function buildArmies() {
  nextId = 1;
  return [
    // The Emberfall guard (you) — west bank.
    makeUnit('knight', 'Serra', 'player', 2, 4),
    makeUnit('archer', 'Wren', 'player', 1, 2),
    makeUnit('mage', 'Ivo', 'player', 1, 6),
    makeUnit('cleric', 'Mira', 'player', 0, 4),
    makeUnit('lancer', 'Tomas', 'player', 2, 7),
    // Brakk's raiders — east bank, holding the fort.
    makeUnit('warlord', 'Brakk', 'enemy', 11, 3),
    makeUnit('brute', 'Ghor', 'enemy', 9, 4),
    makeUnit('raider', 'Slink', 'enemy', 8, 1),
    makeUnit('raider', 'Vex', 'enemy', 8, 7),
    makeUnit('hexer', 'Morra', 'enemy', 10, 5),
    makeUnit('slinger', 'Pell', 'enemy', 9, 2),
    makeUnit('brute', 'Ugg', 'enemy', 10, 7),
  ];
}

// Turn order: fastest first; ties go to your side, then by name.
export function initiativeOrder(units) {
  return units.filter(u => u.hp > 0).sort((a, b) =>
    b.spd - a.spd || (a.side === b.side ? a.name.localeCompare(b.name) : a.side === 'player' ? -1 : 1));
}
