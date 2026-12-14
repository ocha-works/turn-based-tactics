// main.js — Emberfall Tactics: game state, turn flow, panels and sound.
// Five guards hold the west bank of the river; Brakk's raiders hold the fort.
// Units act in speed order each round. Defeat every raider to win.
import { COLS, ROWS, key, manhattan, terrainAt, reachableTiles, pathTo, attackTilesFrom } from './board.js';
import { CLASSES, buildArmies, initiativeOrder } from './units.js';
import { forecastStrike, forecastHeal, resolveStrike, resolveHeal, canCounter, inRange } from './combat.js';
import { planEnemyTurn } from './enemy-ai.js';
import { drawBoard } from './render.js';
import { attachInput } from './input.js';

const $ = id => document.getElementById(id);
const canvas = $('board');
const ctx = canvas.getContext('2d');

const state = {
  units: [], order: [], turnIndex: 0, round: 1, active: null,
  phase: 'move',            // move -> act -> (enemy animates) -> next unit
  reach: null, moveTiles: null, rangeTiles: null, targets: new Set(),
  pathPreview: null, cursor: null, floaters: [], log: [],
  busy: false, over: false, hoverTarget: null,
};

// ---- tiny WebAudio synth: no audio files needed ----
let audio = null;
function beep(freq, dur = .12, type = 'triangle', gain = .12) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch { /* sound is optional */ }
}
const sfx = { move: () => beep(320, .08), hit: () => beep(140, .18, 'sawtooth', .16),
              miss: () => beep(520, .14, 'sine', .08), heal: () => { beep(660, .15); setTimeout(() => beep(880, .2), 90); },
              turn: () => beep(440, .1), win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, .3), i * 140)) };

function logLine(text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 7);
  $('log').innerHTML = state.log.map(l => `<div>${l}</div>`).join('');
}
function addFloaters(events) {
  for (const e of events) state.floaters.push({ x: e.unit.x, y: e.unit.y, text: e.text, color: e.color, age: 0 });
}
const unitAt = (x, y) => state.units.find(u => u.hp > 0 && u.x === x && u.y === y);

// ---- panels ----
function renderPanels() {
  $('banner').innerHTML = state.over
    ? (state.won ? '🏆 VICTORY!' : '☠ DEFEAT') + `<small>Round ${state.round} — press Restart to play again</small>`
    : `Round ${state.round} — ${state.active ? state.active.name + ' to act' : ''}` +
      `<small>${state.active && state.active.side === 'player'
        ? 'Blue tiles: move · red rings: strike · hover a foe for the forecast'
        : 'The raiders are moving…'}</small>`;
  $('turn-order').innerHTML = state.order.map((u, i) =>
    `<span class="chip ${u.side} ${i === state.turnIndex && !state.over ? 'now' : ''} ` +
    `${i < state.turnIndex ? 'done' : ''} ${u.hp <= 0 ? 'dead' : ''}">` +
    `${CLASSES[u.cls].icon} ${u.name} ${Math.max(0, u.hp)}♥</span>`).join('');
  const u = state.hoverUnit || state.active;
  if (u) {
    const c = CLASSES[u.cls], ground = terrainAt(u.x, u.y);
    $('unit-card').innerHTML =
      `<div class="name">${c.icon} ${u.name} <span class="cls">${c.label} · ${u.side === 'player' ? 'your guard' : 'raider'} · on ${ground.name}${ground.def ? ` (+${ground.def} def)` : ''}</span></div>` +
      `<div class="hpbar"><i style="width:${Math.max(0, u.hp / u.maxHp * 100)}%"></i></div>` +
      `<div class="stats">
         <div><b>${Math.max(0, u.hp)}/${u.maxHp}</b><span>HP</span></div>
         <div><b>${u.atk}</b><span>ATTACK</span></div>
         <div><b>${u.def}</b><span>ARMOR</span></div>
         <div><b>${u.mov}</b><span>MOVE</span></div>
         <div><b>${u.minRange}–${u.maxRange}</b><span>RANGE</span></div>
         <div><b>${u.spd}</b><span>SPEED</span></div>
         <div><b>${u.skill}</b><span>SKILL</span></div>
         <div><b>${u.avoid}</b><span>DODGE</span></div>
       </div><div style="margin-top:6px;font-size:13.5px;color:#c9b18c">${c.blurb}</div>`;
  }
  $('btn-wait').disabled = state.busy || state.over || !state.active || state.active.side !== 'player';
}

