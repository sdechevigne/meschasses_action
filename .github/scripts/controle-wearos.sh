#!/usr/bin/env bash
# Contrôle de l'app Wear OS sur la montre simulée déjà démarrée (cf. controle-wearos.yml).
# Entrées : APK_PATH, SORTIE. Échoue si l'app plante, ne reste pas ouverte, ou n'est pas au premier plan.
set -euo pipefail

APP=com.meschasses
ECRAN=com.meschasses.wear.ui.MainActivity
TUILE=com.meschasses.wear.surface.NextHuntTileService
mkdir -p "$SORTIE"
API=$(adb shell getprop ro.build.version.sdk | tr -d '\r')

photo() { adb exec-out screencap -p > "$SORTIE/$1.png"; echo "capture $1"; }

verifier() {
  adb logcat -b crash -d > "$SORTIE/plantages.txt"
  if grep -q "$APP" "$SORTIE/plantages.txt"; then
    echo "::error::L'app a planté ($1)"; cat "$SORTIE/plantages.txt"; exit 1
  fi
  adb shell pidof "$APP" > /dev/null || { echo "::error::L'app n'est plus ouverte ($1)"; exit 1; }
}

premier_plan() {
  adb shell dumpsys activity activities | grep -iE 'ResumedActivity' | grep "$APP/" > /dev/null
}

lancer() {
  adb shell am force-stop "$APP"
  adb shell input keyevent KEYCODE_WAKEUP
  # L'assistant d'une montre neuve peut passer devant l'app juste après le démarrage : on relance.
  local essai
  for essai in 1 2 3 4 5 6; do
    adb shell am start -W -n "$APP/$ECRAN"
    sleep 12
    premier_plan && break
    echo "Essai $essai : au premier plan $(adb shell dumpsys activity activities | grep -iE 'ResumedActivity' | head -2)"
  done
  photo "$1"
  verifier "$1"
  premier_plan || { echo "::error::L'app n'est pas au premier plan ($1)"; exit 1; }
}

# Wi-Fi et données coupés, mais l'émulateur garde un accès : l'isolement vient de l'adresse fictive posée au build.
adb shell svc wifi disable || true
adb shell svc data disable || true
adb shell settings put system screen_off_timeout 1800000
adb shell settings put global device_provisioned 1
adb shell settings put secure user_setup_complete 1
sleep 45
adb logcat -b crash -c
adb install -r "$APK_PATH"
# La demande d'autorisation du premier lancement couvre l'app : accordée d'avance.
[ "$API" -lt 33 ] || adb shell pm grant "$APP" android.permission.POST_NOTIFICATIONS

lancer demarrage
adb shell settings put system font_scale 1.24
lancer grand-texte
adb shell settings put system font_scale 1.0

if [ "$API" -ge 33 ]; then
  for langue in fr-FR en-US; do
    adb shell cmd locale set-app-locales "$APP" --locales "$langue"
    lancer "demarrage-$langue"
  done
fi

adb shell am broadcast -a com.google.android.wearable.app.DEBUG_SURFACE --es operation add-tile \
  --ecn component "$APP/$TUILE"
sleep 5
adb shell am broadcast -a com.google.android.wearable.app.DEBUG_SYSUI --es operation show-tile --ei index 0
sleep 8
photo tuile
verifier tuile

echo "Contrôle Wear OS (Android $API) : aucun plantage, $(find "$SORTIE" -name '*.png' | wc -l) captures" | tee -a "$GITHUB_STEP_SUMMARY"
