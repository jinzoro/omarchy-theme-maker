#!/usr/bin/env bash
# Start the local Theme Maker server if it is not running, then open it.
# Runs only on this machine: the server binds 127.0.0.1 and makes no outbound
# requests. Omarchy Theme Maker never sends anything anywhere.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PORT="${OMARCHY_THEME_MAKER_PORT:-4173}"
URL="http://127.0.0.1:${PORT}"
LOG="${XDG_CACHE_HOME:-$HOME/.cache}/omarchy-theme-maker.log"

cd "$ROOT"

if curl -fsS --max-time 2 "$URL/api/state" >/dev/null 2>&1; then
  exec xdg-open "$URL"
fi

if [[ ! -d .next ]]; then
  if command -v notify-send >/dev/null 2>&1; then
    notify-send "Omarchy Theme Maker" "Building the app once; this takes a moment."
  fi
  npm run build >>"$LOG" 2>&1 || {
    notify-send "Omarchy Theme Maker" "Build failed. See $LOG" 2>/dev/null || true
    exit 1
  }
fi

mkdir -p "$(dirname "$LOG")"
nohup npm run start >>"$LOG" 2>&1 &

for _ in $(seq 1 60); do
  if curl -fsS --max-time 1 "$URL/api/state" >/dev/null 2>&1; then
    exec xdg-open "$URL"
  fi
  sleep 0.5
done

notify-send "Omarchy Theme Maker" "The server did not start. See $LOG" 2>/dev/null || true
exit 1
