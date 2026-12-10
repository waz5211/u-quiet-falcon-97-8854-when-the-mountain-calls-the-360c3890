// combat.js — ordinary encounters as a real choice. Every beast telegraphs
// its next intent (! = a heavy blow next turn), and the player answers with
// position, terrain, stance or gear: strike, shove onto bad ground, brace,
// a gear trick, a ration, or simply stepping out of the line.

export const INTENT_TEXT = {
  stalk:  'stalks toward you',
  windup: '! WINDS UP — heavy blow NEXT turn',
  guard:  'guards (half dmg, then counters)',
  stunned:'stunned — loses its turn',
};

export const ABILITIES = [
  { key: '1', name: 'Strike',     cost: 1, text: '3 dmg, adjacent' },
  { key: '2', name: 'Shove',      cost: 2, text: '+dir: push onto bad ground' },
  { key: '3', name: 'Brace',      cost: 0, text: 'halve next blow, +2 stam' },
  { key: '4', name: 'Gear trick', cost: 2, text: 'flare / snare / ward' },
  { key: 'R', name: 'Ration',     cost: 0, text: '+6 HP (beasts act)' },
];

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export function tileAt(region, x, y) {
  if (x < 0 || y < 0 || y >= region.grid.length || x >= region.grid[0].length) return '#';
  return region.grid[y][x];
}

// Terrain is a weapon: what a beast lands on decides what a shove is worth.
export function terrainHurt(tile) {
  return { ':': [2, 'scree tears it'], '=': [2, 'it skids on ice'], '^': [3, 'it falls on the ledge'],
           '~': [5, 'it plunges into the chasm'], 'x': [3, 'the curse bites it'], '&': [2, 'rockfall crushes it'] }[tile] || null;
}

export function hurtFoe(state, foe, amount, why) {
  const dealt = foe.intent === 'guard' ? Math.ceil(amount / 2) : amount;
  foe.hp -= dealt;
  state.log.push({ text: `${why} — ${foe.name} takes ${dealt} (${Math.max(0, foe.hp)}/${foe.maxHp} HP).`, kind: 'good' });
  if (foe.hp <= 0) {
    const region = state.world.regions[state.regionN - 1];
    region.foes = region.foes.filter(f => f !== foe);
    state.kills += 1;
    state.log.push({ text: `The ${foe.name} is driven off! (+1 stamina)`, kind: 'good' });
    state.stamina = Math.min(state.maxStamina, state.stamina + 1);
    if (foe.glyph === 'B') state.onQuestDone('The Pass Beast is driven out!');
  }
  return dealt;
}

export function hurtPlayer(state, amount, why) {
  let dealt = amount;
  if (state.braced) { dealt = Math.ceil(amount / 2); state.braced = false; why += ' (braced: halved)'; }
  state.hp -= dealt;
  state.log.push({ text: `${why} — you take ${dealt} damage (${Math.max(0, state.hp)}/${state.maxHp} HP).`, kind: 'bad' });
  if (state.hp <= 0) state.onDeath(why);
}

// What the beast will do next turn, decided now so the player can answer it.
export function chooseIntent(state, foe) {
  if (foe.stunned > 0) { foe.intent = 'stunned'; return; }
  const d = dist(foe, state.player);
  const aligned = foe.x === state.player.x || foe.y === state.player.y;
  if (foe.style === 'guard' && d <= 2 && state.rng.chance(0.45)) foe.intent = 'guard';
  else if (d <= 2 || (aligned && d <= 3)) foe.intent = 'windup';
  else foe.intent = 'stalk';
}

function foeStep(state, foe) {
  const region = state.world.regions[state.regionN - 1];
  let best = null, bestScore = 1e9;
  for (const [dx, dy] of DIRS) {
    const x = foe.x + dx, y = foe.y + dy;
    const t = tileAt(region, x, y);
    if (t === '#' || t === 'T' || t === '~') continue;
    if (region.foes.some(f => f !== foe && f.x === x && f.y === y)) continue;
    if (x === state.player.x && y === state.player.y) continue;
    const score = dist({ x, y }, state.player) + (terrainHurt(t) ? 2.5 : 0);
    if (score < bestScore) { bestScore = score; best = { x, y }; }
  }
  if (best) { foe.x = best.x; foe.y = best.y; }
}

