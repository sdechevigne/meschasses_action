// Envoie une version de TEST avec Android Auto sur la piste interne, et nulle part ailleurs.
//
// Pourquoi pas `eas submit`, comme les autres versions de test : la version doit porter un nom qui empêche de la
// promouvoir par erreur. En test ouvert et en production, la revue voiture de Google bloque TOUTE la version du
// téléphone. Le nom est lu par rollout-google-play.mjs, qui refuse d'étendre une telle version.
//
// Variables : GOOGLE_PLAY_SERVICE_ACCOUNT_JSON (secret), AAB_PATH, PLAY_PACKAGE_NAME (défaut com.meschasses),
// APP_JSON (défaut app/apps/mobile/app.json). REPO PUBLIC : ni clé ni jeton sur stdout.

import { readFileSync } from 'node:fs';
import { accessToken, makeCall, createEdit, deleteEdit, commitEdit } from './lib/play.mjs';
import { MARQUE_VOITURE } from './lib/android-auto.mjs';

const TRACK = 'internal'; // jamais réglable
const PACKAGE = process.env.PLAY_PACKAGE_NAME || 'com.meschasses';
const { AAB_PATH, GOOGLE_PLAY_SERVICE_ACCOUNT_JSON } = process.env;
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE}`;
const UPLOAD = `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${PACKAGE}`;

async function main() {
  if (!GOOGLE_PLAY_SERVICE_ACCOUNT_JSON) throw new Error('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON manquant');
  if (!AAB_PATH) throw new Error('AAB_PATH manquant');
  const version = JSON.parse(readFileSync(process.env.APP_JSON || 'app/apps/mobile/app.json', 'utf8')).expo?.version;
  const call = makeCall(await accessToken(GOOGLE_PLAY_SERVICE_ACCOUNT_JSON));
  const editId = await createEdit(call, API);
  const edit = `${API}/edits/${editId}`;
  let committed = false;
  try {
    const bundle = await call(`${UPLOAD}/edits/${editId}/bundles?uploadType=media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: readFileSync(AAB_PATH),
    });
    const versionCode = String(bundle.versionCode);
    const name = `${MARQUE_VOITURE} ${version}`; // Google limite le nom à 50 caractères
    await call(`${edit}/tracks/${TRACK}`, {
      method: 'PUT',
      body: JSON.stringify({ track: TRACK, releases: [{ name, versionCodes: [versionCode], status: 'completed' }] }),
    });
    await commitEdit(call, edit);
    committed = true;
    console.log(`Version de test avec Android Auto ${versionCode} envoyée sur la piste interne : « ${name} ».`);
  } finally {
    if (!committed) await deleteEdit(call, edit);
  }
}

main().catch((e) => {
  console.error(`::error::${e.message}`);
  process.exit(1);
});
