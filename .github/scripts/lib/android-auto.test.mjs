import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MARQUE_VOITURE, controlerAndroidAuto, lireDex, lirePont, versionsVoiture } from './android-auto.mjs';

const SERVICE = 'com.meschasses.androidauto.MesChassesCarAppService';
const XML = `<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.meschasses">
  <uses-permission android:name="androidx.car.app.MAP_TEMPLATES"/>
  <application>
    <service android:enabled="false" android:exported="false" android:name="autre.Service"/>
    <meta-data android:name="com.google.android.gms.car.application" android:resource="@ref/0x7f160000"/>
    <meta-data android:name="androidx.car.app.minCarApiLevel" android:value="2"/>
    <service android:exported="true" android:name="${SERVICE}">
      <intent-filter>
        <action android:name="androidx.car.app.CarAppService"/>
        <category android:name="androidx.car.app.category.POI"/>
      </intent-filter>
    </service>
  </application>
</manifest>`;
const PONT = ['writeTargets', 'clearTargets'];
const SANS = '<manifest package="com.meschasses"><application><service android:name="autre.Service"></service></application></manifest>';
const classes = () => new Map([
  [SERVICE, new Set()],
  ['expo.modules.ExpoModulesPackageList', new Set()],
  ['androidx.car.app.model.PlaceListMapTemplate', new Set(['mItemList', 'mTitle', 'mHeaderAction'])],
  ['androidx.car.app.model.PaneTemplate', new Set(['mPane', 'mTitle'])],
  ['androidx.car.app.model.MessageTemplate', new Set(['mMessage'])],
  ['androidx.car.app.model.ItemList', new Set(['mItems', 'mNoItemsMessage'])],
  ['androidx.car.app.model.Row', new Set(['mTitle', 'mTexts', 'mIsBrowsable'])],
  ['androidx.car.app.model.Place', new Set(['mLocation', 'mMarker'])],
]);

test('version voiture entière : conforme', () => {
  assert.deepEqual(controlerAndroidAuto({ xml: XML, classes: classes(), pont: PONT, attendu: true }), []);
});

test('version normale : conforme sans rien de la voiture', () => {
  assert.deepEqual(controlerAndroidAuto({ xml: SANS, classes: new Map([['a.b', new Set()]]), pont: [], attendu: false }), []);
});

test('Android Auto dans une version normale : chaque trace est refusée', () => {
  assert.equal(controlerAndroidAuto({ xml: XML, classes: classes(), pont: PONT, attendu: false }).length, 5);
  // Une seule trace suffit, code compris.
  assert.equal(controlerAndroidAuto({ xml: SANS, classes: classes(), pont: [], attendu: false }).length, 1);
});

test('version voiture incomplète : manifeste sans service, mauvaise catégorie', () => {
  assert.equal(controlerAndroidAuto({ xml: SANS, classes: classes(), pont: PONT, attendu: true }).length, 4);
  const [erreur] = controlerAndroidAuto({ xml: XML.replace('category.POI', 'category.NAVIGATION'), classes: classes(), pont: PONT, attendu: true });
  assert.match(erreur, /NAVIGATION/);
});

test('R8 a renommé une classe ou un champ relu par la voiture', () => {
  const sansService = classes();
  sansService.delete(SERVICE);
  assert.match(controlerAndroidAuto({ xml: XML, classes: sansService, pont: PONT, attendu: true }).join(), /MesChassesCarAppService/);
  const renomme = classes().set('androidx.car.app.model.Row', new Set(['a', 'b', 'mTitle']));
  assert.match(controlerAndroidAuto({ xml: XML, classes: renomme, pont: PONT, attendu: true }).join(), /mTexts, mIsBrowsable/);
});

test('pont vers le téléphone supprimé ou incomplet', () => {
  assert.deepEqual(lirePont(Buffer.from('\x01a\0\x0cwriteTargets\0\x0eclearTargetsXY\0')), ['writeTargets']);
  assert.match(controlerAndroidAuto({ xml: XML, classes: classes(), pont: ['writeTargets'], attendu: true }).join(), /clearTargets/);
});

