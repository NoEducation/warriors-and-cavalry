#!/usr/bin/env bash
# Prints the protocol version one side speaks, read from its source: the value of the image label `wac.protocol`,
# which deploy.sh compares before putting a game and a server side by side.
#   bash deploy/scripts/protocol-version.sh game     game-engine/src/multiplayer/protocol.ts (PROTOCOL_VERSION)
#   bash deploy/scripts/protocol-version.sh server   backend-server/.../Realtime/ProtocolVersion.cs (Current)
# Exit 1 when the side is unknown or its version is not found.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
case "${1:-}" in
  game)
    file="$root/game-engine/src/multiplayer/protocol.ts"
    pattern='s/^export const PROTOCOL_VERSION = \([0-9][0-9]*\);.*/\1/p'
    ;;
  server)
    file="$root/backend-server/src/WarriorsAndCavalry.Contracts/Realtime/ProtocolVersion.cs"
    pattern='s/^ *public const int Current = \([0-9][0-9]*\);.*/\1/p'
    ;;
  *)
    echo "usage: protocol-version.sh game|server" >&2
    exit 1
    ;;
esac

version="$(sed -n "$pattern" "$file" | tr -d '\r' | head -n 1)"
[[ -n "$version" ]] || { echo "protocol-version: no version found in $file" >&2; exit 1; }
echo "$version"
