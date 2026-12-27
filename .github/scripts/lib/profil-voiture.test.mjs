import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { controlerVoiture } from './profil-voiture.mjs';

const jamais = { publieDepuis: null, retrait: null };
const publie = { publieDepuis: '5.2.1', retrait: null };
const retire = { publieDepuis: '5.2.1', retrait: { version: '5.3.0', motif: 'Écran noir signalé en voiture' } };
const cas = (profil, voiture, version = '5.3.0') => controlerVoiture({ profil, voiture, version });

test('jamais publié, case décochée : sortie normale', () => assert.equal(cas(jamais, false).ok, true));

test('première publication sans l’écrire au profil : refusée, sinon la sortie suivante pourrait l’oublier', () => {
  const r = cas(jamais, true);
  assert.equal(r.ok, false);
  assert.match(r.message, /publieDepuis/);
});

test('première publication écrite au profil', () => assert.equal(cas({ publieDepuis: '5.3.0', retrait: null }, true).ok, true));

test('publié, case cochée', () => assert.equal(cas(publie, true).ok, true));

test('publié, case oubliée ou décochée : refusé', () => {
  const r = cas(publie, false);
  assert.equal(r.ok, false);
  assert.match(r.message, /5\.2\.1/);
});

test('version plus ancienne que la première publication : profil incohérent', () => assert.equal(cas(publie, true, '5.2.0').ok, false));

test('retrait volontaire : accepté pour sa version, motif rappelé', () => {
  const r = cas(retire, false);
  assert.equal(r.ok, true);
  assert.match(r.message, /Écran noir/);
});

test('retrait écrit pour une autre version : ne vaut plus', () => assert.equal(cas(retire, false, '5.3.1').ok, false));

test('retrait écrit mais case cochée : contradiction refusée', () => assert.equal(cas(retire, true).ok, false));

test('retrait sans motif, ou profil mal écrit : refusé', () => {
  assert.equal(cas({ publieDepuis: '5.2.1', retrait: { version: '5.3.0', motif: ' ' } }, false).ok, false);
  for (const p of [null, {}, { publieDepuis: 'oui', retrait: null }, { publieDepuis: null }, { publieDepuis: null, retrait: { version: '5.3.0', motif: 'Retrait sans publication' } }]) {
    assert.equal(cas(p, false).ok, false);
  }
});

test('nouveautés qui annoncent CarPlay ou Siri, absents de la sortie : refusé', () => {
  const nouveautes = '- CarPlay (iPhone) : lieux du jour.';
  assert.equal(controlerVoiture({ profil: jamais, voiture: false, version: '5.3.0', nouveautes }).ok, false);
  assert.equal(controlerVoiture({ profil: retire, voiture: false, version: '5.3.0', nouveautes }).ok, false);
  assert.equal(controlerVoiture({ profil: publie, voiture: true, version: '5.3.0', nouveautes }).ok, true);
});

test('comparaison par nombre : 5.10.0 suit 5.2.1', () => assert.equal(cas(publie, true, '5.10.0').ok, true));

test('le profil du dépôt est lisible', () => {
  const profil = JSON.parse(readFileSync(new URL('../../profils/voiture-ios.json', import.meta.url), 'utf8'));
  const version = profil.publieDepuis ?? '5.2.1';
  assert.equal(controlerVoiture({ profil, voiture: profil.publieDepuis !== null, version }).ok, true);
});

const lire = (nom) => readFileSync(new URL(`../../workflows/${nom}`, import.meta.url), 'utf8');

test('sortie groupée : contrôle AVANT de lancer iOS ou Android, case décochée par défaut', () => {
  const y = lire('mise-en-production.yml');
  assert.match(y, /needs: \[controler-visuels, controler-voiture\]/);
  assert.match(y, /needs\.controler-voiture\.result == 'success'/);
  assert.match(y, /voiture_ios:\n(?: {8}.*\n)*? {8}default: false/);
});

test('sortie iOS lancée seule : même contrôle, avant le build', () => {
  const y = lire('expo-ios-testflight.yml');
  const controle = y.indexOf('verifier-profil-voiture.mjs');
  assert.ok(controle > 0 && controle < y.indexOf('Setup pnpm'));
});

test('Android : la voiture reste refusée hors piste de test', () => {
  assert.match(lire('expo-android-play.yml'), /if: inputs\.voiture == true && inputs\.destination != 'test'/);
  assert.doesNotMatch(lire('mise-en-production.yml'), /expo-android-play\.yml[^\n]*voiture/);
});

test('un refus arrête bien l’étape : pipefail avant le « | tee »', () => {
  for (const nom of ['mise-en-production.yml', 'expo-ios-testflight.yml']) {
    assert.match(lire(nom), /set -euo pipefail\n\s+node ci\/\.github\/scripts\/verifier-profil-voiture\.mjs/);
  }
});
