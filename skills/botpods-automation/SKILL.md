---
name: botpods-automation
description: Run BotPods agents on a schedule (cron or one-shot), from signed webhook triggers, and receive outbound webhooks when runs finish or need approval. Use when a task should run without someone sending a message, or when an external system must be notified.
---

# BotPods automation: schedules, triggers, webhooks

Read `botpods-platform` first (auth, IDs, errors, console hand-off). Base URL: `$BOTPODS_API_URL` (default `https://platform.botpods.app/v1`).

Scopes (Operate preset): `schedules:read`/`schedules:write`, `triggers:read`/`triggers:write`, `webhooks:read`/`webhooks:write`.

Three different things:

| | Direction | What it does |
| --- | --- | --- |
| **Schedule** | time -> agent | Runs an agent with a fixed prompt on a cron expression or once. |
| **Trigger** | another system -> agent | A signed URL; each authenticated `POST` runs the agent with the body inserted into a prompt template. |
| **Outbound webhook** | platform -> your server | Signed HTTPS callbacks for run events. |

**Every schedule and trigger run spends money, unattended.** Confirm with the user before creating one: agent, prompt, frequency or caller, and the agent's budget caps (`daily_budget_usd`). Create them against agents with sensible limits. Prefer a one-shot `at` schedule while testing. Deleting is also a confirm-first action.

Automations target a **published** agent and run as the end user who owns them (`x-platform-user-id` selects who). A draft or archived agent gives `404 not_found`; archiving an agent disables its schedules and triggers.

## Schedules

`POST /schedules`: `agent_id`, `timezone` (IANA) and `input` (1 to 16,384 chars) are required, plus exactly one of `cron` (5 fields) or `at` (future ISO-8601 time with `Z` or an offset). Optional `session_mode`: `new_session` (default, fresh session per run) or `reuse_session`.

- Recurring schedules can run at most every 5 minutes.
- `GET /schedules` lists; `DELETE /schedules/{id}` removes. There is no update: delete and recreate.
- `schedule_type` is `recurring` or `once`; the response includes `next_fire_at`.

## Webhook triggers

`POST /triggers`: `agent_id` required; `verify` is `token` (default), `hmac-sha256` or `github` (GitHub-style `X-Hub-Signature-256`); `input_template` must contain `{{payload}}`; `session_mode` as above. The response has the `trigger` (with relative `url` `/hooks/<id>`) and a one-time `secret` (`whsec_...`). **The secret is shown once and is not retrievable.** Tell the user to store it in their own secret manager; never print it back into chat or files.

