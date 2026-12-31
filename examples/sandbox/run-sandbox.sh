#!/usr/bin/env bash
# ATILLAYALCIN_AI_OS v501.0.0 — Zero-Trust Docker Sandbox Launcher (Linux/macOS)
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORKSPACE="${PWD}"
IMAGE="aios-sandbox:v501"
ALLOW_OLLAMA=0
BUILD_IMG=0
MEMORY="4g"
CPUS="4"
PIDS_LIMIT="256"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --workspace) WORKSPACE="$2"; shift 2 ;;
    --image) IMAGE="$2"; shift 2 ;;
    --allow-ollama) ALLOW_OLLAMA=1; shift ;;
    --build) BUILD_IMG=1; shift ;;
    --memory) MEMORY="$2"; shift 2 ;;
    --cpus) CPUS="$2"; shift 2 ;;
    --) shift; break ;;
    *) break ;;
  esac
done

ABS_WS="$(cd "$WORKSPACE" && pwd)"

if [[ "$BUILD_IMG" -eq 1 ]] || [[ -z "$(docker images -q "$IMAGE")" ]]; then
  echo "[SANDBOX] Building hardened image $IMAGE ..."
  docker build -f "${SCRIPT_DIR}/Dockerfile.sandbox" -t "$IMAGE" "$SCRIPT_DIR"
fi

NET_ARGS=(--network none)
if [[ "$ALLOW_OLLAMA" -eq 1 ]]; then
  NET_ARGS=(--network bridge --add-host=host.docker.internal:host-gateway -e OLLAMA_HOST=http://host.docker.internal:11434)
  echo "[SANDBOX] Mode: LOCAL-OLLAMA-BRIDGE (workspace=$ABS_WS)"
else
  echo "[SANDBOX] Mode: AIR-GAPPED (--network none, workspace=$ABS_WS)"
fi

exec docker run --rm -it \
  --user 10001:10001 \
  --read-only \
  --cap-drop=ALL \
  --security-opt=no-new-privileges:true \
  --pids-limit "$PIDS_LIMIT" \
  --memory "$MEMORY" \
  --cpus "$CPUS" \
  --tmpfs /tmp:rw,noexec,nosuid,size=512m \
  -v "${ABS_WS}:/workspace:rw" \
  -w /workspace \
  "${NET_ARGS[@]}" \
  "$IMAGE" "$@"