test('lireDex : classe définie et ses champs, types seulement cités exclus', () => {
  // Vrai fichier .dex (d8) d'une classe factice à deux champs.
  const dex = Buffer.from('ZGV4CjAzNwDjoYmFu6Rt/Ouyrz/QNIsP6gVKFuGAnSYABAAAcAAAAHhWNBIAAAAAAAAAAGADAAAQAAAAcAAAAAUAAACwAAAABQAAAMQAAAACAAAAAAEAAAcAAAAQAQAAAQAAAEgBAACYAgAAaAEAAN4BAADmAQAA6QEAAO0BAAAcAgAAMAIAAEQCAABfAgAAegIAAH0CAACFAgAAiAIAAJMCAACbAgAApQIAAK4CAAADAAAABAAAAAUAAAAGAAAACAAAAAEAAAABAAAAAAAAAAEAAAACAAAAAAAAAAIAAAACAAAA0AEAAAIAAAADAAAA2AEAAAgAAAAEAAAAAAAAAAAAAQALAAAAAAACAAwAAAAAAAQAAAAAAAAAAAAKAAAAAQAEAAAAAAACAAIADgAAAAMABAAAAAAAAwADAAkAAAADAAEADQAAAAAAAAABAAAAAQAAAAAAAAAHAAAAAAAAAE4DAAAAAAAABAABAAIAAADMAQAAHgAAAFQwAQBUMQAAcRADAAEADAEiAgMAcBAEAAIAbiAFAAIADABuIAUAEAAMAG4QBgAAAAwAWzABAFQwAQARAAEAAQABAAAAzAEAAAQAAABwEAIAAAAOAAIADgABAAAAAQAAAAEAAAACAAY8aW5pdD4AAUwAAkxMAC1MYW5kcm9pZHgvY2FyL2FwcC9tb2RlbC9QbGFjZUxpc3RNYXBUZW1wbGF0ZTsAEkxqYXZhL2xhbmcvT2JqZWN0OwASTGphdmEvbGFuZy9TdHJpbmc7ABlMamF2YS9sYW5nL1N0cmluZ0J1aWxkZXI7ABlQbGFjZUxpc3RNYXBUZW1wbGF0ZS5qYXZhAAFWAAZhcHBlbmQAAWcACW1JdGVtTGlzdAAGbVRpdGxlAAh0b1N0cmluZwAHdmFsdWVPZgCdAX5+RDh7ImJhY2tlbmQiOiJkZXgiLCJjb21waWxhdGlvbi1tb2RlIjoiZGVidWciLCJoYXMtY2hlY2tzdW1zIjpmYWxzZSwibWluLWFwaSI6MjQsInNoYS0xIjoiYTdhZDE4YTcwNDYwYjc5OWQwNDgyZTQ5N2MxMDlhNzViZjdmOTFkZSIsInZlcnNpb24iOiI4LjEwLjktZGV2In0AAAIBAQACAQIAgYAEtAMBAOgCDQAAAAAAAAABAAAAAAAAAAEAAAAQAAAAcAAAAAIAAAAFAAAAsAAAAAMAAAAFAAAAxAAAAAQAAAACAAAAAAEAAAUAAAAHAAAAEAEAAAYAAAABAAAASAEAAAEgAAACAAAAaAEAAAMgAAABAAAAzAEAAAEQAAACAAAA0AEAAAIgAAAQAAAA3gEAAAAgAAABAAAATgMAAAAQAAABAAAAYAMAAA==', 'base64');
  const lu = lireDex(dex);
  assert.deepEqual([...lu.keys()], ['androidx.car.app.model.PlaceListMapTemplate']);
  assert.deepEqual([...lu.get('androidx.car.app.model.PlaceListMapTemplate')], ['mItemList', 'mTitle']);
  assert.throws(() => lireDex(Buffer.from('PK')));
});

test('versionsVoiture : reconnue par son nom, sur la piste interne comme une fois promue', () => {
  const pistes = [
    { track: 'internal', releases: [{ name: `${MARQUE_VOITURE} 5.1.0`, versionCodes: ['2100200'] }] },
    { track: 'production', releases: [{ name: '5.0.9 (2100145)', versionCodes: ['2100145'] }, { versionCodes: ['7'] }] },
    { track: 'beta' },
  ];
  assert.deepEqual(versionsVoiture(pistes, ['2100200']), ['2100200']);
  assert.deepEqual(versionsVoiture(pistes, [2100200, 2100145]), ['2100200']);
  assert.deepEqual(versionsVoiture(pistes, ['2100145']), []);
  assert.deepEqual(versionsVoiture(undefined, undefined), []);
  assert.ok(`${MARQUE_VOITURE} 99.99.99`.length <= 50); // limite de Google
});