function showForecast(attacker, defender) {
  const el = $('forecast');
  if (!attacker || !defender) { el.className = 'card'; el.innerHTML = ''; return; }
  const healing = attacker.healPower && defender.side === attacker.side;
  const f = healing ? forecastHeal(attacker, defender) : forecastStrike(attacker, defender);
  const counter = !healing && canCounter(defender, attacker) ? forecastStrike(defender, attacker) : null;
  el.className = 'card show';
  el.innerHTML =
    `<h2>⚖ DAMAGE FORECAST</h2>
     <div class="vs">${attacker.name} ${healing ? '✚ mends' : '⚔ strikes'} ${defender.name}</div>
     <div class="big">
       <div><b>${healing ? '+' + f.heal : f.dmg}</b><span>${healing ? 'HP RESTORED' : 'DAMAGE'}${f.kills ? ' ☠ KILLS!' : ''}</span></div>
       <div><b>${f.hit}%</b><span>HIT CHANCE</span></div>
       <div><b>${f.crit}%</b><span>CRITICAL ×1.5</span></div>
     </div>
     <ul>${f.reasons.map(r => `<li>• ${r}</li>`).join('')}</ul>
     ${counter ? `<div style="margin-top:5px;color:#ffc9bd">↩ Counterattack: ${counter.dmg} dmg at ${counter.hit}% if ${defender.name} survives</div>`
               : healing ? '' : `<div style="margin-top:5px;color:#b9f2ec">↩ No counterattack — out of ${defender.name}'s range</div>`}
     <div class="hint">Click ${defender.name} to ${healing ? 'heal' : 'strike'}!</div>`;
}

// ---- turn flow ----
function refreshOverlays() {
  const u = state.active;
  state.moveTiles = null; state.rangeTiles = null; state.targets = new Set(); state.pathPreview = null;
  if (!u || state.over || u.side !== 'player' || state.busy) { renderPanels(); return; }
  if (state.phase === 'move') {
    state.reach = reachableTiles(u, state.units);
    state.moveTiles = state.reach.stops;
  }
  state.rangeTiles = attackTilesFrom(u);
  for (const other of state.units) {
    if (other.hp <= 0 || other === u || !inRange(u, other)) continue;
    if (other.side !== u.side || (u.healPower && other.hp < other.maxHp)) state.targets.add(other.id);
  }
  renderPanels();
}

function checkEnd() {
  const players = state.units.some(u => u.side === 'player' && u.hp > 0);
  const enemies = state.units.some(u => u.side === 'enemy' && u.hp > 0);
  if (players && enemies) return false;
  state.over = true; state.won = players;
  $('overlay-title').textContent = players ? '🏆 VICTORY!' : '☠ DEFEAT';
  $('overlay-text').textContent = players
    ? `Brakk's raid is broken in ${state.round} rounds. The valley of Emberfall is safe!`
    : 'The guard has fallen and the raiders take the valley…';
  $('overlay').className = 'show';
  if (players) sfx.win();
  renderPanels();
  return true;
}

function startTurn() {
  while (state.turnIndex < state.order.length && state.order[state.turnIndex].hp <= 0) state.turnIndex++;
  if (state.turnIndex >= state.order.length) {          // new round
    state.round++;
    for (const u of state.units) {
      const ground = terrainAt(u.x, u.y);
      if (u.hp > 0 && ground.heal && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + ground.heal);
        addFloaters([{ unit: u, text: '+' + ground.heal + ' 🏰', color: '#7ee787' }]);
      }
    }
    state.order = initiativeOrder(state.units);
    state.turnIndex = 0;
    logLine(`— Round ${state.round} —`);
    if (checkEnd()) return;
    return startTurn();
  }
  state.active = state.order[state.turnIndex];
  state.active.movedTiles = 0;
  state.phase = 'move';
  state.hoverTarget = null;
  showForecast(null);
  if (state.active.side === 'player') { sfx.turn(); refreshOverlays(); }
  else { renderPanels(); setTimeout(enemyAct, 650); }
}

