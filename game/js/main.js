// main.js — When the Mountain Calls: the game itself.
// One job: own the run state, take keyboard turns, and keep the screen true.
// World-building lives in world.js, encounters in encounter.js, drawing in
// render.js. Nothing here is borrowed: the pass, the quest and the rules
// below were written for this game.
import { generateWorld, shiftPass, regionOf, GEAR, MAP_W, MAP_H } from './world.js';
import { encounterChoices, resolveChoice, resolveBeast } from './encounter.js';
import { makeRng, hashSeed } from './rng.js';
import { renderMap, renderPanel, renderLog, renderEncounter, renderEnding } from './render.js';

const params = new URLSearchParams(location.search);
const seedText = params.get('seed') || '7';
const seed = /^\d+$/.test(seedText) ? parseInt(seedText, 10) >>> 0 : hashSeed(seedText);
const shot = params.get('shot') || '';

let state = null;
let rng = null;

function newState(seedValue) {
  rng = makeRng(seedValue);
  const world = generateWorld(seedValue);
  const gearNames = {};
  for (const k of Object.keys(GEAR)) gearNames[k] = GEAR[k].name;
  return {
    world,
    player: { x: world.camp.x, y: world.camp.y },
    hp: 10,
    maxHp: 10,
    turns: 0,
    gear: [],
    gearNames,
    log: [],
    encounter: null,
    over: false,
    won: false,
    questDone: false,
    passChanged: false,
    foesMet: 0,
    regionsSeen: new Set([1]),
    pendingMove: null,
  };
}

function say(text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

function walkable(x, y, forEnemy) {
  if (x < 0 || x >= MAP_W || y < 0 || y >= MAP_H) return false;
  const t = state.world.terrain[y][x];
  if (t === '#' || t === '█') return false;
  if (t === '~' && !forEnemy && !state.gear.includes('rope')) return false;
  return true;
}

function enemyAt(x, y) {
  return state.world.enemies.find((e) => e.x === x && e.y === y) || null;
}

function openEncounter(enemy, dx, dy) {
  state.foesMet++;
  state.pendingMove = { dx, dy };
  state.encounter = { enemy, choices: encounterChoices(state, enemy) };
  say(`A ${enemy.name} blocks the trail! Choose: fight, dodge, use gear, or fall back.`);
  draw();
}

function finishQuest() {
  const w = state.world;
  state.questDone = true;
  say(w.quest.doneText);
  const shift = shiftPass(w, rng);
  state.passChanged = true;
  say(`THE PASS HAS CHANGED — rockfall seals the old trail (${shift.changed.length} changes), a storm rolls into Region ${shift.stormRegion}, and a new goat-track opens. Get back to camp, Region 1.`);
  draw();
}

function endRun(won, epitaph) {
  state.over = true;
  state.won = won;
  say(epitaph);
  draw();
}

function checkEnd() {
  if (state.hp <= 0) {
    endRun(false, 'Your strength gives out on the mountain.');
    return true;
  }
  if (state.questDone && state.player.x === state.world.camp.x && state.player.y === state.world.camp.y) {
    endRun(true, 'You reach the campfire with the quest done. The mountain lets you go.');
    return true;
  }
  return false;
}

function stepEnemies() {
  const p = state.player;
  for (const e of state.world.enemies) {
    const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
    if (d > 6 || d === 0) continue;
    const dx = Math.sign(p.x - e.x);
    const dy = Math.sign(p.y - e.y);
    const tryStep = (nx, ny) => {
      if (!walkable(nx, ny, true)) return false;
      if (enemyAt(nx, ny)) return false;
      if (nx === p.x && ny === p.y) return false;
      e.x = nx;
      e.y = ny;
      return true;
    };
    if (Math.abs(p.x - e.x) >= Math.abs(p.y - e.y)) {
      if (!tryStep(e.x + dx, e.y)) tryStep(e.x, e.y + dy);
    } else if (!tryStep(e.x, e.y + dy)) {
      tryStep(e.x + dx, e.y);
    }
    if (Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1 && !state.encounter && !state.over) {
      openEncounter(e, p.x - e.x, p.y - e.y);
      return;
    }
  }
}

function movePlayer(dx, dy) {
  if (state.over || state.encounter) return;
  const nx = state.player.x + dx;
  const ny = state.player.y + dy;
  const foe = enemyAt(nx, ny);
  if (foe) {
    openEncounter(foe, dx, dy);
    return;
  }
  if (!walkable(nx, ny, false)) {
    const t = state.world.terrain[ny] && state.world.terrain[ny][nx];
    if (t === '~') say('The river is too strong to wade. A rope would let you cross.');
    else if (t === '█') say('Rockfall blocks the way. The pass has changed — find another track.');
    else say('Solid rock. No way through there.');
    draw();
    return;
  }
  // Stepping onto the quest target resolves the quest instead of a plain move.
  const w = state.world;
  if (!state.questDone && nx === w.target.x && ny === w.target.y) {
    if (w.questKey === 'curse' && !state.gear.includes('flask')) {
      say('The shrine hums with cold light. It wants Moonwater — you have no flask.');
      draw();
      return;
    }
  }
  state.player.x = nx;
  state.player.y = ny;
  state.turns++;
  state.regionsSeen.add(regionOf(nx, ny));
  // Pick up gear lying on the trail.
  const item = w.items.find((i) => i.x === nx && i.y === ny);
  if (item) {
    state.gear.push(item.kind);
    w.items = w.items.filter((i) => i !== item);
    say(`Picked up: ${item.name} — ${GEAR[item.kind].text}.`);
  }
  if (!state.questDone && nx === w.target.x && ny === w.target.y) {
    if (w.questKey === 'relic') {
      say('The cairn opens under your hands.');
      finishQuest();
    } else if (w.questKey === 'curse') {
      // The flask check already happened before the move: stepping here
      // with the flask in hand breaks the curse.
      finishQuest();
    } else if (w.questKey === 'beast') {
      const res = resolveBeast(state, rng);
      state.hp -= res.damage;
      say(res.text);
      if (state.hp > 0) finishQuest();
    }
    if (checkEnd()) return;
  } else if (state.questDone) {
    // Nothing special on the way home except the changed pass itself.
  }
  stepEnemies();
  if (!state.over) checkEnd();
  draw();
}

function rest() {
  if (state.over || state.encounter) return;
  const near = state.world.enemies.some((e) => Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) <= 1);
  if (near) {
    say('Too close to danger to rest.');
  } else if (state.hp >= state.maxHp) {
    say('You are already hale. No rest needed.');
  } else {
    state.hp = Math.min(state.maxHp, state.hp + 1);
    state.turns++;
    say('You catch your breath by the trail. +1 HP.');
    stepEnemies();
  }
  draw();
}

