#!/usr/bin/env bash
# Screenshot a level from a running dev server (start one with: npx vite --port 5181 --strictPort).
# Usage: scripts/shot.sh <port> <level-id-or-number> <out.png> [ms-of-game-time]
set -euo pipefail
port=$1; level=$2; out=$3; ms=${4:-2000}
timeout 40 google-chrome --headless=new --disable-gpu --hide-scrollbars --window-size=1100,860 \
  --virtual-time-budget="$ms" --screenshot="$out" "http://localhost:$port/?level=$level" >/dev/null 2>&1
echo "$out"
