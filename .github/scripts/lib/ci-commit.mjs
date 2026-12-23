// État de la CI mobile du monorepo sur le commit qui part en production (voir verifier-mise-en-prod.mjs).
// Le plan GitHub du monorepo ne bloque aucune fusion : rien d'autre n'empêche de publier un commit
// dont le contrôle mobile est rouge ou n'a pas fini.

/** Contrôle qui vérifie le code mobile (job de `mobile-ci.yml` : lint, typage, tests, config native). */
export const CONTROLE_MOBILE = 'Mobile Lint & Type-check';

/** Nombre de commits remontés avant de renoncer. `mobile-ci` tourne sur tout ce qui touche l'app, core ou le lockfile. */
export const PROFONDEUR_MAX = 50;

const ECHECS = new Set(['failure', 'timed_out', 'action_required', 'startup_failure']);

/**
 * État du contrôle mobile parmi les contrôles (check-runs GitHub) d'un commit :
 * `succes`, `echec`, `en_cours`, `annule` ou `absent`. Un contrôle relancé apparaît plusieurs fois :
 * seule sa dernière exécution compte.
 */
export function etatControleMobile(checkRuns) {
  let dernier = null;
  for (const run of checkRuns) {
    if (run.name !== CONTROLE_MOBILE) continue;
    if (!dernier || String(run.started_at ?? '') >= String(dernier.started_at ?? '')) dernier = run;
  }
  if (!dernier) return 'absent';
  if (dernier.status !== 'completed') return 'en_cours';
  if (dernier.conclusion === 'success') return 'succes';
  if (ECHECS.has(dernier.conclusion)) return 'echec';
  // cancelled, stale, skipped, neutral : le code n'a pas été vérifié sur ce commit.
  return 'annule';
}

/**
 * Remonte l'historique (premier parent) depuis `sha` jusqu'au dernier commit qui porte le contrôle mobile.
 * - `absent` : le commit ne touchait pas à l'app (filtre de chemins de `mobile-ci`), on regarde son parent.
 *   Sans cela, un simple commit de doc posé après un commit mobile rouge ferait passer la production.
 * - `succes` : ce commit et tous ceux remontés sont sûrs → accepté.
 * - `echec`, `en_cours`, `annule` : refus. Un contrôle annulé (rafale de push) n'a rien vérifié : le
 *   relancer sur ce commit, ou publier depuis un commit plus récent dont le contrôle est vert.
 * `lireControles(sha)` rend les check-runs, `lireParent(sha)` le SHA du premier parent (ou null).
 */
export async function verifierCiMobile({ sha, lireControles, lireParent, profondeurMax = PROFONDEUR_MAX }) {
  let courant = sha;
  for (let i = 0; i < profondeurMax && courant; i += 1) {
    const etat = etatControleMobile(await lireControles(courant));
    const court = courant.slice(0, 9);
    if (etat === 'succes') return { ok: true, sha: courant, remontes: i };
    if (etat === 'echec') return { ok: false, sha: courant, raison: `le contrôle « ${CONTROLE_MOBILE} » est en échec sur ${court}` };
    if (etat === 'en_cours') return { ok: false, sha: courant, raison: `le contrôle « ${CONTROLE_MOBILE} » n'a pas fini sur ${court} : attendre sa fin` };
    if (etat === 'annule') return { ok: false, sha: courant, raison: `le contrôle « ${CONTROLE_MOBILE} » a été annulé sur ${court} : le relancer, ou publier un commit plus récent au contrôle vert` };
    courant = await lireParent(courant);
  }
  return { ok: false, sha: null, raison: `aucun contrôle « ${CONTROLE_MOBILE} » trouvé sur les ${profondeurMax} derniers commits` };
}
