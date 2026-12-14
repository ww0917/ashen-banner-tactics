// Ashen Banner — hand-in program.
//
// The game is the static site in game/ beside this file: a turn-based
// tactics battle (grid, terrain, five banner units against the Ashen host)
// in plain HTML, CSS and JavaScript that plays offline in a desktop
// browser with no network requests. This program hands it in: it copies
// game/ and screenshots/ into the output directory and writes dossier.json
// there with the vendored make.fun library in vendor/.
//
// Try it locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game:   node serve.ts   (then open http://localhost:8080)
// The first screenshot by name (1-battle.jpg) is the cover image.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fail fast with a readable message if a needed folder is missing, instead
// of surfacing later as a vague dossier refusal.
for (const name of ['game', 'screenshots'] as const) {
  const folder = join(here, name);
  if (!existsSync(folder) || !lstatSync(folder).isDirectory()) {
    throw new Error(`Ashen Banner hand-in: ${name}/ is missing beside main.ts (expected at ${folder}).`);
  }
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const countFiles = (rel: string): number =>
  readdirSync(join(out, rel), { recursive: true }).map(String).length;
const gameFiles = countFiles('game');
const shotFiles = countFiles('screenshots');
if (gameFiles === 0) throw new Error('Ashen Banner hand-in: game/ copied but holds no files.');
if (shotFiles === 0) throw new Error('Ashen Banner hand-in: screenshots/ copied but holds no images.');
console.log(`Ashen Banner hand-in: wrote ${gameFiles} game file(s) and ${shotFiles} screenshot(s) to ${out}.`);

// The scorer's caps: at most 4 screenshots of 256 KiB, a bounded game tree,
// and a dossier text budget the library shapes the summary to fit.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Ashen Banner hand-in: dossier.json written.');
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Ashen Banner hand-in: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
