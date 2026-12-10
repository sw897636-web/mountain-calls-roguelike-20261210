// world.js — the seeded mountain: nine connected regions, one quest, its
// true clue, the gear that gates danger, and the pass that changes on return.
// One job: build the map and everything standing on it. It never draws and
// never reads input.
import { makeRng } from './rng.js';

export const MAP_W = 64;
export const MAP_H = 32;
export const REGION_COLS = 3;
export const REGION_ROWS = 3;

export const QUESTS = {
  relic: {
    name: 'Recover the Relic',
    short: 'relic',
    targetGlyph: '♦',
    targetName: 'the Sun Relic',
    needGear: null,
    needLabel: 'nothing but nerve',
    doneText: 'You lift the Sun Relic from its cairn. It is warm as a held coal.',
  },
  curse: {
    name: 'Break the Curse',
    short: 'curse',
    targetGlyph: '†',
    targetName: 'the Cursed Shrine',
    needGear: 'flask',
    needLabel: 'a Moonwater Flask',
    doneText: 'Moonwater hisses on the shrine. The curse lifts like morning fog.',
  },
  beast: {
    name: 'Drive Out the Beast',
    short: 'beast',
    targetGlyph: 'B',
    targetName: 'the Ridge Beast',
    needGear: 'spear',
    needLabel: 'an Iron Spear',
    doneText: 'The Ridge Beast howls once and flees down the far slope. The pass is free.',
  },
};

export const GEAR = {
  rope: { name: 'Climbing Rope', glyph: 'r', text: 'lets you cross the river' },
  torch: { name: 'Pine Torch', glyph: 't', text: 'scares off wolves and vultures' },
  flask: { name: 'Moonwater Flask', glyph: 'f', text: 'breaks the curse at the shrine' },
  spear: { name: 'Iron Spear', glyph: 's', text: 'drives out the Ridge Beast' },
};

const ENEMY_KINDS = {
  wolf: { glyph: 'w', name: 'mountain wolf', hp: 2, scaredBy: 'torch' },
  bandit: { glyph: 'b', name: 'trail bandit', hp: 3, scaredBy: null },
  vulture: { glyph: 'v', name: 'cliff vulture', hp: 1, scaredBy: 'torch' },
};

export function regionOf(x, y) {
  const col = Math.min(2, Math.floor(x / (MAP_W / REGION_COLS)));
  const row = Math.min(2, Math.floor(y / (MAP_H / REGION_ROWS)));
  return row * 3 + col + 1;
}

export function regionCenter(n) {
  const col = (n - 1) % 3;
  const row = Math.floor((n - 1) / 3);
  return {
    x: Math.floor((col + 0.5) * (MAP_W / REGION_COLS)),
    y: Math.floor((row + 0.5) * (MAP_H / REGION_ROWS)),
  };
}

