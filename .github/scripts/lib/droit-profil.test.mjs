import assert from 'node:assert/strict';
import { test } from 'node:test';
import { etatDuDroit, lireEtatDuDroit } from './droit-profil.mjs';

const DROIT = 'com.apple.developer.carplay-driving-task';
const profil = (profileState, droits = [], profileType = 'IOS_APP_STORE') => ({
  attributes: {
    profileState,
    profileType,
    profileContent: Buffer.from(`\x30\x82<plist>${droits.map((d) => `<key>${d}</key><true/>`).join('')}</plist>`, 'latin1').toString('base64'),
  },
});

test('profil actif avec le droit : présent', () => {
  assert.equal(etatDuDroit([profil('ACTIVE', [DROIT])], DROIT), 'present');
});

test('profil invalidé par une activation récente : EAS le refera', () => {
  assert.equal(etatDuDroit([profil('INVALID')], DROIT), 'a-refaire');
});

test('profil actif sans le droit : jamais activé', () => {
  assert.equal(etatDuDroit([profil('ACTIVE', ['aps-environment'])], DROIT), 'absent');
  assert.equal(etatDuDroit([profil('ACTIVE', [`${DROIT}-autre`])], DROIT), 'absent');
});

test('les profils de développement ne comptent pas', () => {
  assert.equal(etatDuDroit([profil('ACTIVE', [DROIT], 'IOS_APP_DEVELOPMENT'), profil('ACTIVE')], DROIT), 'absent');
});

test('lecture : bundle exact, aucune écriture', async () => {
  const appels = [];
  const asc = async (methode, chemin) => {
    appels.push(methode);
    if (chemin.includes('/profiles')) return { data: chemin.includes('/B/') ? [profil('ACTIVE', [DROIT])] : [] };
    return { data: [{ id: 'A', attributes: { identifier: 'com.x.widget' } }, { id: 'B', attributes: { identifier: 'com.x' } }] };
  };
  assert.equal(await lireEtatDuDroit(asc, 'com.x', DROIT), 'present');
  assert.deepEqual(appels, ['GET', 'GET']);
  await assert.rejects(lireEtatDuDroit(asc, 'com.y', DROIT), /introuvable/);
});
