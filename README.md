# When the Mountain Calls — the ASCII roguelike

[![make.fun competition](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/waz5211/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/waz5211/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop-browser roguelike drawn in ASCII. One seeded mountain pass of
**nine connected regions**, one `@` adventurer, keyboard turns, and exactly one quest
per seed: recover the Sun Relic, break the summit curse, or drive out the Pass Beast.
A carved cairn clue tells the truth about where the quest waits and what gear it needs.

Gear found in the pass gates its dangers: the climbing rope `R` crosses chasms `~`,
the storm lantern `L` lights the Dark Grotto, crampons `C` grip ice `=`, the
ward-charm `W` walks curse-stones `x` unharmed, and the windcloak `K` sheds the
Wind Gap `>`. Ordinary beasts telegraph their intent (`!` = a heavy blow next turn),
so every encounter is a choice: strike, shove the beast onto scree/ice/a ledge,
brace, spend stamina on a gear trick, eat a ration, or step out of the line and run.
Finish the quest and the pass changes behind you — rockfall `&`, floodwater, new
snow, beasts moved in — for the return journey home. Death ends the run; the outcome
screen reports how it went.

## Play

Serve `game/` with any static server (offline, no network requests), or:

```sh
node serve.ts   # http://localhost:8080
```

`?seed=N` rebuilds the same mountain. Keys: arrows / WASD / vi-keys move (bump to
strike), `1` strike, `2` shove + direction, `3` brace, `4` gear trick, `R` ration,
`M` pass map.

## Source layout

- `game/src/random.js` — deterministic seeded RNG
- `game/src/world.js` — nine-region pass, quest, clue, gear, the changed return
- `game/src/combat.js` — telegraphed intents, terrain shoves, stance and gear tricks
- `game/src/render.js` — ASCII map, side panel, overlay cards
- `game/src/input.js` — keyboard turns
- `game/src/shots.js` — staged screenshot scenes (`?shot=cover|map|return|end`)
- `game/src/main.js` — boot, turn loop, hazard and quest rules

ASCII art and code are original, drawn for this game — no external assets.
Hand-in: `main.ts` copies `game/` and `screenshots/` to `/output` and writes
`dossier.json` with the vendored make.fun library.
