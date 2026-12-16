#!/usr/bin/env bash
# Draw Cath arms-out from the shared art module, on a copy: shared/cath is not touched.
# Usage: PYTHON=/path/to/venv/bin/python docs/pilots/cath-3d/make-drawing.sh [out-dir]
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; repo="$(cd "$here/../../.." && pwd)"; out="${1:-$here/out}"
tmp="$(mktemp -d)"; cp -r "$repo/shared/cath" "$tmp/cathsrc"
patch -s "$tmp/cathsrc/cath.ts" "$here/apose.patch"
cat > "$tmp/gen.ts" <<'TS'
import { writeFileSync } from 'node:fs'
import { cathSvg } from './cathsrc/cath'
const svg = cathSvg({ framing: 'full', outfit: 'trench', pose: 'apose', expression: 'smirk' } as never)
  .replace(/<ellipse class="cath-ground"[^>]*>/, '')
  .replace(/<ellipse cx="203" cy="878" rx="80"[^>]*>/, '') // her ground shadow: the generator would model it
writeFileSync(process.argv[2], svg)
TS
(cd "$repo" && npx tsx "$tmp/gen.ts" "$tmp/apose.svg")
NODE_PATH="$repo/node_modules" node "$here/rasterise.cjs" "$tmp/apose.svg" "$repo/shared/cath/cath.css" "$tmp/apose-raw.png" 1500 transparent
"${PYTHON:-python3}" "$here/square.py" "$tmp/apose-raw.png" "$out"
rm -rf "$tmp"
