import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createAscClient } from './asc.mjs';

const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const client = () => createAscClient({
  issuerId: 'i', keyId: 'k', pauseMs: 0, privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }),
});

function couper(t, fois) {
  let appels = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    appels += 1;
    if (appels <= fois) throw new TypeError('fetch failed');
    return new Response('{"data":[]}');
  });
  return () => appels;
}

test('une lecture coupée par le réseau est retentée une fois', async (t) => {
  const appels = couper(t, 1);
  assert.deepEqual(await client()('/apps'), { data: [] });
  assert.equal(appels(), 2);
});

test('une lecture coupée deux fois échoue', async (t) => {
  couper(t, 2);
  await assert.rejects(client()('/apps'), /fetch failed/);
});

test("une écriture coupée n'est jamais renvoyée", async (t) => {
  const appels = couper(t, 1);
  await assert.rejects(client()('/reviewSubmissions', { method: 'POST', body: '{}' }), /fetch failed/);
  assert.equal(appels(), 1);
});
