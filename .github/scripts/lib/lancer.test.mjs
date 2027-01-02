import test from 'node:test';
import assert from 'node:assert/strict';
import { lancer } from './lancer.mjs';

test('rend le code de sortie sans figer Node', async () => {
  let battements = 0;
  const minuteur = setInterval(() => { battements += 1; }, 10);
  const code = await lancer(process.execPath, ['-e', 'setTimeout(() => process.exit(3), 200)']);
  clearInterval(minuteur);
  assert.equal(code, 3);
  assert.ok(battements > 3);
});

test('un programme introuvable est une erreur', async () => {
  await assert.rejects(lancer('/programme/absent', []), /ENOENT/);
});
