# When the Mountain Calls — The ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/sw897636-web/mountain-calls-roguelike-20261210/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/sw897636-web/mountain-calls-roguelike-20261210/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop-browser ASCII roguelike, built for the
[When the Mountain Calls bounty on make.fun](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).

## The game

You are `@`, one adventurer with a pack and a campfire, at the foot of a
mountain that calls. Every seed grows a different pass of **nine connected
regions**. Each seed sets **exactly one quest** — recover the Sun Relic, break
the curse at the shrine, or drive out the Ridge Beast — and the Elder's clue
always tells the truth: it names the region that holds the quest and the gear
the road demands.

- **One keyboard turn at a time.** Move with arrows, WASD or HJKL. Rest with
  `R`, read the carved stone with `E`.
- **Gear gates danger.** A river bars the far regions until you find a rope;
  a Moonwater Flask breaks the curse; an Iron Spear drives out the Beast; a
  Pine Torch sends wolves and vultures yelping away. What you carry decides
  what each encounter costs.
- **Ordinary encounters are real choices.** A wolf on the trail offers four
  ways through — fight bare-handed and bleed, dodge past, spend the right
  gear, or give ground. No two end the same.
- **The pass changes on the way back.** Finish the quest and the mountain
  shifts: rockfall seals the old trail, a storm rolls into a region, and a
  new goat-track opens. The road home is not the road you came by.
- **Death ends the run**, and the ending screen reports the outcome: quest,
  turns, regions seen, foes met, gear carried home. The ending screenshot is
  a real death run on Seed 7 — 72 turns, five foes met, the curse unfinished,
  0 HP.

All art is original ASCII drawn for this game — no asset pack, no borrowed
art. The credits line is on the screen in every screenshot.

## Play it

Open `game/index.html` in desktop Chrome. No network, no build step, no
install. A seed can be typed in the address bar: `game/index.html?seed=7`.
Screenshot stages use `?shot=cover|encounter|return|ending&seed=7`.

## Files

| File | Job |
| --- | --- |
| `main.ts` | Hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with make.fun's game library |
| `game/index.html` | The page: map, panel, log, overlays |
| `game/css/style.css` | Cold stone, pine dark, campfire amber |
| `game/js/main.js` | Run state, keyboard turns, screenshot staging |
| `game/js/world.js` | Seeded nine-region pass, quest, clue, gear, the shifting pass |
| `game/js/encounter.js` | Ordinary encounters and what each choice costs |
| `game/js/render.js` | ASCII map, side panel, log, overlays |
| `game/js/rng.js` | Deterministic seeded random numbers |
| `vendor/makefun-game.ts` | make.fun's game library, unchanged |
| `screenshots/` | Four real renders of the game's own code in a browser — cover, encounter, return, and a real death ending (Seed 7, 72 turns) |

## License

MIT — see [LICENSE](LICENSE).