function newGrid(fill) {
  const g = [];
  for (let y = 0; y < MAP_H; y++) g.push(new Array(MAP_W).fill(fill));
  return g;
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const terrain = newGrid('#');
  const rooms = [];
  const corridorCells = [];
  const connections = [];

  // Nine clearings, one per region, each a rough rectangle of trail.
  for (let r = 1; r <= 9; r++) {
    const col = (r - 1) % 3;
    const row = Math.floor((r - 1) / 3);
    const x0 = Math.floor(col * (MAP_W / 3)) + 1;
    const y0 = Math.floor(row * (MAP_H / 3)) + 1;
    const w = Math.floor(MAP_W / 3) - 2;
    const h = Math.floor(MAP_H / 3) - 2;
    const rx = x0 + rng.int(0, 2);
    const ry = y0 + rng.int(0, 1);
    const rw = w - rng.int(0, 3);
    const rh = h - rng.int(0, 2);
    for (let y = ry; y < ry + rh; y++) {
      for (let x = rx; x < rx + rw; x++) {
        terrain[y][x] = rng.chance(0.12) ? ',' : '.';
      }
    }
    // A few pines inside the clearing.
    for (let i = 0; i < rng.int(2, 5); i++) {
      const px = rng.int(rx, rx + rw - 1);
      const py = rng.int(ry, ry + rh - 1);
      if (terrain[py][px] === '.') terrain[py][px] = '*';
    }
    rooms.push({ r, cx: rx + Math.floor(rw / 2), cy: ry + Math.floor(rh / 2), x: rx, y: ry, w: rw, h: rh });
  }

  function carveCorridor(x1, y1, x2, y2) {
    const cells = [];
    let x = x1;
    let y = y1;
    const carve = (cx, cy) => {
      if (terrain[cy][cx] === '#') {
        terrain[cy][cx] = '.';
        corridorCells.push({ x: cx, y: cy });
      }
      cells.push({ x: cx, y: cy });
    };
    while (x !== x2) {
      carve(x, y);
      x += x2 > x ? 1 : -1;
    }
    while (y !== y2) {
      carve(x, y);
      y += y2 > y ? 1 : -1;
    }
    carve(x, y);
    return cells;
  }

  // Connect every region to its right and lower neighbour: the pass is one piece.
  for (const room of rooms) {
    const right = rooms.find((o) => o.r === room.r + 1 && Math.floor((room.r - 1) / 3) === Math.floor(room.r / 3));
    const down = rooms.find((o) => o.r === room.r + 3);
    if (right) connections.push({ a: room.r, b: right.r, cells: carveCorridor(room.cx, room.cy, right.cx, right.cy) });
    if (down) connections.push({ a: room.r, b: down.r, cells: carveCorridor(room.cx, room.cy, down.cx, down.cy) });
  }

  // Quest: exactly one per seed.
  const questKey = rng.pick(['relic', 'curse', 'beast']);
  const quest = QUESTS[questKey];
  // The target hides in a far region, never the camp (region 1).
  const targetRegion = rng.pick([6, 7, 8, 9]);
  const targetRoom = rooms.find((o) => o.r === targetRegion);
  const target = {
    x: targetRoom.cx + rng.int(-2, 2),
    y: targetRoom.cy + rng.int(-1, 1),
    kind: questKey,
    glyph: quest.targetGlyph,
    name: quest.targetName,
  };
  terrain[target.y][target.x] = '.';

  // Gear: a rope always lies somewhere on the near side; the quest gear
  // (flask or spear) lies in a middle region. Both are reachable before
  // the river, so the run is always winnable.
  const nearRegions = rng.shuffle([2, 3, 4, 5].filter((n) => n !== targetRegion));
  const midRegions = rng.shuffle([2, 3, 4, 5, 6].filter((n) => n !== targetRegion && n !== nearRegions[0]));
  const items = [];
  function placeItem(kind, region) {
    const room = rooms.find((o) => o.r === region);
    const x = room.cx + rng.int(-3, 3);
    const y = room.cy + rng.int(-2, 2);
    if (terrain[y][x] === '#') terrain[y][x] = '.';
    items.push({ x, y, kind, glyph: GEAR[kind].glyph, name: GEAR[kind].name });
    return region;
  }
  const ropeRegion = placeItem('rope', nearRegions[0]);
  let questGearRegion = null;
  if (quest.needGear) questGearRegion = placeItem(quest.needGear, midRegions[0]);
  placeItem('torch', midRegions[1] || 5);

  // The river: every corridor that leads into the target region gets a
  // stretch of water across it. Without a rope it cannot be crossed, so
  // the river truly bars the way and the clue tells the truth.
  const riverCells = [];
  for (const conn of connections) {
    if (conn.a !== targetRegion && conn.b !== targetRegion) continue;
    const mid = conn.cells[Math.floor(conn.cells.length / 2)];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const xx = mid.x + dx;
        const yy = mid.y + dy;
        if (xx > 0 && xx < MAP_W - 1 && yy > 0 && yy < MAP_H - 1 && terrain[yy][xx] !== '#') {
          terrain[yy][xx] = '~';
          riverCells.push({ x: xx, y: yy });
        }
      }
    }
  }
  // The river always has a crossing: its own tiles, gated by the rope.

  // A carved stone in region 3 repeats the clue for anyone who finds it.
  const stoneRoom = rooms.find((o) => o.r === 3);
  const stone = { x: stoneRoom.cx, y: stoneRoom.cy, glyph: '?', name: 'carved stone' };
  terrain[stone.y][stone.x] = '.';

  // Ordinary foes scattered through the pass, never in the camp.
  const enemies = [];
  const enemyKinds = ['wolf', 'wolf', 'bandit', 'vulture', 'wolf', 'bandit', 'vulture'];
  for (const kind of enemyKinds) {
    const region = rng.pick([2, 3, 4, 5, 6, 7, 8, 9]);
    const room = rooms.find((o) => o.r === region);
    const x = room.cx + rng.int(-3, 3);
    const y = room.cy + rng.int(-2, 2);
    if (terrain[y][x] === '#') terrain[y][x] = '.';
    enemies.push({ x, y, kind, glyph: ENEMY_KINDS[kind].glyph, name: ENEMY_KINDS[kind].name, hp: ENEMY_KINDS[kind].hp, scaredBy: ENEMY_KINDS[kind].scaredBy });
  }

  // The camp: region 1, where the run starts and where it must end.
  const campRoom = rooms[0];
  const camp = { x: campRoom.cx, y: campRoom.cy };

  // The true clue: it names the target region and the gear the river demands.
  const clue = `Elder's word: ${quest.targetName} waits in Region ${targetRegion}. ` +
    `The river bars the way — a rope lies in Region ${ropeRegion}.` +
    (quest.needGear ? ` Bring ${quest.needLabel} to finish the task.` : '');

  return {
    seed, terrain, rooms, corridorCells, riverCells,
    questKey, quest, targetRegion, target, items, enemies,
    stone, camp, clue, ropeRegion, questGearRegion,
    enemyKinds: ENEMY_KINDS,
  };
}

