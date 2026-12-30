#!/bin/bash
# One-time installation only. Normal application launches never open Terminal.
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
PAYLOAD="$DIR/payload"
TARGET="$HOME/Applications/Redirect Mapper.app"
if [ ! -r "$PAYLOAD/launch.applescript" ]; then
    echo "The installer cannot read its files. Extract the entire ZIP, move the installer folder to your home folder, then retry."
    read -r -p "Press Enter to close."
    exit 1
fi
/bin/mkdir -p "$HOME/Applications"
TEMP="$(/usr/bin/mktemp -d "$HOME/Applications/.redirect-mapper-install.XXXXXX")"
trap 'rm -rf "$TEMP"' EXIT
if [ -e "$TARGET" ]; then
    if ! /usr/bin/osascript -e 'display dialog "Replace the installed Redirect Mapper app? Your browser project data and downloaded releases will not be removed. The previous app will be kept as a backup." buttons {"Cancel","Replace"} default button "Replace" cancel button "Cancel"' >/dev/null; then
        exit 0
    fi
fi
if ! /bin/bash "$PAYLOAD/build_app.sh" "$PAYLOAD" "$TEMP/Redirect Mapper.app"; then
    echo "Installation could not build the Mac application. The prior app, if any, is untouched."
    read -r -p "Press Enter to close."
    exit 1
fi
BACKUP=""
if [ -e "$TARGET" ]; then
    BACKUP="$HOME/Applications/Redirect Mapper Backup $(/bin/date +%Y%m%d-%H%M%S)-$$.app"
    /bin/mv "$TARGET" "$BACKUP"
fi
if ! /bin/mv "$TEMP/Redirect Mapper.app" "$TARGET"; then
    if [ -n "$BACKUP" ]; then /bin/mv "$BACKUP" "$TARGET"; fi
    echo "Installation failed; previous application restored if present."
    read -r -p "Press Enter to close."
    exit 1
fi
echo "Installed: $TARGET"
/usr/bin/open "$TARGET"
