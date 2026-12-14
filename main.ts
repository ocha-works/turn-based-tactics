// main.ts — hands Emberfall Tactics in: copies game/ and screenshots/ from
// this repository to the output directory and writes dossier.json with the
// kit's buildDossier. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output. Node 22 standard library only; both runs write identical bytes.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = import.meta.dirname;
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Pre-flight checks mirroring the gate's caps, so a broken hand-in fails
// here with a clear message instead of at the scorer: the game entry page
// must exist, and screenshots/ must hold 3–4 images of at most 256 KiB.
function checkHandIn(): void {
  if (!existsSync(join(repoDir, 'game', 'index.html')))
    throw new Error('game/index.html is missing');
  const shots = readdirSync(join(repoDir, 'screenshots'))
    .filter(name => /\.(png|jpe?g)$/i.test(name) && !name.startsWith('.'))
    .sort();
  if (shots.length < 3 || shots.length > 4)
    throw new Error(`screenshots/ must hold 3 or 4 images, found ${shots.length}`);
  for (const name of shots) {
    const bytes = statSync(join(repoDir, 'screenshots', name)).size;
    if (bytes > 262144) throw new Error(`screenshots/${name} is ${bytes} bytes, over the 256 KiB cap`);
  }
  console.log(`hand-in check: game/index.html present, ${shots.length} screenshots within caps`);
}
checkHandIn();

mkdirSync(outDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(repoDir, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`dossier.json written (${dossier.length} bytes) to ${outDir}`);
