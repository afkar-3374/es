#!/bin/bash
set -eu
cd "$(dirname "$0")"
sdk="${ANDROID_JAR:-$ANDROID_HOME/platforms/android-35/android.jar}"
bt="${BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
mkdir -p "$out/res/drawable-nodpi" "$out/classes"
cp ../public/icons/icon-192.png "$out/res/drawable-nodpi/town.png"
"$bt/aapt2" compile --dir "$out/res" -o "$out/res.zip"
"$bt/aapt2" link -I "$sdk" --manifest AndroidManifest.xml -o "$out/base.apk" "$out/res.zip"
if [ -n "${ECJ:-}" ]; then
  java -jar "$ECJ" -1.8 -proc:none -bootclasspath "$sdk:$bt/core-lambda-stubs.jar" -d "$out/classes" Town.java
else
  javac -source 8 -target 8 -bootclasspath "$sdk:$bt/core-lambda-stubs.jar" -d "$out/classes" Town.java
fi
"$bt/d8" --lib "$sdk" --min-api 26 --output "$out" "$out"/classes/in/electrosparkzz/town/*.class
(cd "$out"; zip -q base.apk classes.dex)
"$bt/zipalign" -f 4 "$out/base.apk" "$out/aligned.apk"
"$bt/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASSWORD --out "${APK_PATH:-Sparkzz-Zity.apk}" "$out/aligned.apk"
"$bt/apksigner" verify --verbose "${APK_PATH:-Sparkzz-Zity.apk}"
