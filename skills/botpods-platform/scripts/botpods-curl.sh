#!/usr/bin/env bash
# Small curl wrapper for the BotPods API.
# Usage: botpods-curl.sh METHOD PATH [JSON_BODY]
#   botpods-curl.sh GET /agents?limit=5
#   botpods-curl.sh POST /agents '{"name":"Demo"}'
# Reads BOTPODS_API_TOKEN (required) and BOTPODS_API_URL (default below) from the
# environment. Set BOTPODS_ACTING_USER=tusr_... to send x-platform-user-id.
# The token is never printed.
set -euo pipefail

if [ "$#" -lt 2 ]; then
  echo "usage: $0 METHOD PATH [JSON_BODY]" >&2
  exit 2
fi
if [ -z "${BOTPODS_API_TOKEN:-}" ]; then
  echo "BOTPODS_API_TOKEN is not set. Ask the user to export it in their shell; do not ask them to paste it into chat." >&2
  exit 2
fi

method="$1"
path="$2"
body="${3:-}"
base="${BOTPODS_API_URL:-https://platform.botpods.app/v1}"

args=(-sS -X "$method" "${base%/}/${path#/}" -H "Authorization: Bearer ${BOTPODS_API_TOKEN}")
if [ -n "${BOTPODS_ACTING_USER:-}" ]; then
  args+=(-H "x-platform-user-id: ${BOTPODS_ACTING_USER}")
fi
if [ -n "$body" ]; then
  args+=(-H "Content-Type: application/json" -d "$body")
fi

exec curl "${args[@]}"
