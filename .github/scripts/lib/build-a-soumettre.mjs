// Quel build App Store reprendre à partir d'un run expo-ios-testflight.yml (voir soumettre-app-store.yml).

// Même décalage que l'étape « Compute build number » de expo-ios-testflight.yml.
export const DECALAGE_BUILD = 400;

// Cette étape ne tourne qu'avec destination=production : sa réussite prouve que le run est une production,
// donc sans outil d'essai (refusé en production). La seconde prouve que le binaire est chez Apple.
export const ETAPES_EXIGEES = ['Contrôles mise en production', 'Upload to TestFlight (App Store Connect)'];

/** Numéro de build du run ; lève si le run n'est pas une production dont le binaire a été envoyé. */
export function buildASoumettre(run, jobs) {
  const job = jobs.find((j) => j.name === 'build-and-deploy');
  for (const nom of ETAPES_EXIGEES) {
    const etape = job?.steps?.find((s) => s.name === nom);
    if (etape?.conclusion !== 'success') {
      throw new Error(`Run ${run.id} : étape « ${nom} » non réussie (${etape?.conclusion ?? 'absente'}).`);
    }
  }
  return run.run_number + DECALAGE_BUILD;
}
