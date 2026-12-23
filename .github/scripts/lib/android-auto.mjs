// Écran de la voiture (Android Auto) : est-il dans un paquet Android, entier, et R8 l'a-t-il laissé lisible par la
// voiture ? Fonctions pures, sans dépendance (testées par android-auto.test.mjs).

/** Nom donné aux versions de test qui contiennent Android Auto. rollout-google-play.mjs refuse de les étendre. */
export const MARQUE_VOITURE = 'VOITURE TEST, NE PAS PROMOUVOIR';

const SERVICE = 'com.meschasses.androidauto.MesChassesCarAppService';
// Fonctions du pont appelées PAR LEUR NOM depuis l'application. La classe du pont, elle, est renommée par R8 comme
// tous les modules Expo, sans conséquence : la liste des modules la référence directement.
const PONT = ['writeTargets', 'clearTargets'];
// La voiture relit ces objets PAR LEUR NOM (classe et champs) : renommés par R8, elle n'affiche rien.
const GABARITS = {
  'androidx.car.app.model.PlaceListMapTemplate': ['mItemList', 'mTitle', 'mHeaderAction'],
  'androidx.car.app.model.PaneTemplate': ['mPane', 'mTitle'],
  'androidx.car.app.model.MessageTemplate': ['mMessage'],
  'androidx.car.app.model.ItemList': ['mItems', 'mNoItemsMessage'],
  'androidx.car.app.model.Row': ['mTitle', 'mTexts', 'mIsBrowsable'],
  'androidx.car.app.model.Place': ['mLocation', 'mMarker'],
};

/** Classes DÉFINIES dans un fichier .dex, avec les champs que le fichier nomme pour chacune. */
export function lireDex(dex) {
  const u32 = (o) => dex.readUInt32LE(o);
  if (dex.toString('latin1', 0, 4) !== 'dex\n') throw new Error('fichier .dex illisible');
  // 41 = plusieurs dex dans un même fichier : à prendre en charge si le compilateur s'y met, jamais à ignorer.
  if (Number(dex.toString('latin1', 4, 7)) >= 41) throw new Error('format .dex 041 non pris en charge');
  const [chaines, types, champs, classes] = [0x3c, 0x44, 0x54, 0x64].map(u32);
  const chaine = (i) => {
    let o = u32(chaines + i * 4);
    while (dex[o++] & 0x80);
    return dex.toString('utf8', o, dex.indexOf(0, o));
  };
  const type = (i) => chaine(u32(types + i * 4)).replace(/^L(.*);$/, '$1').replaceAll('/', '.');
  const sortie = new Map();
  for (let i = 0; i < u32(0x60); i++) sortie.set(type(u32(classes + i * 32)), new Set());
  for (let i = 0; i < u32(0x50); i++) {
    const o = champs + i * 8;
    sortie.get(type(dex.readUInt16LE(o)))?.add(chaine(u32(o + 4)));
  }
  return sortie;
}

/** Fonctions du pont que ce .dex contient (texte précédé de sa longueur et terminé par zéro). */
export function lirePont(dex) {
  return PONT.filter((nom) => dex.includes(Buffer.from(`${String.fromCharCode(nom.length)}${nom}\0`)));
}

const attribut = (balise, nom) => balise.match(new RegExp(`\\s${nom}\\s*=\\s*"([^"]*)"`))?.[1];

/** Ce que le manifeste final (XML) déclare pour la voiture. */
export function lireManifeste(xml) {
  const services = [...xml.matchAll(/<service\b([^>]*[^/])>([\s\S]*?)<\/service>/g)]
    .filter(([, , corps]) => corps.includes('"androidx.car.app.CarAppService"'))
    .map(([, balise, corps]) => ({
      nom: attribut(balise, 'android:name'),
      exporte: attribut(balise, 'android:exported') === 'true',
      categories: [...corps.matchAll(/"androidx\.car\.app\.category\.([A-Z_]+)"/g)].map((m) => m[1]),
    }));
  return {
    services,
    permission: /<uses-permission\b[^>]*"androidx\.car\.app\.MAP_TEMPLATES"/.test(xml),
    description: xml.includes('"com.google.android.gms.car.application"'),
    niveau: xml.includes('"androidx.car.app.minCarApiLevel"'),
  };
}

/** Liste des écarts ; vide = conforme. `attendu` : Android Auto doit être présent (et entier), ou absent. */
export function controlerAndroidAuto({ xml, classes, pont, attendu }) {
  const m = lireManifeste(xml);
  const erreurs = [];
  if (!attendu) {
    if (m.services.length) erreurs.push('service Android Auto présent dans le manifeste');
    if (m.permission) erreurs.push('permission MAP_TEMPLATES présente');
    if (m.description) erreurs.push('description voiture présente dans le manifeste');
    if ([...classes.keys()].some((c) => c.startsWith('com.meschasses.androidauto.'))) {
      erreurs.push('code du module Android Auto présent');
    }
    if (pont.length) erreurs.push('pont Android Auto présent');
    return erreurs;
  }
  const service = m.services.find((s) => s.nom === SERVICE);
  if (m.services.length !== 1 || !service) erreurs.push('le service Android Auto attendu est absent ou n’est pas seul');
  else {
    if (service.categories.join() !== 'POI') erreurs.push(`catégorie « ${service.categories.join()} », attendu POI`);
    if (!service.exporte) erreurs.push('service non exporté : la voiture ne peut pas l’ouvrir');
  }
  if (!m.permission) erreurs.push('permission MAP_TEMPLATES absente');
  if (!m.description) erreurs.push('description voiture absente du manifeste');
  if (!m.niveau) erreurs.push('minCarApiLevel absent du manifeste');
  for (const nom of PONT) if (!pont.includes(nom)) erreurs.push(`pont incomplet : ${nom}`);
  for (const c of [SERVICE, 'expo.modules.ExpoModulesPackageList', ...Object.keys(GABARITS)]) {
    if (!classes.has(c)) erreurs.push(`classe supprimée ou renommée : ${c}`);
  }
  for (const [classe, champs] of Object.entries(GABARITS)) {
    const perdus = champs.filter((f) => classes.has(classe) && !classes.get(classe).has(f));
    if (perdus.length) erreurs.push(`${classe} : champs supprimés ou renommés (${perdus.join(', ')})`);
  }
  return erreurs;
}

/**
 * Parmi `versionCodes`, ceux d'une version de test avec Android Auto, d'après les noms lus sur toutes les pistes
 * (le nom suit la version quand elle est promue à la main dans la Play Console).
 */
export function versionsVoiture(pistes, versionCodes) {
  const marquees = new Set((pistes || []).flatMap((p) => p.releases || [])
    .filter((r) => (r.name || '').includes(MARQUE_VOITURE))
    .flatMap((r) => (r.versionCodes || []).map(String)));
  return (versionCodes || []).map(String).filter((v) => marquees.has(v));
}
