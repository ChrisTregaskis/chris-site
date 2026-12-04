#!/usr/bin/env bash
# Read-only health check of a local chris-site server, and of the browser driver.
# Usage: doctor.sh [origin]     (default http://localhost:5173, the `pnpm dev` server)
#        doctor.sh http://localhost:4173    (`pnpm preview`, the production build)
# Exit 0 = worth driving; 1 = not.
set -uo pipefail

origin="${1:-http://localhost:5173}"
origin="${origin%/}"
port="${origin##*:}"
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(git -C "$here" rev-parse --show-toplevel 2>/dev/null)"
ok=0

echo "== server on :$port (who serves it, from which checkout)"
pid="$(lsof -nP -iTCP:"$port" -sTCP:LISTEN -t 2>/dev/null | head -1)"

if [ -z "$pid" ]; then
  echo "  $port  DOWN"
  ok=1
else
  cwd="$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | head -1)"
  top="$(git -C "$cwd" rev-parse --show-toplevel 2>/dev/null || echo "$cwd")"
  head="$(git -C "$top" rev-parse --short HEAD 2>/dev/null || echo '?')"
  branch="$(git -C "$top" branch --show-current 2>/dev/null)"
  started="$(ps -o lstart= -p "$pid" 2>/dev/null | sed 's/^ *//')"
  echo "  pid $pid  started $started"
  echo "  checkout $top  HEAD $head (${branch:-detached})"

  if [ "$top" != "$repo" ]; then
    echo "  NOTE: not this checkout ($repo): it serves other code"
  fi
fi

echo "== page ($origin/)"
html="$(curl -sS -m 10 -w '\n%{http_code}' "$origin/" 2>&1)"
code="$(printf '%s' "$html" | tail -1)"
echo "  status $code"

if [ "$code" != "200" ]; then
  ok=1
elif printf '%s' "$html" | grep -q '<title>Chris Tregaskis'; then
  echo "  title  ok"
  if printf '%s' "$html" | grep -q '/@vite/client'; then
    echo "  build  dev server (pnpm dev): dev panel slot present, unbundled"
  else
    echo "  build  production bundle (pnpm preview or the live site)"
  fi
else
  echo "  title  MISSING: this is not chris-site"
  ok=1
fi

echo "== showcase ($origin/showcase.html)"
scode="$(curl -s -m 10 -o /dev/null -w "%{http_code}" "$origin/showcase.html" 2>/dev/null)"
echo "  status $scode"

echo "== browser driver"
which="$(node "$here/shoot.mjs" --which 2>&1)"
wcode=$?
echo "  puppeteer: $which"

if [ "$wcode" != "0" ]; then
  echo "  No puppeteer: use Claude in Chrome for desktop-width checks only, and say phone widths are unverified."
fi

if command -v ffmpeg >/dev/null 2>&1; then
  echo "  ffmpeg: yes (journeys may record .webm)"
else
  echo "  ffmpeg: no (drop \"record\" from a journey before running it)"
fi

if [ "$ok" = 0 ]; then
  echo "HEALTHY"
else
  echo "UNHEALTHY"
fi

exit "$ok"
