// Un droit Apple est-il utilisable par le prochain build ? Lu dans les profils App Store du bundle, sans rien
// modifier. Activer un droit sur l'App ID invalide ses profils, qu'EAS refait au build suivant : un profil
// encore ACTIVE sans ce droit prouve donc que personne ne l'a activé.
import { findBundleByExactIdentifier } from './prime-ios-credentials.mjs';

/** @returns {'present' | 'a-refaire' | 'absent'} */
export function etatDuDroit(profils, droit) {
  const appStore = profils.filter((p) => p.attributes.profileType === 'IOS_APP_STORE');
  const actifs = appStore.filter((p) => p.attributes.profileState === 'ACTIVE');
  // Le contenu est un plist XML en clair dans une enveloppe signée.
  const porte = (p) => Buffer.from(p.attributes.profileContent ?? '', 'base64').includes(`<key>${droit}</key>`);
  if (actifs.some(porte)) return 'present';
  return appStore.length > actifs.length ? 'a-refaire' : 'absent';
}

export async function lireEtatDuDroit(asc, bundleIdentifier, droit) {
  const bundle = await findBundleByExactIdentifier(asc, bundleIdentifier);
  if (!bundle) throw new Error(`Bundle Apple ${bundleIdentifier} introuvable`);
  const { data } = await asc('GET', `/v1/bundleIds/${bundle.id}/profiles?limit=50`);
  return etatDuDroit(data ?? [], droit);
}
