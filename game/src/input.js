// input.js — keyboard turns: arrows / WASD / vi-keys to move (bump = strike),
// 1-4 abilities, R ration, M pass map, Enter to start / restart.

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
};

export function createInput(onAction) {
  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (MOVES[key]) { event.preventDefault(); onAction({ type: 'move', dx: MOVES[key][0], dy: MOVES[key][1] }); }
    else if (key === 'Enter' || key === ' ') { event.preventDefault(); onAction({ type: 'confirm' }); }
    else if (key === '1') onAction({ type: 'strike' });
    else if (key === '2') onAction({ type: 'shove-arm' });
    else if (key === '3' || key === '.') onAction({ type: 'brace' });
    else if (key === '4') onAction({ type: 'trick' });
    else if (key === 'r' || key === 'R') onAction({ type: 'ration' });
    else if (key === 'm' || key === 'M') onAction({ type: 'map' });
    else if (key === '?') onAction({ type: 'help' });
    else if (key === 'Escape') onAction({ type: 'confirm' });
  });
}
