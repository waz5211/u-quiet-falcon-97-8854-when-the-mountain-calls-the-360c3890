// render.js — paints the ASCII map, the side panel (seed / region / quest /
// clue / gear / telegraphed intents / your choices) and the overlay cards.
import { GEAR, W, H } from './world.js';
import { ABILITIES, INTENT_TEXT, dist } from './combat.js';

const COLORS = {
  '@': '#ffd97a', '#': '#5b718c', 'T': '#4e9a5f', '^': '#a8b8c8', '.': '#33475e',
  ':': '#c2a878', '=': '#aee6ff', '>': '#8fd3ff', '~': '#4da3ff', 'x': '#c792ff',
  '+': '#ffe08a', 'H': '#7dff9a', 'Y': '#c792ff', '*': '#ffd97a', '%': '#ffb199', '&': '#d8c9a3',
  '!': '#ff5f45', 'B': '#ff5f45',
};
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function mapHtml(state) {
  const region = state.world.regions[state.regionN - 1];
  const dark = region.hazard === 'dark' && !state.gear.has('lantern');
  const cells = region.grid.map(row => row.slice());
  const foeAt = new Map();
  for (const item of region.items) cells[item.y][item.x] = item.glyph;
  for (const foe of region.foes) {
    cells[foe.y][foe.x] = foe.glyph;
    foeAt.set(foe.x + ',' + foe.y, foe);
    if (foe.intent === 'windup' && foe.y > 0 && '. :^=>'.includes(cells[foe.y - 1][foe.x])) {
      cells[foe.y - 1][foe.x] = '!';
    }
  }
  cells[state.player.y][state.player.x] = '@';
  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let ch = cells[y][x];
      if (dark && Math.max(Math.abs(x - state.player.x), Math.abs(y - state.player.y)) > 2) ch = ' ';
      const foe = foeAt.get(x + ',' + y);
      let color = COLORS[ch] || '#e8e2d0';
      if (foe) color = foe.intent === 'windup' ? '#ff5f45' : '#ffb199';
      if ('RLCWK'.includes(ch) && region.items.some(i => i.x === x && i.y === y)) color = '#ffd97a';
      const bold = ch === '@' || ch === '!' || ch === 'B' ? ';font-weight:bold' : '';
      html += `<span style="color:${color}${bold}">${esc(ch)}</span>`;
    }
    html += '\n';
  }
  return html;
}

function panelHtml(state) {
  const world = state.world;
  const region = world.regions[state.regionN - 1];
  const gearLines = Object.entries(GEAR).map(([key, g]) => state.gear.has(key)
    ? `<div class="gear-on">[${g.glyph}] ${g.name} — ${g.gates}</div>`
    : `<div class="gear-off">[ ] ${g.name} — unfound (${g.gates})</div>`).join('');
  const foes = region.foes
    .slice().sort((a, b) => dist(a, state.player) - dist(b, state.player)).slice(0, 3)
    .map(f => `<div><b>${f.glyph}</b> ${f.name} ${f.hp}/${f.maxHp} HP · <span class="intent">${INTENT_TEXT[f.intent]}</span></div>`)
    .join('') || '<div class="dim">No beasts in sight.</div>';
  const choices = ABILITIES.map(a =>
    `<div><b>${a.key}</b> ${a.name} <span class="dim">(${a.cost} stam)</span> — ${a.text}</div>`).join('');
  return `
    <h2>THE PASS</h2>
    <div>Seed <b>${world.seed}</b> · Region <b>${region.n} of 9</b> — ${region.name}</div>
    <div>${world.phase === 'return'
      ? '<span class="warn">RETURN JOURNEY — the pass has changed: rockfall &amp;, flood ~, new snow =, beasts moved in.</span>'
      : 'Outbound — cross the pass to the Summit Shrine (region 9).'}</div>
    <div><span class="hp">HP ${Math.max(0, state.hp)}/${state.maxHp}</span> ·
         <span class="st">Stamina ${state.stamina}/${state.maxStamina}</span> ·
         Rations ${state.rations} · Turn ${state.turn}</div>
    <h2>QUEST (one per seed)</h2>
    <div class="quest">${world.quest.title}${world.questDone ? ' — DONE, get home to H!' : ''}</div>
    <div class="dim">${world.quest.verb}</div>
    <h2>THE TRUE CLUE</h2>
    <div class="clue">${esc(world.clue)}</div>
    <h2>GEAR FOUND IN THE PASS</h2>${gearLines}
    <h2>BEASTS HERE — INTENT TELEGRAPHED</h2>${foes}
    <h2>YOUR CHOICE THIS TURN</h2>
    <div class="choice">${choices}
    <div class="dim">or step aside / flee toward a + exit. [M] pass map · [?] help</div></div>`;
}

