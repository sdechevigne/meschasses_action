import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controlerRun, lireIds } from './provenance-run.mjs';

const repo = 'proprio/depot';
const regles = { repo, workflows: ['visuels.yml'], branche: 'main', exigerSucces: true };
const bon = {
  repository: { full_name: repo },
  head_repository: { full_name: repo },
  event: 'workflow_dispatch',
  path: '.github/workflows/visuels.yml',
  head_branch: 'main',
  status: 'completed',
  conclusion: 'success',
};

test('run attendu : aucun écart', () => {
  assert.deepEqual(controlerRun(bon, regles), []);
});

test('pull request venue d\'un fork : refusée', () => {
  const ecarts = controlerRun({ ...bon, event: 'pull_request', head_repository: { full_name: 'autre/depot' } }, regles);
  assert.equal(ecarts.length, 2);
});

test('autre workflow, autre branche, run en échec : chacun refusé', () => {
  assert.equal(controlerRun({ ...bon, path: '.github/workflows/autre.yml' }, regles).length, 1);
  assert.equal(controlerRun({ ...bon, path: 'ailleurs/visuels.yml' }, regles).length, 1);
  assert.equal(controlerRun({ ...bon, head_branch: 'essai' }, regles).length, 1);
  assert.equal(controlerRun({ ...bon, conclusion: 'failure' }, regles).length, 1);
});

test('branche et succès facultatifs', () => {
  const souple = { repo, workflows: ['a.yml', 'visuels.yml'], branche: '', exigerSucces: false };
  assert.deepEqual(controlerRun({ ...bon, head_branch: 'essai', conclusion: null, status: 'in_progress' }, souple), []);
});

test('lireIds : virgules, espaces, vides', () => {
  assert.deepEqual(lireIds(' 12, 34,,56 '), ['12', '34', '56']);
  assert.deepEqual(lireIds(''), []);
  assert.deepEqual(lireIds(undefined), []);
});
