// Provenance d'un run dont on s'apprête à réutiliser les artifacts.
//
// Repo PUBLIC : une pull request venue d'un fork tourne dans CE dépôt et peut y déposer un
// artifact portant n'importe quel nom (`visuels-fr`, `app-simulateur`…). Un id de run saisi à la
// main ne prouve donc rien. Avant tout téléchargement, on exige que le run :
//   - appartienne à ce dépôt (pas à un fork) ;
//   - ait été lancé à la main (`workflow_dispatch`, impossible depuis un fork) ;
//   - vienne d'un des workflows attendus ;
//   - et, si demandé, tourne sur la branche par défaut et ait réussi.
//
// Entrées (env) :
//   RUN_IDS             id(s) de run, séparés par « , » ou des espaces (vide = rien à contrôler)
//   WORKFLOWS_ATTENDUS  fichiers de workflow admis, séparés par « , » (ex. visuels.yml)
//   BRANCHE_EXIGEE      branche imposée au run (vide = toute branche de ce dépôt)
//   EXIGER_SUCCES       "1" = le run doit être terminé en succès
//   GH_TOKEN, GITHUB_REPOSITORY

import { controlerRun, lireIds } from './lib/provenance-run.mjs';

async function main() {
  const ids = lireIds(process.env.RUN_IDS);
  if (!ids.length) {
    console.log('Aucun run à contrôler.');
    return;
  }
  const repo = process.env.GITHUB_REPOSITORY;
  const token = process.env.GH_TOKEN;
  const workflows = lireIds(process.env.WORKFLOWS_ATTENDUS);
  if (!repo || !token || !workflows.length) {
    throw new Error('GITHUB_REPOSITORY, GH_TOKEN et WORKFLOWS_ATTENDUS sont requis.');
  }
  const regles = {
    repo,
    workflows,
    branche: (process.env.BRANCHE_EXIGEE || '').trim(),
    exigerSucces: process.env.EXIGER_SUCCES === '1',
  };
  let refus = 0;
  for (const id of ids) {
    if (!/^[0-9]+$/.test(id)) {
      console.error(`::error::Id de run invalide « ${id} » (nombre attendu).`);
      refus++;
      continue;
    }
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/runs/${id}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) {
      console.error(`::error::Run ${id} illisible (HTTP ${res.status}).`);
      refus++;
      continue;
    }
    const ecarts = controlerRun(await res.json(), regles);
    if (ecarts.length) {
      console.error(`::error::Run ${id} refusé : ${ecarts.join(' ; ')}.`);
      refus++;
    } else {
      console.log(`Run ${id} : provenance vérifiée.`);
    }
  }
  if (refus) process.exit(1);
}

main().catch((e) => {
  console.error(`::error::${e.message}`);
  process.exit(1);
});