// The mountain shifts on the way back: rockfall seals old corridors, a
// shortcut opens, a storm rolls in, and fresh foes move onto the trail.
export function shiftPass(world, rng) {
  const changed = [];
  const open = world.corridorCells.filter((c) => world.terrain[c.y][c.x] === '.');
  const shuffled = rng.shuffle(open);
  for (const cell of shuffled.slice(0, 4)) {
    world.terrain[cell.y][cell.x] = '█';
    changed.push({ x: cell.x, y: cell.y, what: 'rockfall' });
  }
  // A new goat-track opens from the target region straight back to the
  // camp, so the way home always exists even with the rockfall in place.
  const a = world.rooms.find((o) => o.r === world.targetRegion);
  const b = world.rooms[0];
  let x = a.cx;
  let y = a.cy;
  while (x !== b.cx) {
    if (world.terrain[y][x] === '#' || world.terrain[y][x] === '█') world.terrain[y][x] = '.';
    x += b.cx > x ? 1 : -1;
  }
  while (y !== b.cy) {
    if (world.terrain[y][x] === '#' || world.terrain[y][x] === '█') world.terrain[y][x] = '.';
    y += b.cy > y ? 1 : -1;
  }
  changed.push({ x: b.cx, y: b.cy, what: 'new track' });
  // Storm snow settles on one region's open ground.
  const stormRegion = rng.int(2, 9);
  const room = world.rooms.find((o) => o.r === stormRegion);
  for (let yy = room.y; yy < room.y + room.h; yy++) {
    for (let xx = room.x; xx < room.x + room.w; xx++) {
      if (world.terrain[yy][xx] === '.') world.terrain[yy][xx] = '❄';
    }
  }
  changed.push({ x: room.cx, y: room.cy, what: 'storm in region ' + stormRegion });
  return { changed, stormRegion };
}
