// render.js — everything the player sees: the ASCII map, the side panel,
// the message log and the overlays. One job: turn a game state into HTML.
// It never changes the state and never reads input.
import { regionOf, MAP_W, MAP_H } from './world.js';

const TILE_CLASS = {
  '#': 't-wall',
  '.': 't-trail',
  ',': 't-meadow',
  '*': 't-pine',
  '~': 't-river',
  '█': 't-rock',
  '❄': 't-snow',
  '▲': 't-camp',
};

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function renderMap(state) {
  const { world } = state;
  let html = '';
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      let ch = world.terrain[y][x];
      let cls = TILE_CLASS[ch] || 't-trail';
      // Entities draw over the terrain.
      const item = world.items.find((i) => i.x === x && i.y === y);
      const enemy = world.enemies.find((e) => e.x === x && e.y === y);
      if (world.camp.x === x && world.camp.y === y) {
        ch = '▲';
        cls = 't-camp';
      } else if (world.stone.x === x && world.stone.y === y) {
        ch = '?';
        cls = 't-stone';
      } else if (!state.questDone && world.target.x === x && world.target.y === y) {
        ch = world.target.glyph;
        cls = 't-target';
      } else if (item) {
        ch = item.glyph;
        cls = 't-item';
      } else if (enemy) {
        ch = enemy.glyph;
        cls = 't-enemy';
      }
      if (state.player.x === x && state.player.y === y) {
        ch = '@';
        cls = 't-player';
      }
      html += `<span class="${cls}">${escapeHtml(ch)}</span>`;
    }
    html += '\n';
  }
  return html;
}

export function renderPanel(state) {
  const { world } = state;
  const region = regionOf(state.player.x, state.player.y);
  const gear = state.gear.length
    ? state.gear.map((g) => state.gearNames[g]).join(', ')
    : 'empty pack';
  const questLine = state.questDone
    ? `${world.quest.name} — DONE, return to camp (Region 1)`
    : `${world.quest.name} — ${world.target.name} in Region ${world.targetRegion}`;
  const hearts = '♥'.repeat(Math.max(0, state.hp)) + '·'.repeat(Math.max(0, state.maxHp - state.hp));
  const rows = [
    ['SEED', String(world.seed)],
    ['REGION', `${region} / 9`],
    ['QUEST', questLine],
    ['CLUE', world.clue],
    ['GEAR', gear],
    ['HEALTH', `${hearts} ${state.hp}/${state.maxHp}`],
    ['TURNS', String(state.turns)],
    ['FOES MET', String(state.foesMet)],
    ['REGIONS SEEN', [...state.regionsSeen].sort((a, b) => a - b).join(', ') || '—'],
  ];
  let html = '';
  for (const [k, v] of rows) html += `<div class="prow"><span class="pkey">${k}</span><span class="pval">${escapeHtml(v)}</span></div>`;
  if (state.passChanged) {
    html += '<div class="banner">THE PASS HAS CHANGED — rockfall blocks the old trail, a storm rolls in, a new track opens.</div>';
  }
  return html;
}

export function renderLog(state) {
  return state.log.slice(-5).map((m) => `<div>${escapeHtml(m)}</div>`).join('');
}

export function renderEncounter(state) {
  const enc = state.encounter;
  if (!enc) return '';
  let html = `<div class="enc-title">A ${escapeHtml(enc.enemy.name)} blocks the trail!</div>`;
  html += '<div class="enc-sub">Choose — your gear and your health decide what each choice costs.</div>';
  for (const c of enc.choices) {
    html += `<div class="enc-choice"><b>[${c.key}] ${escapeHtml(c.label)}</b> — ${escapeHtml(c.detail)}</div>`;
  }
  return html;
}

export function renderEnding(state) {
  if (!state.over) return '';
  const w = state.won;
  const lines = [
    w ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU',
    w ? 'You return to camp with the quest done. The pass remembers your name.' : 'Your run ends here, high on the cold stone.',
    `Quest: ${state.world.quest.name} — ${state.questDone ? 'completed' : 'unfinished'}`,
    `Turns: ${state.turns} · Regions seen: ${state.regionsSeen.size} of 9 · Foes met: ${state.foesMet}`,
    `Gear carried home: ${state.gear.length ? state.gear.map((g) => state.gearNames[g]).join(', ') : 'none'}`,
    `Seed ${state.world.seed} · press R to try another mountain`,
  ];
  return `<div class="end-box ${w ? 'end-win' : 'end-lose'}">` +
    lines.map((l, i) => `<div class="${i === 0 ? 'end-title' : ''}">${escapeHtml(l)}</div>`).join('') +
    '</div>';
}
