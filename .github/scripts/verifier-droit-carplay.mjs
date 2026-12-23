#!/usr/bin/env node
// Échoue tout de suite si le droit CarPlay n'est pas activé sur l'App ID, plutôt qu'à la signature. Lecture seule.
// Env : APPSTORE_API_KEY_ID, APPSTORE_ISSUER_ID, APPSTORE_API_PRIVATE_KEY_PATH.
import { createClients, readAscPrivateKey } from './lib/prime-ios-credentials.mjs';
import { lireEtatDuDroit } from './lib/droit-profil.mjs';

const BUNDLE = 'com.meschasses';
const DROIT = 'com.apple.developer.carplay-driving-task';

const { asc } = createClients({
  ascKeyId: process.env.APPSTORE_API_KEY_ID,
  ascIssuerId: process.env.APPSTORE_ISSUER_ID,
  ascPem: readAscPrivateKey(),
});

const etat = await lireEtatDuDroit(asc, BUNDLE, DROIT);
if (etat === 'absent') {
  console.log(`::error::Droit ${DROIT} non activé sur ${BUNDLE} : Certificates, Identifiers & Profiles > Identifiers > ${BUNDLE} > Capabilities.`);
  process.exit(1);
}
console.log(etat === 'present' ? 'Droit CarPlay présent dans le profil actif.' : 'Profil à refaire (App ID modifié) : EAS le refera pendant ce build.');
