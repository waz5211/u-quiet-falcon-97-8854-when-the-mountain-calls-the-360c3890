// world.js — generates the seeded mountain pass: nine connected regions,
// exactly one quest, one true clue, and gear placed before the danger it gates.
import { createRandom } from './random.js';

export const W = 30;
export const H = 18;

// Region numbers run like a climber reads the pass: 1 is the trailhead in the
// south-west, 9 the summit in the north-east. col/row place them on the pass.
export const REGION_POS = [
  { n: 1, col: 0, row: 2 }, { n: 2, col: 1, row: 2 }, { n: 3, col: 2, row: 2 },
  { n: 4, col: 0, row: 1 }, { n: 5, col: 1, row: 1 }, { n: 6, col: 2, row: 1 },
  { n: 7, col: 0, row: 0 }, { n: 8, col: 1, row: 0 }, { n: 9, col: 2, row: 0 },
];

export const GEAR = {
  rope:      { glyph: 'R', name: 'climbing rope', gates: 'cross chasm ~' },
  lantern:   { glyph: 'L', name: 'storm lantern', gates: 'lights the dark grotto' },
  crampons:  { glyph: 'C', name: 'crampons',      gates: 'grip ice =' },
  charm:     { glyph: 'W', name: 'ward-charm',    gates: 'ward curse x, break Y' },
  cloak:     { glyph: 'K', name: 'windcloak',     gates: 'shed wind >' },
};

const THEMES = [
  { name: 'Pinefoot Trailhead', floor: '.', hazard: null },
  { name: 'Scree Slope',        floor: ':', hazard: 'scree' },
  { name: 'Frozen Tarn',        floor: '.', hazard: 'ice' },
  { name: 'Wind Gap',           floor: '.', hazard: 'wind' },
  { name: 'The Chasm',          floor: '.', hazard: 'chasm' },
  { name: 'Dark Grotto',        floor: '.', hazard: 'dark' },
  { name: 'Goat Ledges',        floor: '^', hazard: 'ledge' },
  { name: 'Cursed Stones',      floor: '.', hazard: 'curse' },
  { name: 'Summit Shrine',      floor: '.', hazard: 'curse' },
];

const BEASTS = [
  { glyph: 'w', name: 'grey wolf',    hp: 6,  dmg: 2, style: 'lunge' },
  { glyph: 'r', name: 'storm raven',  hp: 4,  dmg: 1, style: 'snatch' },
  { glyph: 'g', name: 'crag goat',    hp: 7,  dmg: 2, style: 'charge' },
  { glyph: 'a', name: 'stone ape',    hp: 10, dmg: 3, style: 'guard' },
  { glyph: 's', name: 'snow serpent', hp: 5,  dmg: 2, style: 'coil' },
];

export const QUESTS = {
  relic: { title: 'Recover the Sun Relic (*)', verb: 'take the relic, then return to the trailhead gate H' },
  curse: { title: 'Break the Summit Curse (Y)', verb: 'reach the cursed shrine Y with the ward-charm, then return to H' },
  beast: { title: 'Drive out the Pass Beast (B)', verb: 'slay the beast B at the summit, then return to H' },
};

function blankGrid(fill) {
  return Array.from({ length: H }, () => Array(W).fill(fill));
}

function carve(grid, x0, y0, x1, y1, floor) {
  let x = x0, y = y0;
  while (x !== x1) { if (grid[y][x] === '#') grid[y][x] = floor; x += Math.sign(x1 - x); }
  while (y !== y1) { if (grid[y][x] === '#') grid[y][x] = floor; y += Math.sign(y1 - y); }
  if (grid[y][x] === '#') grid[y][x] = floor;
}

function buildRegion(rng, pos, theme) {
  const grid = blankGrid(theme.floor);
  for (let x = 0; x < W; x++) { grid[0][x] = '#'; grid[H - 1][x] = '#'; }
  for (let y = 0; y < H; y++) { grid[y][0] = '#'; grid[y][W - 1] = '#'; }
  // Interior rock and pine, denser away from the middle path.
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const r = rng.next();
    if (r < 0.055) grid[y][x] = '#';
    else if (r < 0.11) grid[y][x] = theme.name.includes('Pine') ? 'T' : '^';
  }
  // Hazard terrain: a band or scatter the matching gear makes safe.
  const hz = { ice: '=', wind: '>', curse: 'x', scree: ':', ledge: '^' }[theme.hazard];
  if (hz) {
    for (let i = 0; i < 46; i++) {
      const x = rng.int(2, W - 3), y = rng.int(2, H - 3);
      if (grid[y][x] === theme.floor) grid[y][x] = hz;
    }
  }
  if (theme.hazard === 'chasm') {
    const gapY = rng.int(7, 10);
    for (let x = 1; x < W - 1; x++) { grid[gapY][x] = '~'; grid[gapY + 1][x] = '~'; }
    grid[gapY][rng.int(4, 8)] = ':'; // one scree ford: crossable, but it bites
  }
  // Exits on each side that has a neighbour region; '+' marks the pass path.
  const exits = {};
  const midX = Math.floor(W / 2), midY = Math.floor(H / 2);
  if (pos.row > 0) { grid[0][midX] = '+'; exits.N = { x: midX, y: 0 }; }
  if (pos.row < 2) { grid[H - 1][midX] = '+'; exits.S = { x: midX, y: H - 1 }; }
  if (pos.col > 0) { grid[midY][0] = '+'; exits.W = { x: 0, y: midY }; }
  if (pos.col < 2) { grid[midY][W - 1] = '+'; exits.E = { x: W - 1, y: midY }; }
  for (const e of Object.values(exits)) carve(grid, e.x, e.y, midX, midY, theme.floor);
  carve(grid, 3, 3, midX, midY, theme.floor);
  carve(grid, W - 4, H - 4, midX, midY, theme.floor);
  return { ...pos, name: theme.name, hazard: theme.hazard, grid, exits, items: [], foes: [] };
}

