// Écrit `build_number` dans GITHUB_OUTPUT pour le run iOS cité (RUN_IOS), provenance déjà vérifiée.
// Entrées (env) : RUN_IOS, GH_TOKEN, GITHUB_REPOSITORY, GITHUB_OUTPUT.

import { appendFileSync } from 'node:fs';
import { buildASoumettre } from './lib/build-a-soumettre.mjs';

const { RUN_IOS, GH_TOKEN, GITHUB_REPOSITORY, GITHUB_OUTPUT } = process.env;

async function lire(chemin) {
  const res = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/runs/${chemin}`, {
    headers: { Authorization: `Bearer ${GH_TOKEN}`, Accept: 'application/vnd.github+json' },
  });
  if (!res.ok) throw new Error(`Run ${RUN_IOS} illisible (HTTP ${res.status}).`);
  return res.json();
}

try {
  if (!/^[0-9]+$/.test(RUN_IOS || '')) throw new Error('RUN_IOS : id de run attendu.');
  const build = buildASoumettre(await lire(RUN_IOS), (await lire(`${RUN_IOS}/jobs?per_page=100`)).jobs || []);
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `build_number=${build}\n`);
  console.log(`Build à soumettre : ${build}.`);
} catch (e) {
  console.error(`::error::${e.message}`);
  process.exit(1);
}
