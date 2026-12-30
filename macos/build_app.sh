#!/bin/bash
# Build a real macOS AppleScript application bundle using built-in tools.
set -eu
if [ "$#" -ne 2 ]; then echo "Usage: build_app.sh PAYLOAD DESTINATION.app" >&2; exit 2; fi
PAYLOAD="$(cd "$1" && pwd)"
DEST="$2"
if [ -e "$DEST" ]; then echo "Destination already exists" >&2; exit 1; fi
/usr/bin/osacompile -o "$DEST" "$PAYLOAD/launch.applescript"
/usr/bin/ditto "$PAYLOAD/resources" "$DEST/Contents/Resources"
PLIST="$DEST/Contents/Info.plist"
put() {
    /usr/libexec/PlistBuddy -c "Set :$1 $2" "$PLIST" 2>/dev/null ||
    /usr/libexec/PlistBuddy -c "Add :$1 string $2" "$PLIST"
}
put CFBundleIdentifier com.isaul.redirectmapper
put CFBundleName "Redirect Mapper"
put CFBundleDisplayName "Redirect Mapper"
put CFBundleIconFile AppIcon.icns
VERSION="$(cat "$PAYLOAD/resources/bundle/VERSION")"
put CFBundleShortVersionString "${VERSION%-dev}"
put CFBundleVersion "$(cat "$PAYLOAD/resources/build-number")"
/bin/chmod +x "$DEST/Contents/Resources/launcher.sh"
/usr/bin/codesign --force --sign - "$DEST"
/usr/bin/codesign --verify --strict "$DEST"