function freeSpot(rng, region, taken) {
  for (let tries = 0; tries < 300; tries++) {
    const x = rng.int(2, W - 3), y = rng.int(2, H - 3);
    const t = region.grid[y][x];
    if ((t === '.' || t === ':' || t === '^') && !taken.has(x + ',' + y)) {
      taken.add(x + ',' + y);
      return { x, y };
    }
  }
  return { x: 3, y: 3 };
}

function spawnFoes(rng, region, count, tough) {
  const taken = new Set(region.items.map(i => i.x + ',' + i.y));
  for (let i = 0; i < count; i++) {
    const base = rng.pick(BEASTS);
    const spot = freeSpot(rng, region, taken);
    region.foes.push({
      ...base, ...spot, maxHp: base.hp + (tough ? 3 : 0),
      hp: base.hp + (tough ? 3 : 0), dmg: base.dmg + (tough ? 1 : 0),
      intent: 'stalk', intentTurns: 0, stunned: 0, id: region.n + '-' + i + '-' + rng.int(0, 99999),
    });
  }
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  // Region 1 and 9 keep their roles; the seven between shuffle by seed.
  const middle = rng.shuffle(THEMES.slice(1, 8));
  const themes = [THEMES[0], ...middle, THEMES[8]];
  const regions = REGION_POS.map((pos, i) => buildRegion(rng, pos, themes[i]));
  const byNumber = n => regions[n - 1];

  // One quest per seed, always at the summit (region 9).
  const questType = ['relic', 'curse', 'beast'][Math.abs(seed) % 3];
  const summit = byNumber(9);
  const questSpot = { x: Math.floor(W / 2), y: 3 };
  summit.grid[questSpot.y][questSpot.x] = '.';
  if (questType === 'relic') summit.items.push({ glyph: '*', kind: 'relic', name: 'Sun Relic', ...questSpot });
  if (questType === 'curse') summit.grid[questSpot.y][questSpot.x] = 'Y';
  if (questType === 'beast') {
    summit.foes.push({ glyph: 'B', name: 'the Pass Beast', hp: 22, maxHp: 22, dmg: 4,
      style: 'charge', intent: 'stalk', intentTurns: 0, stunned: 0, id: 'boss', ...questSpot });
  }

  // Gear sits in regions 2-6, before the hazards it gates (regions 3-9).
  const gearRegions = rng.shuffle([2, 3, 4, 5, 6]);
  Object.keys(GEAR).forEach((key, i) => {
    const region = byNumber(gearRegions[i]);
    const spot = freeSpot(rng, region, new Set(region.items.map(it => it.x + ',' + it.y)));
    region.items.push({ glyph: GEAR[key].glyph, kind: 'gear', gear: key, name: GEAR[key].name, ...spot });
  });

  // Rations and ordinary encounters in every region past the trailhead.
  for (const region of regions) {
    if (region.n > 1) {
      const spot = freeSpot(rng, region, new Set(region.items.map(it => it.x + ',' + it.y)));
      region.items.push({ glyph: '%', kind: 'ration', name: 'trail ration', ...spot });
      spawnFoes(rng, region, region.n === 9 ? 1 : rng.int(1, 3), region.n >= 7);
    }
  }
  byNumber(1).grid[H - 2][Math.floor(W / 2)] = 'H'; // trailhead gate: win by returning here

  // The true clue names a real landmark and the real direction to the summit.
  const landmark = byNumber(rng.int(4, 6));
  const clueByQuest = {
    relic: `Carved on a cairn: "The Sun Relic (*) sleeps at the Summit Shrine, north-east past ${landmark.name}. Rope, lantern and charm lie on the way — take them."`,
    curse: `Carved on a cairn: "The curse (Y) binds the Summit Shrine, north-east past ${landmark.name}. No hand breaks it without the ward-charm W."`,
    beast: `Carved on a cairn: "The Pass Beast (B) lairs at the Summit Shrine, north-east past ${landmark.name}. Shove it onto bad ground; do not trade blows."`,
  };

  return {
    seed, regions, questType, quest: QUESTS[questType], clue: clueByQuest[questType],
    questDone: false, phase: 'outbound', changed: false, rng,
  };
}

// The return journey: rockfall, floodwater, new snow and beasts moved in.
export function changePass(world) {
  const rng = createRandom(world.seed ^ 0x5eed);
  for (const region of world.regions) {
    const exitTiles = new Set(Object.values(region.exits).map(e => e.x + ',' + e.y));
    for (let i = 0; i < 26; i++) {
      const x = rng.int(2, W - 3), y = rng.int(2, H - 3);
      const t = region.grid[y][x];
      if (exitTiles.has(x + ',' + y) || t === 'H' || t === 'Y') continue;
      if (t === '.' || t === ':') region.grid[y][x] = rng.pick(['&', '~', '=', '&']); // & = rockfall
    }
    region.foes = region.foes.filter(f => f.glyph !== 'B');
    if (region.n > 1) spawnFoes(rng, region, rng.int(2, 3), true);
  }
  world.phase = 'return';
  world.changed = true;
}

export function regionByNumber(world, n) { return world.regions[n - 1]; }

export function neighbour(region, dir) {
  const d = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] }[dir];
  const found = REGION_POS.find(p => p.col === region.col + d[0] && p.row === region.row + d[1]);
  return found ? found.n : null;
}
