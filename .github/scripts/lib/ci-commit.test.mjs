import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTROLE_MOBILE, etatControleMobile, verifierCiMobile } from './ci-commit.mjs';

const run = (conclusion, over = {}) => ({ name: CONTROLE_MOBILE, status: 'completed', conclusion, started_at: '2026-12-23T10:00:00Z', ...over });
const autre = (conclusion) => ({ name: 'Cloudflare Pages', status: 'completed', conclusion, started_at: '2026-12-23T10:00:00Z' });

/** Historique simulé : du plus récent au plus ancien, chaque entrée = les check-runs du commit. */
function historique(...commits) {
  const shas = commits.map((_, i) => `sha${i}`.padEnd(12, '0'));
  return {
    sha: shas[0],
    lireControles: async (sha) => commits[shas.indexOf(sha)],
    lireParent: async (sha) => shas[shas.indexOf(sha) + 1] ?? null,
  };
}

test('état du contrôle mobile : dernière exécution seulement, les autres contrôles ne comptent pas', () => {
  assert.equal(etatControleMobile([autre('failure')]), 'absent');
  assert.equal(etatControleMobile([run('success'), autre('failure')]), 'succes');
  assert.equal(etatControleMobile([run('failure')]), 'echec');
  assert.equal(etatControleMobile([run('cancelled')]), 'annule');
  assert.equal(etatControleMobile([run(null, { status: 'in_progress' })]), 'en_cours');
  const relance = [run('failure', { started_at: '2026-12-23T10:00:00Z' }), run('success', { started_at: '2026-12-23T11:00:00Z' })];
  assert.equal(etatControleMobile(relance), 'succes');
  assert.equal(etatControleMobile([...relance].reverse()), 'succes');
});

test('commit au contrôle mobile vert : accepté', async () => {
  const res = await verifierCiMobile(historique([run('success')]));
  assert.equal(res.ok, true);
  assert.equal(res.remontes, 0);
});

test('commit de doc posé sur un commit mobile vert : accepté en remontant', async () => {
  const res = await verifierCiMobile(historique([autre('success')], [], [run('success')]));
  assert.equal(res.ok, true);
  assert.equal(res.remontes, 2);
});

test('commit de doc posé sur un commit mobile rouge, en cours ou annulé : refusé', async () => {
  for (const [controle, motif] of [[run('failure'), /en échec/], [run(null, { status: 'queued' }), /pas fini/], [run('cancelled'), /annulé/]]) {
    const res = await verifierCiMobile(historique([autre('success')], [controle], [run('success')]));
    assert.equal(res.ok, false);
    assert.match(res.raison, motif);
  }
});

test('aucun contrôle mobile dans la profondeur lue, ou historique épuisé : refusé', async () => {
  const sans = await verifierCiMobile({ ...historique([], [], [], [run('success')]), profondeurMax: 3 });
  assert.equal(sans.ok, false);
  assert.match(sans.raison, /aucun contrôle/);
  assert.equal((await verifierCiMobile(historique([], []))).ok, false);
});
