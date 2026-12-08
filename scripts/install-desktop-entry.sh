#!/usr/bin/env bash
# Add Omarchy Theme Maker to the app launcher. Writes one .desktop file in
# ~/.local/share/applications; touches nothing else.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APPS="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
ENTRY="$APPS/omarchy-theme-maker.desktop"

chmod +x "$ROOT/scripts/launch.sh"
mkdir -p "$APPS"

cat >"$ENTRY" <<EOF
[Desktop Entry]
Type=Application
Name=Omarchy Theme Maker
GenericName=Theme Designer
Comment=Design, preview, validate, apply and export Omarchy themes
Exec=$ROOT/scripts/launch.sh
Icon=$ROOT/app/icon.svg
Terminal=false
Categories=Settings;DesktopSettings;Qt;
Keywords=omarchy;theme;palette;colors;wallpaper;
StartupNotify=true
EOF

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APPS" >/dev/null 2>&1 || true
fi

echo "Installed $ENTRY"
echo "Look for \"Omarchy Theme Maker\" in the launcher, or run: $ROOT/scripts/launch.sh"
