#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

export JAVA_HOME="/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home"
export PATH="$JAVA_HOME/bin:$PATH"

ANDROID_SDK="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
BUILD_TOOLS="$ANDROID_SDK/build-tools/35.0.0"
ANDROID_JAR="$ANDROID_SDK/platforms/android-35/android.jar"

rm -rf build
mkdir -p build/gen build/classes build/dex

"$BUILD_TOOLS/aapt2" compile --dir res -o build/res.zip

"$BUILD_TOOLS/aapt2" link \
  -o build/unsigned.apk \
  -I "$ANDROID_JAR" \
  --manifest AndroidManifest.xml \
  --java build/gen \
  --min-sdk-version 26 \
  --target-sdk-version 35 \
  --version-code 1 \
  --version-name 1.0 \
  build/res.zip

JAVA_FILES=()
while IFS= read -r file; do
  JAVA_FILES+=("$file")
done < <(find src build/gen -name '*.java')

javac --release 11 -classpath "$ANDROID_JAR" -d build/classes "${JAVA_FILES[@]}"

CLASS_FILES=()
while IFS= read -r file; do
  CLASS_FILES+=("$file")
done < <(find build/classes -name '*.class')

"$BUILD_TOOLS/d8" --min-api 26 --lib "$ANDROID_JAR" --output build/dex "${CLASS_FILES[@]}"

zip -j build/unsigned.apk build/dex/classes*.dex >/dev/null

"$BUILD_TOOLS/zipalign" -f -p 4 build/unsigned.apk build/aligned.apk

if [ ! -f debug.keystore ]; then
  keytool -genkeypair -v \
    -keystore debug.keystore \
    -storepass android \
    -alias androiddebugkey \
    -keypass android \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=Netgo,O=CarreataNatal,C=BR" >/dev/null 2>&1
fi

"$BUILD_TOOLS/apksigner" sign \
  --ks debug.keystore \
  --ks-pass pass:android \
  --key-pass pass:android \
  --out build/carreata-netgo-gps.apk \
  build/aligned.apk

"$BUILD_TOOLS/apksigner" verify build/carreata-netgo-gps.apk
ls -lh build/carreata-netgo-gps.apk