function endTurn() {
  state.turnIndex++;
  state.active = null;
  showForecast(null);
  if (!checkEnd()) startTurn(); else refreshOverlays();
}

// Animate a unit along a path, then run `done`.
function walkPath(unit, path, done) {
  if (!path.length) { done(); return; }
  state.busy = true; renderPanels();
  let i = 0;
  const step = () => {
    const from = { x: unit.px, y: unit.py }, to = path[i];
    const t0 = performance.now();
    const tick = now => {
      const k = Math.min(1, (now - t0) / 130);
      unit.px = from.x + (to.x - from.x) * k;
      unit.py = from.y + (to.y - from.y) * k;
      if (k < 1) requestAnimationFrame(tick);
      else {
        unit.x = to.x; unit.y = to.y; unit.px = to.x; unit.py = to.y;
        if (++i < path.length) step();
        else { state.busy = false; done(); }
      }
    };
    requestAnimationFrame(tick);
  };
  sfx.move(); step();
}

function strike(attacker, defender, done) {
  state.busy = true; renderPanels();
  const healing = attacker.healPower && defender.side === attacker.side;
  setTimeout(() => {
    const result = healing ? resolveHeal(attacker, defender) : resolveStrike(attacker, defender, state.units);
    result.lines.forEach(logLine);
    addFloaters(result.events);
    if (healing) sfx.heal();
    else if (result.events.some(e => e.text === 'MISS')) sfx.miss(); else sfx.hit();
    renderPanels();
    setTimeout(() => {
      if (!healing && canCounter(defender, attacker) && !checkEnd()) {
        const back = resolveStrike(defender, attacker, state.units);
        back.lines.forEach(l => logLine('↩ ' + l));
        addFloaters(back.events);
        if (back.events.some(e => e.text === 'MISS')) sfx.miss(); else sfx.hit();
        renderPanels();
      }
      state.busy = false;
      done();
    }, 620);
  }, 260);
}

function enemyAct() {
  if (state.over) return;
  const unit = state.active;
  const plan = planEnemyTurn(unit, state.units, state.round);
  const reach = reachableTiles(unit, state.units);
  const path = pathTo(reach, unit, plan.moveTo.x, plan.moveTo.y);
  unit.movedTiles = plan.moveTo.cost;
  walkPath(unit, path, () => {
    if (plan.target && plan.target.hp > 0 && inRange(unit, plan.target)) {
      logLine(`${unit.name} ${unit.maxRange > 1 ? 'shoots at' : 'charges'} ${plan.target.name}!`);
      showForecast(unit, plan.target);
      strike(unit, plan.target, endTurn);
    } else {
      logLine(`${unit.name} advances${terrainAt(unit.x, unit.y).def ? ' into cover' : ''}.`);
      endTurn();
    }
  });
}

// ---- player input ----
function onHover(tile) {
  state.hoverUnit = unitAt(tile.x, tile.y) || null;
  const u = state.active;
  state.pathPreview = null;
  if (u && u.side === 'player' && !state.busy && !state.over) {
    if (state.phase === 'move' && state.moveTiles && state.moveTiles.has(key(tile.x, tile.y)))
      state.pathPreview = pathTo(state.reach, u, tile.x, tile.y);
    const target = unitAt(tile.x, tile.y);
    if (target && state.targets.has(target.id)) { state.hoverTarget = target; showForecast(u, target); }
    else if (state.hoverTarget) { state.hoverTarget = null; showForecast(null); }
  }
  renderPanels();
}

function onClick(tile) {
  const u = state.active;
  if (!u || u.side !== 'player' || state.busy || state.over || !tile) return;
  const target = unitAt(tile.x, tile.y);
  if (target && state.targets.has(target.id)) {           // strike / heal
    showForecast(u, target);
    strike(u, target, endTurn);
    return;
  }
  if (state.phase === 'move' && state.moveTiles && state.moveTiles.has(key(tile.x, tile.y))) {
    const path = pathTo(state.reach, u, tile.x, tile.y);
    u.movedTiles = state.moveTiles.get(key(tile.x, tile.y)).cost;
    state.phase = 'act';
    state.moveTiles = null; state.pathPreview = null;
    walkPath(u, path, () => { refreshOverlays(); onHover(tile); });
  }
}