// One beast acts on the intent it telegraphed last turn, then telegraphs anew.
export function foeAct(state, foe) {
  if (state.over) return;
  if (foe.stunned > 0) {
    foe.stunned -= 1;
    state.log.push({ text: `The ${foe.name} shakes off the stun.`, kind: '' });
  } else if (foe.intent === 'windup') {
    const d = dist(foe, state.player);
    const aligned = foe.x === state.player.x || foe.y === state.player.y;
    if (d <= 1 || (aligned && d <= 3)) {
      if (foe.style === 'snatch' && state.rations > 0) {
        state.rations -= 1;
        state.log.push({ text: `The ${foe.name} snatches a ration from your pack!`, kind: 'bad' });
      } else if (foe.style === 'coil') {
        state.stamina = Math.max(0, state.stamina - 2);
        hurtPlayer(state, foe.dmg + 1, `The ${foe.name} coils tight (-2 stamina)`);
      } else {
        hurtPlayer(state, foe.dmg + 1, `The ${foe.name}'s telegraphed ${foe.style} lands`);
      }
    } else {
      state.log.push({ text: `The ${foe.name}'s ${foe.style} whistles past — you stepped out of the line.`, kind: 'good' });
      foeStep(state, foe);
    }
  } else if (foe.intent === 'guard') {
    if (dist(foe, state.player) <= 1) hurtPlayer(state, foe.dmg, `The ${foe.name} counters from its guard`);
    else foeStep(state, foe);
  } else {
    foeStep(state, foe);
    if (dist(foe, state.player) <= 1 && state.rng.chance(0.5)) {
      hurtPlayer(state, Math.max(1, foe.dmg - 1), `The ${foe.name} snaps at you`);
    }
  }
  chooseIntent(state, foe);
}

// --- Player answers -------------------------------------------------------

export function strike(state, foe) {
  hurtFoe(state, foe, 3, `You strike the ${foe.name}`);
}

export function shove(state, foe, dx, dy) {
  const region = state.world.regions[state.regionN - 1];
  let x = foe.x, y = foe.y, moved = 0;
  for (let i = 0; i < 2; i++) {
    const nx = x + dx, ny = y + dy;
    const t = tileAt(region, nx, ny);
    if (t === '#' || t === 'T') { hurtFoe(state, foe, 2, `You slam the ${foe.name} into rock`); break; }
    if (region.foes.some(f => f !== foe && f.x === nx && f.y === ny)) break;
    x = nx; y = ny; moved += 1;
    const hurt = terrainHurt(t);
    if (hurt) { hurtFoe(state, foe, hurt[0], `You shove the ${foe.name}: ${hurt[1]}`); break; }
  }
  foe.x = x; foe.y = y;
  if (moved > 0 && foe.hp > 0) {
    foe.intent = 'stalk'; // a shove breaks the telegraphed blow
    state.log.push({ text: `Shoved! The ${foe.name}'s wind-up is broken.`, kind: 'good' });
  }
}

export function gearTrick(state) {
  const region = state.world.regions[state.regionN - 1];
  const near = region.foes.filter(f => dist(f, state.player) <= 3);
  if (state.gear.has('lantern') && near.length) {
    near.forEach(f => { f.stunned = 1; f.intent = 'stunned'; });
    state.log.push({ text: 'Lantern flare! Every beast within 3 tiles is blinded for a turn.', kind: 'good' });
    return true;
  }
  if (state.gear.has('rope') && near.length) {
    const foe = near.sort((a, b) => dist(a, state.player) - dist(b, state.player))[0];
    foe.stunned = 2; foe.intent = 'stunned';
    state.log.push({ text: `Rope snare! The ${foe.name} is tangled for 2 turns.`, kind: 'good' });
    return true;
  }
  if (state.gear.has('charm')) {
    state.braced = true;
    state.hp = Math.min(state.maxHp, state.hp + 2);
    state.log.push({ text: 'The ward-charm hums: next blow halved, +2 HP.', kind: 'good' });
    return true;
  }
  state.log.push({ text: 'No gear trick yet — find the lantern L, rope R or ward-charm W.', kind: 'bad' });
  return false;
}