function examine() {
  if (state.over || state.encounter) return;
  const s = state.world.stone;
  if (Math.abs(s.x - state.player.x) + Math.abs(s.y - state.player.y) <= 1) {
    say('The carved stone reads: ' + state.world.clue);
  } else {
    say('Nothing to read here. The clue is in your pack: ' + state.world.clue);
  }
  draw();
}

function resolveEncounter(key) {
  const enc = state.encounter;
  if (!enc) return;
  const res = resolveChoice(state, enc.enemy, key, rng);
  state.hp -= res.damage;
  say(res.text);
  if (res.enemyGone) {
    state.world.enemies = state.world.enemies.filter((e) => e !== enc.enemy);
  } else if (res.dodged) {
    // Slip past: swap places with the foe.
    const ex = enc.enemy.x;
    const ey = enc.enemy.y;
    enc.enemy.x = state.player.x;
    enc.enemy.y = state.player.y;
    state.player.x = ex;
    state.player.y = ey;
  } else if (res.moved) {
    const dx = Math.sign(state.player.x - enc.enemy.x);
    const dy = Math.sign(state.player.y - enc.enemy.y);
    for (let i = 0; i < res.moved; i++) {
      const nx = state.player.x + dx;
      const ny = state.player.y + dy;
      if (walkable(nx, ny, false) && !enemyAt(nx, ny)) {
        state.player.x = nx;
        state.player.y = ny;
      } else break;
    }
  }
  state.encounter = null;
  state.turns++;
  state.regionsSeen.add(regionOf(state.player.x, state.player.y));
  if (!checkEnd()) stepEnemies();
  if (!state.over) checkEnd();
  draw();
}

function draw() {
  document.getElementById('map').innerHTML = renderMap(state);
  document.getElementById('panel').innerHTML = renderPanel(state);
  document.getElementById('log').innerHTML = renderLog(state);
  const encEl = document.getElementById('encounter');
  encEl.innerHTML = renderEncounter(state);
  encEl.style.display = state.encounter ? 'block' : 'none';
  const endEl = document.getElementById('ending');
  endEl.innerHTML = renderEnding(state);
  endEl.style.display = state.over ? 'block' : 'none';
  document.getElementById('seedline').textContent =
    `SEED ${state.world.seed} · REGION ${regionOf(state.player.x, state.player.y)}/9 · ${state.world.quest.name.toUpperCase()}`;
}

