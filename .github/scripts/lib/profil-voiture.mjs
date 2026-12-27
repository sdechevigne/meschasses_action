// CarPlay et raccourcis Siri dans une sortie iPhone de PRODUCTION : la case du lancement doit dire la même chose que
// le profil versionné (.github/profils/voiture-ios.json). Une case oubliée retirerait l'écran à ceux qui l'ont déjà.
//   publieDepuis : première version publique qui les contient, ou null. À écrire AVANT cette première sortie.
//   retrait      : { version, motif } pour UNE version sortie volontairement sans eux, sinon null.
//   nouveautes   : textes publics de la version. Annoncer CarPlay sans l'inclure est refusé.
// Fonction pure, testée par profil-voiture.test.mjs.

import { compareSemver } from './nouveautes.mjs';

const SEMVER = /^\d+\.\d+\.\d+$/;
const refus = (message) => ({ ok: false, message });
const accord = (message) => ({ ok: true, message });

/** @returns {{ ok: boolean, message: string }} */
export function controlerVoiture({ profil, voiture, version, nouveautes = '' }) {
  if (!SEMVER.test(version ?? '')) return refus(`version de l'app illisible (${version})`);
  const { publieDepuis, retrait } = profil ?? {};
  if (publieDepuis === undefined || retrait === undefined) return refus('profil voiture incomplet : publieDepuis et retrait attendus');
  if (publieDepuis !== null && !SEMVER.test(publieDepuis)) return refus(`publieDepuis invalide (${publieDepuis})`);
  if (retrait !== null) {
    if (publieDepuis === null) return refus('retrait écrit alors que CarPlay et Siri n’ont jamais été publiés');
    if (!SEMVER.test(retrait.version ?? '') || (retrait.motif ?? '').trim().length < 10) {
      return refus('retrait incomplet : version et motif (10 caractères au moins) attendus');
    }
  }

  if (publieDepuis === null) {
    return voiture
      ? refus(`première publication de CarPlay et Siri : écrire d'abord "publieDepuis": "${version}" dans .github/profils/voiture-ios.json, pour que les sorties suivantes ne puissent pas les oublier`)
      : /carplay|siri/i.test(nouveautes)
        ? refus(`les nouveautés de la ${version} annoncent CarPlay ou Siri, absents de cette sortie : cocher l'option voiture ou corriger le texte`)
        : accord('CarPlay et Siri pas encore publics : sortie sans eux');
  }
  if (compareSemver(version, publieDepuis) < 0) return refus(`version ${version} antérieure à la première publication (${publieDepuis})`);

  const retiree = retrait?.version === version;
  if (voiture) {
    return retiree
      ? refus(`retrait écrit pour la ${version} alors que l'option voiture est cochée : choisir l'un ou l'autre`)
      : accord(`CarPlay et Siri inclus (publics depuis la ${publieDepuis})`);
  }
  if (retiree && /carplay|siri/i.test(nouveautes)) return refus(`les nouveautés de la ${version} annoncent CarPlay ou Siri, retirés de cette sortie`);
  return retiree
    ? accord(`RETRAIT VOLONTAIRE de CarPlay et Siri dans la ${version} : ${retrait.motif.trim()}`)
    : refus(`CarPlay et Siri sont publics depuis la ${publieDepuis} : cocher l'option voiture, ou écrire un retrait motivé pour la ${version} dans .github/profils/voiture-ios.json`);
}
