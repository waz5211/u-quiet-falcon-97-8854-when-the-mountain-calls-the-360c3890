// main.js — boot, the turn loop, movement and hazard rules, quest flow.
// ?seed=N rebuilds the same mountain; ?shot=cover|map|return|end stages a
// real game state for screenshots (see shots.js).
import { createRandom } from './random.js';
import { createWorld, changePass, neighbour, GEAR, W, H } from './world.js';
import { foeAct, chooseIntent, strike, shove, gearTrick, hurtPlayer, tileAt, dist } from './combat.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 900000) + 1000;

export function freshState(worldSeed) {
  const world = createWorld(worldSeed);
  const state = {
    world, seed: worldSeed, regionN: 1, player: { x: Math.floor(W / 2), y: H - 4 },
    hp: 18, maxHp: 18, stamina: 6, maxStamina: 6, rations: 2,
    gear: new Set(), turn: 0, kills: 0, braced: false, pendingShove: false,
    screen: 'title', over: false, outcome: null, deathWhy: '',
    rng: createRandom(worldSeed ^ 0xbeef),
    log: [{ text: 'The cairn clue is true. Cross nine regions, do the quest, come home.', kind: 'good' }],
  };
  state.onQuestDone = (msg) => {
    if (world.questDone) return;
    world.questDone = true;
    state.log.push({ text: msg + ' Now get home — but the pass is changing behind you…', kind: 'good' });
    changePass(world);
    state.log.push({ text: 'ROCKFALL! Floodwater rises, snow falls, beasts move in. The return is a new pass.', kind: 'bad' });
  };
  state.onDeath = (why) => {
    if (state.over) return;
    state.over = true; state.outcome = 'death'; state.deathWhy = why; state.screen = 'end';
  };
  for (const region of world.regions) for (const foe of region.foes) chooseIntent(state, foe);
  return state;
}

let state = freshState(seed);
const renderer = createRenderer({
  banner: document.getElementById('banner'), map: document.getElementById('map'),
  panel: document.getElementById('panel'), log: document.getElementById('log'),
  overlay: document.getElementById('overlay'), card: document.getElementById('card'),
  status: document.getElementById('status'),
});
const draw = () => renderer.draw(state);
const region = () => state.world.regions[state.regionN - 1];
const say = (text, kind = '') => state.log.push({ text, kind });

function endTurn() {
  state.turn += 1;
  state.stamina = Math.min(state.maxStamina, state.stamina + 1);
  for (const foe of region().foes.slice()) foeAct(state, foe);
  draw();
}

function spend(cost) {
  if (state.stamina < cost) { say(`Not enough stamina (${state.stamina}/${cost}) — brace [3] to recover.`, 'bad'); draw(); return false; }
  state.stamina -= cost;
  return true;
}

// Standing on hazard terrain: gear turns a punishment into a path.
function hazardStep(tile) {
  const g = state.gear;
  if (tile === '=' && !g.has('crampons')) hurtPlayer(state, 1, 'You slip on ice (crampons C would grip)');
  if (tile === 'x' && !g.has('charm')) hurtPlayer(state, 2, 'The curse gnaws you (ward-charm W would ward it)');
  if (tile === ':' && state.rng.chance(0.35)) hurtPlayer(state, 1, 'Scree shifts underfoot');
  if (tile === '&' && state.rng.chance(0.4)) hurtPlayer(state, 1, 'Loose rockfall & shifts');
  if (tile === '>' && !g.has('cloak')) {
    const nx = state.player.x + 1;
    if (tileAt(region(), nx, state.player.y) !== '#') {
      state.player.x = nx;
      say('The wind shoves you east! (a windcloak K would shed it)', 'bad');
    }
  }
}

function pickup() {
  const r = region();
  const idx = r.items.findIndex(i => i.x === state.player.x && i.y === state.player.y);
  if (idx < 0) return;
  const [item] = r.items.splice(idx, 1);
  if (item.kind === 'gear') {
    state.gear.add(item.gear);
    say(`Found the ${item.name} [${item.glyph}] — it gates: ${GEAR[item.gear].gates}.`, 'good');
  } else if (item.kind === 'ration') {
    state.rations += 1;
    say('Picked up a trail ration % ([R] eats it: +6 HP).', 'good');
  } else if (item.kind === 'relic') {
    state.onQuestDone('You lift the Sun Relic (*) from the shrine!');
  }
}

