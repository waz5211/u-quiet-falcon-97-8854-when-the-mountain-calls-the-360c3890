// shots.js — ?shot=cover|map|return|end stages a real mid-run state (same
// world, same rules, same renderer) so screenshots show the game itself:
// an ordinary encounter with a telegraphed choice, the nine-region pass map
// with quest and clue, the changed pass on the return, and the run's end.
import { changePass, W, H } from './world.js';

function place(state, regionN, x, y) {
  state.regionN = regionN;
  state.player = { x, y };
  state.screen = 'play';
}

function giveGear(state, keys) { keys.forEach(k => state.gear.add(k)); }

function stageEncounter(state) {
  const region = state.world.regions[4]; // region 5, the heart of the pass
  place(state, 5, 14, 9);
  giveGear(state, ['rope', 'lantern', 'charm']);
  state.hp = 13; state.stamina = 4; state.rations = 2; state.turn = 87; state.kills = 4;
  // Bad ground around the fight, so a shove is a real option, not flavour.
  const ground = [[17, 9, ':'], [18, 9, '='], [17, 8, ':'], [12, 12, '>'], [13, 12, '>'],
                  [11, 6, 'x'], [12, 6, 'x'], [20, 13, '~'], [21, 13, '~'], [20, 14, '~']];
  for (const [x, y, t] of ground) region.grid[y][x] = t;
  region.foes = [
    { glyph: 'w', name: 'grey wolf', hp: 4, maxHp: 6, dmg: 2, style: 'lunge',
      intent: 'windup', stunned: 0, x: 16, y: 9, id: 'shot-wolf' },
    { glyph: 'a', name: 'stone ape', hp: 8, maxHp: 10, dmg: 3, style: 'guard',
      intent: 'guard', stunned: 0, x: 13, y: 7, id: 'shot-ape' },
    { glyph: 'r', name: 'storm raven', hp: 4, maxHp: 4, dmg: 1, style: 'snatch',
      intent: 'stalk', stunned: 0, x: 19, y: 5, id: 'shot-raven' },
  ];
  state.log = [
    { text: 'The grey wolf winds up (!): its lunge lands NEXT turn for 3.', kind: 'bad' },
    { text: 'Choice: [2] shove it east onto scree+ice, [3] brace, [4] lantern flare, or step out of the line.', kind: 'good' },
  ];
}

export function stageShot(name, state) {
  if (name === 'map') {
    stageEncounter(state);
    state.screen = 'map';
    return;
  }
  if (name === 'return') {
    giveGear(state, ['rope', 'lantern', 'charm', 'crampons', 'cloak']);
    state.world.questDone = true;
    changePass(state.world);
    place(state, 4, Math.floor(W / 2), Math.floor(H / 2));
    state.hp = 11; state.stamina = 5; state.turn = 163; state.kills = 8;
    const region = state.world.regions[3];
    region.foes.slice(0, 2).forEach((foe, i) => {
      foe.x = state.player.x + 3 + i * 2; foe.y = state.player.y - 1 + i;
      foe.intent = i === 0 ? 'windup' : 'stalk';
    });
    state.log = [
      { text: 'ROCKFALL & blocks the old path; flood ~ and new snow = where you walked dry.', kind: 'bad' },
      { text: 'Quest done — now survive the changed pass home to the trailhead gate H (region 1).', kind: 'good' },
    ];
    return;
  }
  if (name === 'end') {
    giveGear(state, ['rope', 'lantern', 'charm', 'crampons', 'cloak']);
    state.world.questDone = true;
    state.world.phase = 'return';
    place(state, 1, Math.floor(W / 2), H - 2);
    state.hp = 9; state.turn = 214; state.kills = 11; state.rations = 0;
    state.over = true; state.outcome = 'win'; state.screen = 'end';
    state.log = [{ text: 'Home. The mountain lets you go.', kind: 'good' }];
    return;
  }
  stageEncounter(state); // cover: the ordinary encounter, choice on screen
}
