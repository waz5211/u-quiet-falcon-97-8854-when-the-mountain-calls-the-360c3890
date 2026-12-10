// Hand-in entrypoint for this game entry.
//
// The finished game lives in game/ and its preview images in
// screenshots/, both next to this file. Running the program copies
// those two folders into the output directory and then writes a
// dossier.json describing them, using the vendored dossier builder.
//
// Local run:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// When MAKEFUN_OUTPUT_DIR is not set, output goes to /output,
// which is where the scoring environment expects to find it.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = import.meta.dirname;
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Size limits handed to the dossier builder. These numbers decide
// how much text, how many screenshots, and how large a game bundle
// the dossier is allowed to describe, so keep them as given.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

try {
  mkdirSync(outDir, { recursive: true });
  copyTree(join(here, 'game'), join(outDir, 'game'));

  const shotsFrom = join(here, 'screenshots');
  if (existsSync(shotsFrom)) {
    copyTree(shotsFrom, join(outDir, 'screenshots'));
  }

  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`hand-in ready in ${outDir} (game, screenshots, dossier.json)`);
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`hand-in failed: ${message}`);
  process.exitCode = 1;
}
