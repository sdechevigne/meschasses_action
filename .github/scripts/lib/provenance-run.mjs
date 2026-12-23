// Règles de provenance d'un run dont on réutilise les artifacts (voir verifier-provenance-run.mjs).

export function controlerRun(run, { repo, workflows, branche, exigerSucces }) {
  const ecarts = [];
  if (run.repository?.full_name !== repo || run.head_repository?.full_name !== repo) {
    ecarts.push(`ne vient pas de ${repo}`);
  }
  if (run.event !== 'workflow_dispatch') {
    ecarts.push(`déclenché par « ${run.event} » (lancement manuel attendu)`);
  }
  const fichier = String(run.path || '').split('@')[0];
  if (!workflows.some((w) => fichier === `.github/workflows/${w}`)) {
    ecarts.push(`workflow « ${fichier} » (attendu : ${workflows.join(', ')})`);
  }
  if (branche && run.head_branch !== branche) {
    ecarts.push(`branche « ${run.head_branch} » (attendue : ${branche})`);
  }
  if (exigerSucces && run.conclusion !== 'success') {
    ecarts.push(`conclusion « ${run.conclusion ?? run.status} » (succès attendu)`);
  }
  return ecarts;
}

export function lireIds(brut) {
  return String(brut || '').split(/[\s,]+/).filter(Boolean);
}
