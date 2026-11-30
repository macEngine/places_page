#!/usr/bin/env bash
#
# Refresh the running data from the running_page repo (the source of truth for
# both activities and annotations). Manual trigger only — there is no cron.
#
#   tools/sync-running.sh                 # download from GitHub (raw master)
#   tools/sync-running.sh --from /path    # copy from a local running_page checkout
#
# Downloads go to a temp dir and are JSON-validated BEFORE anything in
# src/data/running is touched, so a failed download or a corrupt file never
# clobbers the committed data. Exits non-zero on any download/parse failure.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
DATA_DIR="$REPO_ROOT/src/data/running"
RAW_BASE="https://raw.githubusercontent.com/macEngine/running_page/master/src/static"
FILES="activities.json annotations.json"

FROM=""
while [ $# -gt 0 ]; do
  case "$1" in
    --from) FROM="${2:-}"; shift 2 ;;
    --from=*) FROM="${1#--from=}"; shift ;;
    -h|--help)
      sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'
      exit 0 ;;
    *) echo "sync-running: unknown argument '$1'" >&2; exit 2 ;;
  esac
done

mkdir -p "$DATA_DIR"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

validate_json() {
  node -e 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))' "$1"
}

activity_count() {
  node -e 'const a = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); process.stdout.write(String(Array.isArray(a) ? a.length : 0))' "$1" 2>/dev/null || echo 0
}

newest_date() {
  node -e 'const a = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); process.stdout.write(Array.isArray(a) ? a.reduce((m, x) => (x && x.start_date_local > m ? x.start_date_local : m), "") || "-" : "-")' "$1" 2>/dev/null || echo "-"
}

# Fetch every file into the temp dir and validate it there.
for f in $FILES; do
  tmp="$TMP_DIR/$f"
  if [ -n "$FROM" ]; then
    src="$FROM/src/static/$f"
    if [ ! -f "$src" ]; then
      echo "sync-running: $src not found" >&2
      exit 1
    fi
    cp "$src" "$tmp"
  else
    if ! curl -fsSL "$RAW_BASE/$f" -o "$tmp"; then
      echo "sync-running: download failed for $f" >&2
      exit 1
    fi
  fi
  if ! validate_json "$tmp"; then
    echo "sync-running: $f did not parse as JSON — keeping existing files" >&2
    exit 1
  fi
done

before=0
if [ -f "$DATA_DIR/activities.json" ]; then
  before="$(activity_count "$DATA_DIR/activities.json")"
fi
after="$(activity_count "$TMP_DIR/activities.json")"
newest="$(newest_date "$TMP_DIR/activities.json")"

# All files validated: now (and only now) move them into place.
for f in $FILES; do
  cp "$TMP_DIR/$f" "$DATA_DIR/$f"
done

echo "running: activities ${before} -> ${after}, newest ${newest}"
