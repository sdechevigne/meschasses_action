// Lance un programme et attend sa fin SANS figer Node.
//
// Jamais `spawnSync` pour un envoi de plusieurs minutes entre deux requêtes : Node figé ne voit pas la connexion que
// le store ferme entre-temps, et la requête suivante échoue (« fetch failed », version retirée mais pas renvoyée,
// 2027-01-02).

import { spawn } from 'node:child_process';
import { once } from 'node:events';

/** @returns {Promise<number | null>} code de sortie (null : arrêté par un signal) */
export async function lancer(commande, args, options = {}) {
  const [code] = await once(spawn(commande, args, { stdio: 'inherit', ...options }), 'close');
  return code;
}
