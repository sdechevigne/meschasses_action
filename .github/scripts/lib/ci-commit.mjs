// État de la CI du monorepo sur le commit qui part en production (voir verifier-mise-en-prod.mjs).
// Le plan GitHub du monorepo ne bloque aucune fusion : rien d'autre n'empêche de publier un commit
// dont les contrôles sont rouges ou n'ont pas fini.

/** Contrôle sans lequel le code mobile n'a pas été vérifié (job de `mobile-ci.yml`). */
export const CONTROLE_MOBILE = 'Mobile Lint & Type-check';

const ECHECS = new Set(['failure', 'timed_out', 'cancelled', 'action_required', 'startup_failure', 'stale']);

/**
 * Lit les contrôles (check-runs GitHub) d'un commit.
 * - `ecarts` : raisons de REFUSER la mise en production (contrôle en échec, annulé ou encore en cours).
 * - `avertissements` : à dire sans bloquer (aucun contrôle mobile sur ce commit : il ne touchait pas à l'app).
 * Un même contrôle relancé apparaît plusieurs fois : seule sa dernière exécution compte.
 */
export function controlerCi(checkRuns) {
  const derniers = new Map();
  for (const run of checkRuns) {
    const vu = derniers.get(run.name);
    if (!vu || String(run.started_at ?? '') >= String(vu.started_at ?? '')) derniers.set(run.name, run);
  }
  const ecarts = [];
  for (const run of derniers.values()) {
    if (run.status !== 'completed') ecarts.push(`« ${run.name} » n'a pas fini (${run.status})`);
    else if (ECHECS.has(run.conclusion)) ecarts.push(`« ${run.name} » : ${run.conclusion}`);
  }
  const avertissements = [];
  if (derniers.get(CONTROLE_MOBILE)?.conclusion !== 'success' && !ecarts.some((e) => e.includes(CONTROLE_MOBILE))) {
    avertissements.push(`aucun contrôle « ${CONTROLE_MOBILE} » réussi sur ce commit (il ne touchait pas à l'app mobile ?)`);
  }
  return { ecarts, avertissements };
}
