// Entry point for the arcade bounty submission.
//
// Running this file stages the entry into an output directory: the playable
// game (everything under game/) and the screenshots are copied across, then
// dossier.json is produced for that staged copy with the vendored library in
// vendor/makefun-game.ts. The grader reads the game from the output
// directory and rebuilds the dossier itself, so what lands there has to be
// exactly what buildDossier derives from those staged files.
//
// The output directory is /output in the grading container; anywhere else,
// set MAKEFUN_OUTPUT_DIR to stand in for it, e.g.
//   MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts

import { cpSync, existsSync, mkdirSync, openSync, closeSync, readSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// Where this file lives is the repository root; game/ and screenshots/ sit beside it.
const repoDir = fileURLToPath(new URL('.', import.meta.url));
const stageDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer itself applies. text_max_bytes is the only one that
// changes the dossier's bytes; the rest exist so a local run refuses the same
// entries the scorer would refuse (too many or too large screenshots, too
// many files or bytes under game/, an over-long path).
const limits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Copy game/ and screenshots/ from the repository into the staging directory.
function stageEntry(): void {
  mkdirSync(stageDir, { recursive: true });
  cpSync(join(repoDir, 'game'), join(stageDir, 'game'), { recursive: true });
  const shotsOut = join(stageDir, 'screenshots');
  mkdirSync(shotsOut, { recursive: true });
  const shotsIn = join(repoDir, 'screenshots');
  if (existsSync(shotsIn)) cpSync(shotsIn, shotsOut, { recursive: true });
}

// A quick, independent pass over the staged entry that names anything the
// caps above would reject. buildDossier stops at the first problem it meets;
// this collects them all so one local run shows the whole list.
function collectProblems(): string[] {
  const complaints: string[] = [];
  const gameRoot = join(stageDir, 'game');

  let entryCount = 0;
  let byteTotal = 0;
  let sawIndex = false;
  const pending: string[] = [''];
  while (pending.length > 0) {
    const rel = pending.pop()!;
    const abs = rel === '' ? gameRoot : join(gameRoot, rel);
    let names: string[];
    try {
      names = readdirSync(abs);
    } catch {
      complaints.push(`game/${rel === '' ? '' : rel + '/'} cannot be listed`);
      continue;
    }
    for (const name of names) {
      const childRel = rel === '' ? name : `${rel}/${name}`;
      entryCount++;
      if (Buffer.byteLength(childRel, 'utf8') > (limits.game_path_max_bytes ?? 1000)) {
        complaints.push(`game/${childRel} has an over-long path`);
      }
      const info = statSync(join(gameRoot, childRel));
      if (info.isDirectory()) {
        pending.push(childRel);
      } else if (info.isFile()) {
        byteTotal += info.size;
        if (childRel === 'index.html') sawIndex = true;
      } else {
        complaints.push(`game/${childRel} is not a plain file or directory`);
      }
    }
  }
  if (entryCount > (limits.game_max_files ?? Infinity)) {
    complaints.push(`game/ holds ${entryCount} entries, over the ${limits.game_max_files} allowed`);
  }
  if (byteTotal > (limits.game_max_bytes ?? Infinity)) {
    complaints.push(`game/ files total ${byteTotal} bytes, over the ${limits.game_max_bytes} allowed`);
  }
  if (!sawIndex) complaints.push('game/index.html is missing');

  const shotsDir = join(stageDir, 'screenshots');
  const shotCap = limits.screenshots?.max ?? 8;
  const shotByteCap = limits.screenshots?.max_bytes ?? Infinity;
  let shotNames: string[] = [];
  try {
    shotNames = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
  } catch {
    complaints.push('screenshots/ cannot be listed');
  }
  if (shotNames.length === 0) complaints.push('screenshots/ holds no image');
  if (shotNames.length > shotCap) {
    complaints.push(`screenshots/ holds ${shotNames.length} files, over the ${shotCap} allowed`);
  }
  for (const name of shotNames) {
    const filePath = join(shotsDir, name);
    const size = statSync(filePath).size;
    if (size > shotByteCap) complaints.push(`screenshots/${name} is ${size} bytes, over the ${shotByteCap} allowed`);
    const head = Buffer.alloc(8);
    const fd = openSync(filePath, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) complaints.push(`screenshots/${name} is neither PNG nor JPEG`);
  }
  return complaints;
}

function main(): void {
  stageEntry();
  try {
    const dossierBytes = buildDossier(stageDir, limits);
    writeFileSync(join(stageDir, 'dossier.json'), dossierBytes);
  } catch (failure) {
    if (!(failure instanceof DossierError)) throw failure;
    const problems = collectProblems();
    if (problems.length > 0) {
      console.error(`dossier.json not written; ${problems.length} problem(s) found:`);
      for (const line of problems) console.error(`  - ${line}`);
    }
    console.error(`buildDossier said: ${failure.message}`);
    process.exitCode = 1;
  }
}

main();
