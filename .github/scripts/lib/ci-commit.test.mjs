import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTROLE_MOBILE, controlerCi } from './ci-commit.mjs';

const run = (name, conclusion, over = {}) => ({ name, status: 'completed', conclusion, started_at: '2026-12-23T10:00:00Z', ...over });

test('tout vert, contrôle mobile compris : rien à dire', () => {
  assert.deepEqual(controlerCi([run(CONTROLE_MOBILE, 'success'), run('Type-check & Build', 'success'), run('Auto', 'skipped')]), { ecarts: [], avertissements: [] });
});

test('un contrôle en échec, annulé ou en cours refuse la mise en production', () => {
  const { ecarts } = controlerCi([
    run(CONTROLE_MOBILE, 'failure'),
    run('Type-check & Build', 'cancelled'),
    run('Garde-fous i18n', null, { status: 'in_progress' }),
  ]);
  assert.equal(ecarts.length, 3);
  assert.match(ecarts[0], /Mobile Lint & Type-check.*failure/);
  assert.match(ecarts[2], /n'a pas fini/);
});

test('contrôle relancé : seule la dernière exécution compte', () => {
  const relance = [run(CONTROLE_MOBILE, 'failure', { started_at: '2026-12-23T10:00:00Z' }), run(CONTROLE_MOBILE, 'success', { started_at: '2026-12-23T11:00:00Z' })];
  assert.deepEqual(controlerCi(relance).ecarts, []);
  assert.equal(controlerCi([...relance].reverse()).ecarts.length, 0);
});

test('commit sans contrôle mobile : averti, pas refusé', () => {
  const { ecarts, avertissements } = controlerCi([run('Type-check & Build', 'success')]);
  assert.deepEqual(ecarts, []);
  assert.equal(avertissements.length, 1);
  assert.deepEqual(controlerCi([]).ecarts, []);
});
