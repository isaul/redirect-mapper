#!/bin/bash
# Finder's environment is not a login shell. Look for the usual Python installs.
set -eu
RESOURCES="$(cd "$(dirname "$0")" && pwd)"
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
for PY in /opt/homebrew/bin/python3 /usr/local/bin/python3 /Library/Frameworks/Python.framework/Versions/Current/bin/python3 /usr/bin/python3; do
    if [ -x "$PY" ] && "$PY" -c 'import sys; assert sys.version_info >= (3,9)' >/dev/null 2>&1; then
        exec "$PY" "$RESOURCES/desktop.py"
    fi
done
/usr/bin/osascript -e 'display alert "Python 3.9 or newer is required" message "Install Python from python.org or Homebrew, then reopen Redirect Mapper." as warning'
exit 0
