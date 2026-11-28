// main.ts — hands this entry in. The game itself is plain static files under
// game/ (index.html + ES modules, no build step, no network); the screenshots
// live under screenshots/. This program copies both trees into the output
// directory and writes dossier.json there with the vendored make.fun library,
// exactly the summary the gate rebuilds and compares byte for byte.
// Run it locally with:  MAKEFUN_OUTPUT_DIR=out node main.ts
// (Node 22, standard library only. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output.) Run it from this directory so the relative
// game/ and screenshots/ trees beside this file are the ones handed in.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes; the
// other caps refuse an entry the scorer would refuse (more than 4 screenshots
// or one over 256 KiB; more than 993 files in game/ or 48 MiB of game files
// in all; game/ counts beside /output's own 1000-entry cap alongside
// screenshots/ and dossier.json, so leave them room).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
console.log(`handed in ${out}: game/ + screenshots/ + dossier.json`);
console.log('game: The Great Farmyard Dash — turkey escape, 4 stages, farmer chase AI');
