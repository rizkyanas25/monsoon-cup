#!/bin/sh
# Renders every scene in shots.json with headless Chrome and saves it under screenshots/ as a
# JPEG within the gate's caps (1280x720, at most 256 KiB). It renders at 2x and scales down,
# so lines and lettering are anti-aliased. Serve game/ first, for example:
#   (cd game && python3 -m http.server 8765)
# WebGL runs on SwiftShader (software), so no GPU is needed.
# Usage: ./take-shots.sh [base-url] [chrome-binary]
set -eu
BASE="${1:-http://127.0.0.1:8765/}"
CHROME="${2:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
HERE="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d)"
mkdir -p "$HERE/screenshots"
node -e '
  for (const s of JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))) console.log(s.name + " " + s.query);
' "$HERE/shots.json" | while read -r name query; do
  "$CHROME" --headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --hide-scrollbars --user-data-dir="$TMP/profile" \
    --window-size=1280,720 --force-device-scale-factor=2 --virtual-time-budget=12000 --screenshot="$TMP/shot.png" "$BASE$query" >/dev/null 2>&1
  sips -Z 1280 "$TMP/shot.png" >/dev/null
  sips -s format jpeg -s formatOptions 82 "$TMP/shot.png" --out "$HERE/screenshots/$name" >/dev/null
  echo "$name $(wc -c < "$HERE/screenshots/$name") bytes"
done
