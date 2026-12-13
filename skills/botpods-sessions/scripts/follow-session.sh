#!/usr/bin/env bash
# Follow a BotPods session over Server-Sent Events and print one line per event.
# Usage: follow-session.sh SESSION_ID [AFTER_SEQ]
# Reads BOTPODS_API_TOKEN (required) and BOTPODS_API_URL (default below).
# Reconnects automatically (the stream closes after about 5 minutes) and exits
# when a run.finished event arrives. The token is never printed.
set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "usage: $0 SESSION_ID [AFTER_SEQ]" >&2
  exit 2
fi
if [ -z "${BOTPODS_API_TOKEN:-}" ]; then
  echo "BOTPODS_API_TOKEN is not set. Ask the user to export it in their shell." >&2
  exit 2
fi

session="$1"
after="${2:-0}"
base="${BOTPODS_API_URL:-https://platform.botpods.app/v1}"
extra=()
if [ -n "${BOTPODS_ACTING_USER:-}" ]; then
  extra+=(-H "x-platform-user-id: ${BOTPODS_ACTING_USER}")
fi

while true; do
  finished=0
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      id:*) after="${line#id: }" ;;
      event:*) kind="${line#event: }" ;;
      '{'*) echo "$line" >&2; exit 1 ;; # a JSON error body, not an event stream
      data:*)
        printf '%s %s\n' "${kind:-event}" "${line#data: }"
        if [ "${kind:-}" = "run.finished" ]; then finished=1; fi
        ;;
    esac
  done < <(curl -sS -N "${base%/}/sessions/${session}/stream?after=${after}" \
             -H "Authorization: Bearer ${BOTPODS_API_TOKEN}" ${extra[@]+"${extra[@]}"})
  if [ "$finished" = "1" ]; then exit 0; fi
  sleep 1
done