function onWait() {
  const u = state.active;
  if (!u || u.side !== 'player' || state.busy || state.over) return;
  logLine(`${u.name} waits${terrainAt(u.x, u.y).def ? ' in cover' : ''}.`);
  endTurn();
}

function newGame() {
  state.units = buildArmies();
  state.round = 1; state.turnIndex = 0; state.over = false; state.won = false;
  state.busy = false; state.floaters = []; state.log = [];
  state.order = initiativeOrder(state.units);
  $('overlay').className = '';
  logLine('Brakk’s raiders hold the fort across the river. Drive them out!');
  logLine('Fastest acts first — watch the turn order above.');
  startTurn();
}

$('btn-wait').addEventListener('click', onWait);
$('btn-restart').addEventListener('click', newGame);
$('btn-again').addEventListener('click', newGame);
attachInput(canvas, { get cursor() { return state.cursor; }, set cursor(v) { state.cursor = v; },
                      onHover, onClick, onWait, onRestart: newGame });

// ---- render loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  for (const u of state.units) u.flash = Math.max(0, u.flash - dt * 2.2);
  for (const f of state.floaters) f.age += dt;
  state.floaters = state.floaters.filter(f => f.age < 1.15);
  drawBoard(ctx, state, now);
  requestAnimationFrame(frame);
}

// Staged opening states for screenshots (?shot=cover|forecast|battle|victory):
// each is a real position reached by ordinary play, arranged for the camera.
function stageShot(name) {
  const byName = n => state.units.find(u => u.name === n);
  if (name === 'cover' || name === 'forecast' || name === 'battle') {
    // Mid-battle: the guard has crossed to the bridge and the fight is joined.
    const place = (n, x, y, hp) => { const u = byName(n); u.x = u.px = x; u.y = u.py = y; if (hp) u.hp = hp; };
    place('Serra', 6, 3, 24); place('Wren', 5, 2, 20); place('Ivo', 5, 5, 15);
    place('Mira', 4, 4, 20); place('Tomas', 6, 5, 19);
    place('Ghor', 8, 2, 21); place('Slink', 8, 1, 14); place('Vex', 6, 6, 20);
    place('Morra', 6, 7, 17); place('Pell', 9, 1, 18); place('Ugg', 10, 7, 28);
    place('Brakk', 11, 3, 40);
    state.round = 3;
    state.order = initiativeOrder(state.units);
    state.turnIndex = state.order.findIndex(u => u.name === 'Wren');
    state.active = byName('Wren'); state.phase = 'move'; state.busy = false;
    logLine('Round 3 — Tomas charged across the bridge!');
    logLine('Serra hits Ghor for 5. Ghor counters for 3.');
    refreshOverlays();
    if (name === 'forecast') onHover({ x: 8, y: 2 });        // Wren aims at Ghor
    if (name === 'battle') {
      state.turnIndex = state.order.findIndex(u => u.name === 'Ivo');
      state.active = byName('Ivo'); refreshOverlays();
      onHover({ x: 6, y: 6 });                                // Ivo's ember blast vs Vex
      addFloaters([{ unit: byName('Ghor'), text: '−7', color: '#ff8a75' },
                   { unit: byName('Slink'), text: 'MISS', color: '#cfd8dc' }]);
    }
    if (name === 'cover') onHover({ x: 5, y: 2 });
  } else if (name === 'victory') {
    for (const u of state.units) if (u.side === 'enemy') { u.hp = 0; u.announcedDead = true; }
    byName('Serra').hp = 17; byName('Tomas').hp = 9;
    state.round = 6;
    state.order = initiativeOrder(state.units);
    logLine('☠ Brakk falls! The raid breaks and runs.');
    checkEnd(); refreshOverlays();
  }
}

newGame();
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);
requestAnimationFrame(frame);
void COLS; void ROWS; void manhattan;
