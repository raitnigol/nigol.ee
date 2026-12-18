#!/usr/bin/env bash
# Run from the repository root after installing both packages and building the site.
set -euo pipefail

export CHROME_PATH="${CHROME_PATH:-$(command -v google-chrome)}"
export NEXT_TELEMETRY_DISABLED=1
: "${CHROME_PATH:?Set CHROME_PATH to a Chrome or Chromium executable}"
mkdir -p quality/results
site=http://127.0.0.1:3160
servers=()
cleanup() {
  for pid in "${servers[@]}"; do kill "$pid" 2>/dev/null || true; done
}
trap cleanup EXIT
serve() {
  (cd "$1" && exec node node_modules/next/dist/bin/next start -H 127.0.0.1 -p "$2") &
  servers+=("$!")
  for attempt in {1..30}; do
    if curl --noproxy '*' -fs --max-time 2 "http://127.0.0.1:$2/robots.txt" -o /dev/null; then
      return 0
    fi
    sleep 1
  done
  echo "Next.js on port $2 did not become ready" >&2
  return 1
}

serve . 3160
npm run check:site -- "$site"
node quality/browser.mjs "$site"
node quality/journeys.mjs "$site"

for device in mobile-1 mobile-2 mobile-3 desktop; do
  options=()
  if [[ "$device" == desktop ]]; then options+=(--preset=desktop); fi
  quality/node_modules/.bin/lighthouse "$site/" --quiet "${options[@]}" \
    --no-enable-error-reporting --chrome-flags="--headless --disable-dev-shm-usage" \
    --blocked-url-patterns="*/_vercel/*" --blocked-url-patterns="*/_next/image?url=https*" \
    --output=json --output=html \
    --output-path="quality/results/$device"
done
node quality/lighthouse.mjs

if [[ -n "${BASE_DIR:-}" ]]; then
  serve "$BASE_DIR" 3161
  node quality/visual.mjs http://127.0.0.1:3161 "$site"
fi

node quality/health.mjs "$site"
node quality/performance.mjs "$site"

# Exercise the draft on a separate local server. The normal build must return 404.
YEARBOOK_PREVIEW=1 serve . 3162
node quality/yearbook.mjs "$site" http://127.0.0.1:3162
