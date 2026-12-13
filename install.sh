#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_DIR="${OPENCODE_CONFIG_DIR:-$HOME/.config/opencode}"
MANIFEST="$CONFIG_DIR/.atillayalcin-ai-os-manifest.json"
MODE="symlink"
ACTION="install"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --copy) MODE="copy"; shift ;;
    --check) ACTION="check"; shift ;;
    --uninstall) ACTION="uninstall"; shift ;;
    --config-dir) CONFIG_DIR="$2"; MANIFEST="$CONFIG_DIR/.atillayalcin-ai-os-manifest.json"; shift 2 ;;
    -h|--help)
      echo "Usage: ./install.sh [--copy] [--check] [--uninstall] [--config-dir PATH]"
      exit 0
      ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done

check_opencode_version() {
  if ! command -v opencode >/dev/null 2>&1; then
    echo "[WARN] 'opencode' binary not found on PATH. Install OpenCode 2.x before starting a session."
    return 0
  fi
  local ver
  ver="$(opencode --version 2>/dev/null || true)"
  if [[ "$ver" =~ (^|[^0-9])1\. ]]; then
    echo "[ERROR] OpenCode 1.x detected ($ver). ATILLAYALCIN_AI_OS v321.0.0 requires OpenCode 2.x." >&2
    exit 1
  fi
  echo "[OK] OpenCode detected: ${ver:-unknown}"
}

install_item() {
  local src="$1"
  local dst="$2"
  mkdir -p "$(dirname "$dst")"
  if [[ -L "$dst" || -e "$dst" ]]; then
    rm -rf "$dst"
  fi
  if [[ "$MODE" == "symlink" ]]; then
    ln -s "$src" "$dst"
  else
    cp -R "$src" "$dst"
  fi
}

if [[ "$ACTION" == "uninstall" ]]; then
  if [[ ! -f "$MANIFEST" ]]; then
    echo "[INFO] No manifest found at $MANIFEST. Nothing removed."
    exit 0
  fi
  python3 - "$MANIFEST" <<'PY'
import json, os, shutil, sys
from pathlib import Path
manifest = Path(sys.argv[1])
data = json.loads(manifest.read_text(encoding="utf-8"))
for p in data.get("installed", []):
    target = Path(p)
    if target.is_symlink() or target.is_file():
        target.unlink()
    elif target.is_dir():
        shutil.rmtree(target)
manifest.unlink()
print(f"[OK] Uninstalled {len(data.get('installed', []))} managed items.")
PY
  exit 0
fi

if [[ "$ACTION" == "check" ]]; then
  check_opencode_version
  if [[ ! -f "$MANIFEST" ]]; then
    echo "[FAIL] Manifest not found at $MANIFEST" >&2
    exit 1
  fi
  python3 - "$MANIFEST" <<'PY'
import json, sys
from pathlib import Path
data = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
missing = [p for p in data.get("installed", []) if not Path(p).exists()]
if missing:
    print("[FAIL] Missing installed paths:", missing, file=sys.stderr)
    sys.exit(1)
print(f"[OK] Verified {len(data.get('installed', []))} managed items ({data.get('mode')}).")
PY
  exit 0
fi

check_opencode_version
mkdir -p "$CONFIG_DIR/agents" "$CONFIG_DIR/commands" "$CONFIG_DIR/skills" "$CONFIG_DIR/team"

INSTALLED=()

for f in "$SCRIPT_DIR"/agents/*.md; do
  base="$(basename "$f")"
  dst="$CONFIG_DIR/agents/$base"
  install_item "$f" "$dst"
  INSTALLED+=("$dst")
done

for f in "$SCRIPT_DIR"/commands/*.md; do
  base="$(basename "$f")"
  dst="$CONFIG_DIR/commands/$base"
  install_item "$f" "$dst"
  INSTALLED+=("$dst")
done

for d in "$SCRIPT_DIR"/skills/aios-*; do
  base="$(basename "$d")"
  dst="$CONFIG_DIR/skills/$base"
  install_item "$d" "$dst"
  INSTALLED+=("$dst")
done

install_item "$SCRIPT_DIR/team.yaml" "$CONFIG_DIR/team.yaml"
INSTALLED+=("$CONFIG_DIR/team.yaml")

install_item "$SCRIPT_DIR/team/AGENTS.md" "$CONFIG_DIR/team/AGENTS.md"
INSTALLED+=("$CONFIG_DIR/team/AGENTS.md")

python3 - "$MANIFEST" "$MODE" "${INSTALLED[@]}" <<'PY'
import json, sys
from pathlib import Path
manifest = Path(sys.argv[1])
mode = sys.argv[2]
items = sys.argv[3:]
manifest.write_text(json.dumps({"package": "ATILLAYALCIN_AI_OS", "version": "321.0.0", "mode": mode, "installed": items}, indent=2) + "\n", encoding="utf-8")
PY

echo "[OK] ATILLAYALCIN_AI_OS v321.0.0 installed ($MODE) into $CONFIG_DIR (${#INSTALLED[@]} items)."
echo ""
echo "Recommended snippet for $CONFIG_DIR/opencode.json (not modified automatically):"
echo '  { "default_agent": "orchestrator" }'
