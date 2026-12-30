#!/bin/bash
DIR="$(cd "$(dirname "$0")" && pwd)" || exit 1
if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 is required. Install it from python.org, then reopen this launcher."
  read -r -p "Press Enter to close."
  exit 1
fi
if [[ ! -r "$DIR/mapper.py" ]]; then
  echo "macOS cannot read the application files. Move the unzipped folder from Downloads to your home folder, then retry."
  read -r -p "Press Enter to close."
  exit 1
fi
python3 "$DIR/mapper.py"
