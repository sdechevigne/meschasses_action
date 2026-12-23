#!/usr/bin/env node
// Contrôle du paquet Android PRODUIT : Android Auto présent et entier, ou totalement absent.
// Usage : verifier-android-auto.mjs present|absent <fichier.aab> <bundletool.jar>
//         verifier-android-auto.mjs present|absent <fichier.apk> <apkanalyzer>
// N'affiche que des noms de classes et des constats (dépôt PUBLIC).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { controlerAndroidAuto, lireDex, lirePont } from './lib/android-auto.mjs';

const [etat, fichier, outil] = process.argv.slice(2);
if (!['present', 'absent'].includes(etat) || !/\.(aab|apk)$/.test(fichier || '') || !outil) {
  console.error('usage : verifier-android-auto.mjs present|absent <fichier.aab> <bundletool.jar> | <fichier.apk> <apkanalyzer>');
  process.exit(2);
}
const lancer = (commande, args) => execFileSync(commande, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const xml = fichier.endsWith('.aab')
  ? lancer('java', ['-jar', outil, 'dump', 'manifest', '--bundle', fichier])
  : lancer(outil, ['manifest', 'print', fichier]);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dex-'));
const classes = new Map();
const pont = new Set();
try {
  execFileSync('unzip', ['-q', fichier, fichier.endsWith('.aab') ? 'base/dex/*.dex' : '*.dex', '-d', tmp]);
  const dex = fs.readdirSync(tmp, { recursive: true }).filter((f) => f.endsWith('.dex'));
  for (const f of dex) {
    const contenu = fs.readFileSync(path.join(tmp, f));
    for (const [nom, champs] of lireDex(contenu)) classes.set(nom, champs);
    for (const nom of lirePont(contenu)) pont.add(nom);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
// Un manifeste ou un code non lu ne doit jamais passer pour « absent ».
if (!xml.includes('<manifest') || !xml.includes('com.meschasses') || classes.size === 0) {
  console.log('::error::Paquet Android illisible');
  process.exit(1);
}
const erreurs = controlerAndroidAuto({ xml, classes, pont: [...pont], attendu: etat === 'present' });
console.log(`Android Auto attendu : ${etat} ; ${classes.size} classes lues ; ${erreurs.length} écart(s).`);
for (const e of erreurs) console.log(`::error::${e}`);
process.exit(erreurs.length ? 1 : 0);