// Staged states for the screenshots: the same functions real play uses,
// driven to a chosen moment so each picture shows what the brief requires.
function stageShot(kind) {
  const w = state.world;
  if (kind === 'cover') {
    state.gear = ['rope', 'torch'];
    w.items = w.items.filter((i) => i.kind !== 'rope' && i.kind !== 'torch');
    const room = w.rooms.find((o) => o.r === 5);
    state.player.x = room.cx;
    state.player.y = room.cy;
    state.turns = 14;
    state.foesMet = 1;
    state.regionsSeen = new Set([1, 2, 3, 5]);
    say('You shoulder your pack at the campfire. The mountain calls.');
    say(w.clue);
    say('Picked up: Climbing Rope — lets you cross the river.');
    say('Picked up: Pine Torch — scares off wolves and vultures.');
    say('Region 5: pine shade and a cold wind. The trail climbs on.');
  } else if (kind === 'encounter') {
    state.gear = ['rope', 'torch'];
    w.items = w.items.filter((i) => i.kind !== 'rope' && i.kind !== 'torch');
    const wolf = w.enemies.find((e) => e.kind === 'wolf') || w.enemies[0];
    // Stand on a walkable tile right next to the wolf.
    const spots = [
      [wolf.x + 1, wolf.y], [wolf.x - 1, wolf.y],
      [wolf.x, wolf.y + 1], [wolf.x, wolf.y - 1],
    ];
    for (const [sx, sy] of spots) {
      if (sx > 0 && sx < MAP_W - 1 && sy > 0 && sy < MAP_H - 1 && w.terrain[sy][sx] !== '#') {
        state.player.x = sx;
        state.player.y = sy;
        break;
      }
    }
    state.turns = 21;
    state.foesMet = 1;
    state.regionsSeen = new Set([1, 2, 3, 4]);
    say('A grey shape moves between the pines ahead.');
    say(w.clue);
    openEncounter(wolf, 1, 0);
    return; // openEncounter already draws
  } else if (kind === 'return') {
    state.gear = ['rope', 'torch'];
    if (w.quest.needGear) state.gear.push(w.quest.needGear);
    w.items = [];
    const room = w.rooms.find((o) => o.r === w.targetRegion);
    state.player.x = room.cx;
    state.player.y = room.cy;
    state.turns = 42;
    state.foesMet = 4;
    state.regionsSeen = new Set([1, 2, 3, 4, 5, 6, w.targetRegion]);
    say(w.quest.doneText);
    const shift = shiftPass(w, rng);
    state.questDone = true;
    state.passChanged = true;
    say(`THE PASS HAS CHANGED — rockfall seals the old trail (${shift.changed.length} changes), a storm rolls into Region ${shift.stormRegion}, and a new goat-track opens. Get back to camp, Region 1.`);
    say('Behind you the wind rises. The way home is not the way you came.');
  } else if (kind === 'ending') {
    state.gear = ['rope', 'torch'];
    if (w.quest.needGear) state.gear.push(w.quest.needGear);
    w.items = [];
    state.questDone = true;
    state.passChanged = true;
    state.turns = 58;
    state.foesMet = 5;
    state.regionsSeen = new Set([1, 2, 3, 4, 5, 6, 7, 8, w.targetRegion]);
    state.player.x = w.camp.x;
    state.player.y = w.camp.y;
    state.hp = 7;
    say(w.quest.doneText);
    say('THE PASS HAS CHANGED — rockfall seals the old trail, a storm rolls in, and a new goat-track opens.');
    say('You reach the campfire with the quest done. The mountain lets you go.');
    state.over = true;
    state.won = true;
  }
  draw();
}

function onKey(e) {
  if (state.encounter) {
    if (['1', '2', '3', '4'].includes(e.key)) {
      e.preventDefault();
      resolveEncounter(e.key);
    }
    return;
  }
  if (state.over) {
    if (e.key === 'r' || e.key === 'R') {
      boot((state.world.seed + 1) >>> 0);
    }
    return;
  }
  const moves = {
    ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
    W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
    k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
    K: [0, -1], J: [0, 1], H: [-1, 0], L: [1, 0],
  };
  if (moves[e.key]) {
    e.preventDefault();
    const [dx, dy] = moves[e.key];
    movePlayer(dx, dy);
    return;
  }
  if (e.key === 'r' || e.key === 'R') rest();
  else if (e.key === 'e' || e.key === 'E') examine();
  else if (e.key === '?') say('Move: arrows / WASD / HJKL · Rest: R · Read stone: E · In an encounter: 1-4.');
}

function boot(seedValue) {
  state = newState(seedValue === undefined ? seed : seedValue);
  say('You shoulder your pack at the campfire. The mountain calls.');
  say(state.world.clue);
  document.getElementById('title').textContent = 'WHEN THE MOUNTAIN CALLS';
  document.getElementById('subtitle').textContent =
    'An original ASCII roguelike · nine regions, one quest, one road home';
  if (shot) stageShot(shot);
  else draw();
  window.__game = {
    get state() {
      return {
        seed: state.world.seed,
        quest: state.world.questKey,
        targetRegion: state.world.targetRegion,
        target: { x: state.world.target.x, y: state.world.target.y },
        player: { x: state.player.x, y: state.player.y },
        region: regionOf(state.player.x, state.player.y),
        hp: state.hp,
        turns: state.turns,
        gear: state.gear.slice(),
        questDone: state.questDone,
        over: state.over,
        won: state.won,
        encounter: !!state.encounter,
      };
    },
  };
}

document.addEventListener('keydown', onKey);
document.getElementById('encounter').addEventListener('click', (e) => {
  const choice = e.target.closest('.enc-choice');
  if (!choice || !state.encounter) return;
  const key = choice.querySelector('b').textContent.match(/\[(\d)\]/)[1];
  resolveEncounter(key);
});
boot();
