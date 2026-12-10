// encounter.js — ordinary encounters and the real tactical choice in them.
// One job: when a foe blocks the trail, offer choices whose outcome depends
// on what the adventurer carries and how much health they can spare.
// It never moves the player and never draws.
import { GEAR } from './world.js';

// The four choices every ordinary encounter offers. Each entry says what
// happens when the player picks it; the game applies the result.
export function encounterChoices(state, enemy) {
  const has = (kind) => state.gear.includes(kind);
  const choices = [
    {
      key: '1',
      label: 'Fight it',
      detail: has('spear') ? 'Iron Spear: a clean kill, no harm' : 'bare-handed: you win, but it costs 2 HP',
    },
    {
      key: '2',
      label: 'Dodge past it',
      detail: 'slip around its flank — 2 in 3 it works, else 1 HP',
    },
    {
      key: '3',
      label: 'Use gear',
      detail: enemy.scaredBy && has(enemy.scaredBy)
        ? `${GEAR[enemy.scaredBy].name}: drives it off, free`
        : enemy.scaredBy
          ? `a ${GEAR[enemy.scaredBy].name} would drive it off — you have none`
          : 'nothing in your pack frightens it — throw a stone (half works)',
    },
    {
      key: '4',
      label: 'Fall back',
      detail: 'give ground, two steps back, no harm — but it stays on the trail',
    },
  ];
  return choices;
}

// Resolve one choice. Returns { text, enemyGone, moved, damage } and the
// game applies it: damage to HP, enemyGone removes the foe, moved steps the
// player back. The random roll comes from the game's rng so replays match.
export function resolveChoice(state, enemy, key, rng) {
  const has = (kind) => state.gear.includes(kind);
  if (key === '1') {
    if (has('spear')) {
      return { text: `Your spear finds the ${enemy.name}. It falls without a sound.`, enemyGone: true, damage: 0, moved: 0 };
    }
    return { text: `You wrestle the ${enemy.name} bare-handed and win — bruised, 2 HP gone.`, enemyGone: true, damage: 2, moved: 0 };
  }
  if (key === '2') {
    if (rng.chance(2 / 3)) {
      return { text: `You slip past the ${enemy.name} like a shadow.`, enemyGone: false, damage: 0, moved: 0, dodged: true };
    }
    return { text: `The ${enemy.name} snaps at your leg as you dodge — 1 HP gone.`, enemyGone: false, damage: 1, moved: 0, dodged: true };
  }
  if (key === '3') {
    if (enemy.scaredBy && has(enemy.scaredBy)) {
      return { text: `The ${GEAR[enemy.scaredBy].name} sends the ${enemy.name} yelping into the pines.`, enemyGone: true, damage: 0, moved: 0 };
    }
    if (rng.chance(0.5)) {
      return { text: `Your thrown stone startles the ${enemy.name}. It backs off, watching.`, enemyGone: true, damage: 0, moved: 0 };
    }
    return { text: `The stone misses. The ${enemy.name} bares its teeth and holds the trail.`, enemyGone: false, damage: 0, moved: 0 };
  }
  // key '4': fall back two steps toward the camp.
  return { text: `You give ground. The ${enemy.name} keeps the trail.`, enemyGone: false, damage: 0, moved: 2 };
}

// The beast at the heart of the beast quest: only a spear drives it out
// cleanly; without one the fight is survivable but costly.
export function resolveBeast(state, rng) {
  if (state.gear.includes('spear')) {
    return { text: 'Spear levelled, you drive the Ridge Beast from the pass. It will not return.', won: true, damage: 0 };
  }
  return { text: 'You drive the Beast off with stones and shouting — it flees, but it mauls you for 4 HP.', won: true, damage: 4 };
}
