// Production iPhone : la case CarPlay et Siri correspond-elle au profil versionné ? Lecture seule, avant tout build.
// Règles : lib/profil-voiture.mjs.
//   VOITURE       - « true » si l'option est cochée
//   APP_JSON      - app.json du monorepo (défaut app/apps/mobile/app.json)
//   PROFIL        - profil versionné (défaut .github/profils/voiture-ios.json de ce dépôt)

import { readFileSync } from 'node:fs';
import { controlerVoiture } from './lib/profil-voiture.mjs';

const lire = (chemin) => JSON.parse(readFileSync(chemin, 'utf8'));
const { ok, message } = controlerVoiture({
  profil: lire(process.env.PROFIL || new URL('../profils/voiture-ios.json', import.meta.url)),
  voiture: process.env.VOITURE === 'true',
  version: lire(process.env.APP_JSON || 'app/apps/mobile/app.json').expo?.version,
});
console.log(ok ? `Voiture : ${message}` : `::error::Voiture : ${message}`);
process.exit(ok ? 0 : 1);