const MOUNTAIN = String.raw`        /\
       /  \      /\
      / /\ \    /  \   *
     / /  \ \  / /\ \
    /_/____\_\_\/____\___
   @  the trailhead H`;

export function overlayHtml(state) {
  const world = state.world;
  if (state.screen === 'title') return `
    <pre>${MOUNTAIN}</pre><h1>WHEN THE MOUNTAIN CALLS</h1>
    <div>An ASCII roguelike of one seeded pass: <b>nine connected regions</b>, one @ adventurer,
    keyboard turns, and exactly one quest per seed — recover a relic, break a curse, or drive out a beast.</div>
    <div>Seed <b>${world.seed}</b> · Quest: <span class="quest">${world.quest.title}</span></div>
    <div class="clue">${esc(world.clue)}</div>
    <div>Gear found in the pass gates its dangers. Beasts telegraph their intent (!);
    answer with terrain, a shove, a brace, a gear trick — or run. The way back is not the way you came.
    Death ends the run.</div>
    <div><b>Press Enter to climb.</b> Arrows/WASD move · 1 strike · 2 shove · 3 brace · 4 gear trick · R ration · M map</div>
    <div class="dim">ASCII art &amp; code: original, drawn for this game — no external assets.</div>`;
  if (state.screen === 'map') {
    const rows = [0, 1, 2].map(row => [0, 1, 2].map(col => {
      const r = world.regions.find(rg => rg.col === col && rg.row === row);
      const here = r.n === state.regionN ? ' @YOU' : '';
      const gear = r.items.filter(i => i.kind === 'gear').map(i => i.glyph).join('');
      return `[${r.n} ${r.name}${gear ? ' gear:' + gear : ''}${here}]`;
    }).join('  ')).join('\n');
    return `<h1>THE PASS — NINE REGIONS</h1><pre>${esc(rows)}</pre>
      <div>Seed <b>${world.seed}</b> · Quest: <span class="quest">${world.quest.title}</span></div>
      <div class="clue">${esc(world.clue)}</div>
      <div>Regions connect at the + exits (N/S/E/W). Region 1 holds the trailhead gate H;
      region 9, the Summit Shrine, holds the quest. ${world.phase === 'return'
        ? '<span class="warn">The pass has changed behind you: rockfall, flood, snow, new beasts.</span>' : ''}</div>
      <div><b>Press M or Enter to return to the trail.</b></div>`;
  }
  if (state.screen === 'end') {
    const won = state.outcome === 'win';
    return `<pre>${MOUNTAIN}</pre><h1>${won ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU'}</h1>
      <div>${won
        ? `Quest complete: <span class="quest">${world.quest.title}</span> — and you walked the changed pass home to the trailhead gate.`
        : `Death ends the run. ${esc(state.deathWhy || 'The pass was stronger.')} The quest — ${world.quest.title} — goes unfinished.`}</div>
      <div>Seed <b>${world.seed}</b> · reached region <b>${state.regionN} of 9</b> · ${state.turn} turns ·
      ${state.kills} beasts driven off · gear carried: ${[...state.gear].map(k => GEAR[k].name).join(', ') || 'none'} ·
      HP ${Math.max(0, state.hp)}/${state.maxHp}</div>
      <div><b>Press Enter for a new seed</b> (or reload with ?seed=N to retry this mountain).</div>
      <div class="dim">ASCII art &amp; code: original, drawn for this game — no external assets.</div>`;
  }
  return '';
}

export function createRenderer(els) {
  return {
    draw(state) {
      const region = state.world.regions[state.regionN - 1];
      els.banner.innerHTML = `WHEN THE MOUNTAIN CALLS <span class="sub">region ${region.n}/9 · ${region.name}` +
        `${state.world.phase === 'return' ? ' · <b style="color:#ff9d8a">THE PASS HAS CHANGED</b>' : ''}` +
        `${state.pendingShove ? ' · <b style="color:#ffd97a">SHOVE: choose a direction</b>' : ''}</span>`;
      els.map.innerHTML = mapHtml(state);
      els.panel.innerHTML = panelHtml(state);
      els.log.innerHTML = state.log.slice(-3)
        .map(l => `<div class="${l.kind}">${esc(l.text)}</div>`).join('');
      const card = overlayHtml(state);
      els.overlay.style.display = card ? 'flex' : 'none';
      if (card) els.card.innerHTML = card;
      els.status.textContent = state.log.length ? state.log[state.log.length - 1].text : '';
    },
  };
}
