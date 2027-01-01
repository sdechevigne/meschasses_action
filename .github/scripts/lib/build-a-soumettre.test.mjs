import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DECALAGE_BUILD, ETAPES_EXIGEES, buildASoumettre } from './build-a-soumettre.mjs';

const jobs = (controles, envoi) => [
  { name: 'build-and-deploy', steps: ETAPES_EXIGEES.map((name, i) => ({ name, conclusion: [controles, envoi][i] })) },
];

test('numéro du build d’un run de production envoyé', () => {
  assert.equal(buildASoumettre({ id: 1, run_number: 626 }, jobs('success', 'success')), 1026);
});

test('refuse un build de test, un envoi raté et un run sans fabrication', () => {
  assert.throws(() => buildASoumettre({ id: 1, run_number: 627 }, jobs('skipped', 'success')), /Contrôles mise en production/);
  assert.throws(() => buildASoumettre({ id: 1, run_number: 627 }, jobs('success', 'failure')), /Upload to TestFlight/);
  assert.throws(() => buildASoumettre({ id: 1, run_number: 627 }, []), /absente/);
});

test('étapes et décalage identiques à expo-ios-testflight.yml', () => {
  const yml = readFileSync(new URL('../../workflows/expo-ios-testflight.yml', import.meta.url), 'utf8');
  for (const nom of ETAPES_EXIGEES) assert.ok(yml.includes(`- name: ${nom}\n`), nom);
  assert.ok(yml.includes(`OFFSET: "${DECALAGE_BUILD}"`));
});