Calling a trigger (the caller's side), `POST https://platform.botpods.app/hooks/<trigger id>`, body up to 64 KB:

| `verify` | The caller sends |
| --- | --- |
| `token` | `Authorization: Bearer <secret>` |
| `hmac-sha256` | `X-Platform-Timestamp: <unix ms>` and `X-Platform-Signature-256: sha256=<hex HMAC-SHA256 of "<timestamp>.<body>">`; timestamp within 5 minutes |
| `github` | `X-Hub-Signature-256: sha256=<hex HMAC-SHA256 of the body>` |

Send a stable `X-Platform-Delivery-Id` for safe retries (a repeat returns `"duplicate": true`). Limit: 10 deliveries per minute per trigger (`429`). `GET /triggers` lists, `DELETE /triggers/{id}` removes (the URL stops working at once). No update.

## Outbound webhooks

`POST /webhooks`: `url` (public HTTPS, no credentials) required; optional `description`, `events` (default all: `run.completed`, `run.failed`, `run.cancelled`, `run.approval_required`, `run.question_asked`, `run.secret_requested`, `session.assistant_message`, `sandbox.save_failed`, or `*`), `status` (`active` or `paused`). The response includes `signing_secret` once.

Each delivery is a `POST` with JSON `{id, type, tenant_id, created_at, data}` and headers `X-Botpods-Event`, `X-Botpods-Delivery-Id`, `X-Botpods-Signature-256` (`sha256=` plus hex HMAC-SHA256 of the raw body with the signing secret). Respond `2xx` within 8 seconds; failed deliveries are retried up to 6 times. Deduplicate on the delivery id.

- `GET /webhooks`, `GET /webhooks/{id}`, `PATCH /webhooks/{id}` (pause with `{"status": "paused"}`), `DELETE /webhooks/{id}`.
- `POST /webhooks/{id}/rotate` issues a new secret and invalidates the old one immediately: confirm first.
- `GET /webhooks/{id}/deliveries?limit=50` shows delivery status and errors; use it to debug.

Use webhooks instead of holding a stream open (`botpods-sessions`).

## Examples

```bash
export BOTPODS_API_URL="${BOTPODS_API_URL:-https://platform.botpods.app/v1}"
AUTH=(-H "Authorization: Bearer $BOTPODS_API_TOKEN")

# List automations (needs schedules:read, triggers:read, webhooks:read)
curl -sS "$BOTPODS_API_URL/schedules" "${AUTH[@]}"
curl -sS "$BOTPODS_API_URL/triggers" "${AUTH[@]}"
curl -sS "$BOTPODS_API_URL/webhooks" "${AUTH[@]}"

# One-shot schedule (needs schedules:write; confirm first)
curl -sS -X POST "$BOTPODS_API_URL/schedules" "${AUTH[@]}" \
  -H "Content-Type: application/json" \
  -d "{\"agent_id\": \"$AGENT_ID\", \"at\": \"2030-01-01T09:00:00Z\", \"timezone\": \"UTC\", \"input\": \"Post the daily summary.\"}"

# Recurring: weekdays at 09:00 New York time, one shared session
curl -sS -X POST "$BOTPODS_API_URL/schedules" "${AUTH[@]}" \
  -H "Content-Type: application/json" \
  -d "{\"agent_id\": \"$AGENT_ID\", \"cron\": \"0 9 * * 1-5\", \"timezone\": \"America/New_York\", \"input\": \"Post the daily summary.\", \"session_mode\": \"reuse_session\"}"

# Delete a schedule
curl -sS -X DELETE "$BOTPODS_API_URL/schedules/$SCHEDULE_ID" "${AUTH[@]}"

# Webhook trigger with HMAC verification (needs triggers:write; response holds the one-time secret)
curl -sS -X POST "$BOTPODS_API_URL/triggers" "${AUTH[@]}" \
  -H "Content-Type: application/json" \
  -d "{\"agent_id\": \"$AGENT_ID\", \"verify\": \"hmac-sha256\", \"input_template\": \"A new order arrived:\\n{{payload}}\", \"session_mode\": \"new_session\"}"

# Call a trigger as the external system (secret from the caller's own environment)
BODY='{"order_id": 123}'
TS=$(($(date +%s) * 1000))
SIG=$(printf '%s' "$TS.$BODY" | openssl dgst -sha256 -hmac "$TRIGGER_SECRET" -hex | sed 's/^.* //')
curl -sS -X POST "https://platform.botpods.app/hooks/$TRIGGER_ID" \
  -H "X-Platform-Timestamp: $TS" -H "X-Platform-Signature-256: sha256=$SIG" \
  -H "Content-Type: application/json" -d "$BODY"

# Outbound webhook for finished or blocked runs (needs webhooks:write)
curl -sS -X POST "$BOTPODS_API_URL/webhooks" "${AUTH[@]}" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com/hooks/botpods", "events": ["run.completed", "run.failed", "run.approval_required"]}'

# Inspect deliveries
curl -sS "$BOTPODS_API_URL/webhooks/$WEBHOOK_ID/deliveries?limit=20" "${AUTH[@]}"
```

## Related

- https://bot-pods.mintlify.site/guides/automations
- https://bot-pods.mintlify.site/guides/webhooks