function tryMove(dx, dy) {
  const r = region();
  const nx = state.player.x + dx, ny = state.player.y + dy;
  const foe = r.foes.find(f => f.x === nx && f.y === ny);
  if (state.pendingShove) {
    state.pendingShove = false;
    if (foe && spend(2)) { shove(state, foe, dx, dy); endTurn(); }
    else { say('Shove needs a beast in that direction.', 'bad'); draw(); }
    return;
  }
  if (foe) { if (spend(1)) { strike(state, foe); endTurn(); } return; }
  const tile = tileAt(r, nx, ny);
  if (tile === '#' || tile === 'T') { say('Solid rock. The pass goes another way.'); draw(); return; }
  if (tile === '~' && !state.gear.has('rope')) {
    say('A chasm / flood ~. Without the climbing rope R this would kill you — find another way or the rope.', 'bad');
    draw(); return;
  }
  if (tile === 'Y') {
    if (state.gear.has('charm')) { r.grid[ny][nx] = '.'; state.onQuestDone('The ward-charm flares — the summit curse breaks!'); }
    else say('The cursed shrine Y repels you. The clue was true: no hand breaks it without the ward-charm W.', 'bad');
    draw(); return;
  }
  if (tile === '+') {
    const dir = ny === 0 ? 'N' : ny === H - 1 ? 'S' : nx === 0 ? 'W' : 'E';
    const next = neighbour(r, dir);
    if (next) {
      state.regionN = next;
      state.player = dir === 'N' ? { x: Math.floor(W / 2), y: H - 2 }
        : dir === 'S' ? { x: Math.floor(W / 2), y: 1 }
        : dir === 'W' ? { x: W - 2, y: Math.floor(H / 2) } : { x: 1, y: Math.floor(H / 2) };
      const nr = region();
      say(`Region ${nr.n} of 9 — ${nr.name}.` +
        (nr.hazard === 'dark' && !state.gear.has('lantern') ? ' Pitch dark: you see 2 tiles (storm lantern L would light it).' : ''), 'good');
      endTurn(); return;
    }
  }
  state.player.x = nx; state.player.y = ny;
  if (tile === 'H') {
    if (state.world.questDone) {
      state.over = true; state.outcome = 'win'; state.screen = 'end';
      say('Home. The mountain lets you go.', 'good');
    } else say('The trailhead gate H. Leaving now abandons the quest — the summit is north-east.');
  }
  hazardStep(tile);
  if (!state.over) pickup();
  endTurn();
}

function act(action) {
  if (state.screen === 'title') {
    if (action.type === 'confirm') { state.screen = 'play'; draw(); }
    return;
  }
  if (state.screen === 'map' || state.screen === 'help') {
    if (action.type === 'confirm' || action.type === 'map') { state.screen = 'play'; draw(); }
    return;
  }
  if (state.screen === 'end') {
    if (action.type === 'confirm') { state = freshState(Math.floor(Math.random() * 900000) + 1000); draw(); }
    return;
  }
  if (action.type === 'move') tryMove(action.dx, action.dy);
  else if (action.type === 'strike') {
    const foe = region().foes.filter(f => dist(f, state.player) <= 1)
      .sort((a, b) => a.hp - b.hp)[0];
    if (foe && spend(1)) { strike(state, foe); endTurn(); }
    else if (!foe) { say('No beast adjacent — bump one to strike, or step into range.'); draw(); }
  } else if (action.type === 'shove-arm') {
    state.pendingShove = true;
    say('Shove: now press a direction toward a beast (2 stamina). Bad ground does the rest.', 'good');
    draw();
  } else if (action.type === 'brace') {
    state.braced = true;
    state.stamina = Math.min(state.maxStamina, state.stamina + 2);
    say('You brace: next blow halved, +2 stamina. The beasts still act.', 'good');
    endTurn();
  } else if (action.type === 'trick') {
    if (spend(2)) { if (gearTrick(state)) endTurn(); else { state.stamina += 2; draw(); } }
  } else if (action.type === 'ration') {
    if (state.rations > 0 && state.hp < state.maxHp) {
      state.rations -= 1;
      state.hp = Math.min(state.maxHp, state.hp + 6);
      say('You eat a ration: +6 HP. Eating takes the turn.', 'good');
      endTurn();
    } else { say(state.rations ? 'Already at full HP.' : 'No rations left — look for %.', 'bad'); draw(); }
  } else if (action.type === 'map') { state.screen = 'map'; draw(); }
  else if (action.type === 'help') { state.screen = 'title'; draw(); }
}

const shot = params.get('shot');
if (shot) {
  stageShot(shot, state);
  draw();
  requestAnimationFrame(() => { draw(); window.__shotReady = true; });
} else {
  createInput(act);
  draw();
}
