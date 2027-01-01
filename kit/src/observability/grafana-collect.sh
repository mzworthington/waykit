#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
set -a
# shellcheck disable=SC1091
source "$DIR/ingest.env"
set +a

COLLECTOR=""
if command -v otelcol-contrib >/dev/null 2>&1; then
  COLLECTOR="$(command -v otelcol-contrib)"
elif [ -x "${HOME}/.local/bin/otelcol-contrib" ]; then
  COLLECTOR="${HOME}/.local/bin/otelcol-contrib"
else
  echo "otelcol-contrib is not on PATH or in ~/.local/bin." >&2
  exit 1
fi

exec "$COLLECTOR" --config "$DIR/collector.yaml"
