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

lancer() {
  adb shell am force-stop "$APP"
  adb shell input keyevent KEYCODE_WAKEUP
  adb shell am start -W -n "$APP/$ECRAN"
  sleep 12
  photo "$1"
  verifier "$1"
  adb shell dumpsys activity activities | grep -iE 'ResumedActivity' | grep -q "$APP" \
    || { echo "::error::L'app n'est pas au premier plan ($1)"; exit 1; }
}

# Hors réseau : l'app ne doit joindre aucun serveur pendant le contrôle.
adb shell svc wifi disable || true
adb shell svc data disable || true
adb shell settings put system screen_off_timeout 1800000
adb logcat -b crash -c
adb install -r "$APK_PATH"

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
