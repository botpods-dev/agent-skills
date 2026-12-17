---
name: botpods-automation
description: Run BotPods agents on a schedule (cron or one-shot), from signed webhook triggers, and receive outbound webhooks when runs finish or need approval. Use when a task should run without someone sending a message, or when an external system must be notified.
---

# BotPods automation: schedules, triggers, webhooks

Read `botpods-platform` first (it covers connecting the MCP server, IDs, errors and the console hand-off). Operations are shown as REST paths; `botpods_list_schedules` and `botpods_create_schedule` are curated tools, everything else uses `botpods_api_get`, `botpods_api_write` and `botpods_api_delete` with `/v1/...` paths.

Scopes (Operate preset): `schedules:read`/`schedules:write`, `triggers:read`/`triggers:write`, `webhooks:read`/`webhooks:write`.

Three different things:

| | Direction | What it does |
| --- | --- | --- |
| **Schedule** | time -> agent | Runs an agent with a fixed prompt on a cron expression or once. |
| **Trigger** | another system -> agent | A signed URL; each authenticated `POST` runs the agent with the body inserted into a prompt template. |
| **Outbound webhook** | platform -> your server | Signed HTTPS callbacks for run events. |

**Every schedule and trigger run spends money, unattended.** Confirm with the user before creating one: agent, prompt, frequency or caller, and the agent's budget caps (`daily_budget_usd`). Create them against agents with sensible limits. Prefer a one-shot `at` schedule while testing. Deleting is also a confirm-first action.

Automations target a **published** agent and run as the end user who owns them (over MCP, the signed-in user). A draft or archived agent gives `404 not_found`; archiving an agent disables its schedules and triggers.

## Schedules

`POST /v1/schedules` (`botpods_create_schedule`): `agent_id`, `timezone` (IANA) and `input` (1 to 16,384 chars) are required, plus exactly one of `cron` (5 fields) or `at` (future ISO-8601 time with `Z` or an offset). Optional `session_mode`: `new_session` (default, fresh session per run) or `reuse_session`.

- Recurring schedules can run at most every 5 minutes.
- `botpods_list_schedules` lists; `DELETE /v1/schedules/{id}` (`botpods_api_delete`) removes. There is no update: delete and recreate.
- `schedule_type` is `recurring` or `once`; the response includes `next_fire_at`.

## Webhook triggers

`POST /v1/triggers`: `agent_id` required; `verify` is `token` (default), `hmac-sha256` or `github` (GitHub-style `X-Hub-Signature-256`); `input_template` must contain `{{payload}}`; `session_mode` as above. The response has the `trigger` (with relative `url` `/hooks/<id>`) and a one-time `secret` (`whsec_...`). **The secret is shown once and is not retrievable.** The tool result contains it, so the user sees it once; tell them to store it in their own secret manager and never repeat it in chat or write it to files.

Calling a trigger (the external caller's side, not an MCP tool), `POST https://platform.botpods.app/hooks/<trigger id>`, body up to 64 KB:

| `verify` | The caller sends |
| --- | --- |
| `token` | `Authorization: Bearer <trigger secret>` |
| `hmac-sha256` | `X-Platform-Timestamp: <unix ms>` and `X-Platform-Signature-256: sha256=<hex HMAC-SHA256 of "<timestamp>.<body>">`; timestamp within 5 minutes |
| `github` | `X-Hub-Signature-256: sha256=<hex HMAC-SHA256 of the body>` |

Send a stable `X-Platform-Delivery-Id` for safe retries (a repeat returns `"duplicate": true`). Limit: 10 deliveries per minute per trigger (`429`). `GET /v1/triggers` lists, `DELETE /v1/triggers/{id}` removes (the URL stops working at once). No update.

## Outbound webhooks

`POST /v1/webhooks`: `url` (public HTTPS, no credentials) required; optional `description`, `events` (default all: `run.completed`, `run.failed`, `run.cancelled`, `run.approval_required`, `run.question_asked`, `run.secret_requested`, `session.assistant_message`, `sandbox.save_failed`, or `*`), `status` (`active` or `paused`). The response includes `signing_secret` once.

Each delivery is a `POST` with JSON `{id, type, tenant_id, created_at, data}` and headers `X-Botpods-Event`, `X-Botpods-Delivery-Id`, `X-Botpods-Signature-256` (`sha256=` plus hex HMAC-SHA256 of the raw body with the signing secret). Respond `2xx` within 8 seconds; failed deliveries are retried up to 6 times. Deduplicate on the delivery id.

- `GET /v1/webhooks`, `GET /v1/webhooks/{id}`, `PATCH /v1/webhooks/{id}` (pause with `{"status": "paused"}`), `DELETE /v1/webhooks/{id}`.
- `POST /v1/webhooks/{id}/rotate` issues a new secret and invalidates the old one immediately: confirm first.
- `GET /v1/webhooks/{id}/deliveries` (query `limit`, e.g. 50) shows delivery status and errors; use it to debug.

Use webhooks instead of holding a stream open (`botpods-sessions`).

## Examples

List automations (needs `schedules:read`, `triggers:read`, `webhooks:read`):

```text
botpods_list_schedules {}
botpods_api_get {"path": "/v1/triggers"}
botpods_api_get {"path": "/v1/webhooks"}
```

One-shot schedule (needs `schedules:write`; confirm first):

```text
botpods_create_schedule {"agent_id": "AGENT_ID", "at": "2030-01-01T09:00:00Z", "timezone": "UTC", "input": "Post the daily summary."}
```

Recurring: weekdays at 09:00 New York time, one shared session:

```text
botpods_create_schedule {"agent_id": "AGENT_ID", "cron": "0 9 * * 1-5", "timezone": "America/New_York", "input": "Post the daily summary.", "session_mode": "reuse_session"}
```

Delete a schedule:

```text
botpods_api_delete {"path": "/v1/schedules/SCHEDULE_ID"}
```

Webhook trigger with HMAC verification (needs `triggers:write`; the response holds the one-time secret):

```text
botpods_api_write {"method": "POST", "path": "/v1/triggers", "body": {"agent_id": "AGENT_ID", "verify": "hmac-sha256", "input_template": "A new order arrived:\n{{payload}}", "session_mode": "new_session"}}
```

Outbound webhook for finished or blocked runs (needs `webhooks:write`):

```text
botpods_api_write {"method": "POST", "path": "/v1/webhooks", "body": {"url": "https://example.com/hooks/botpods", "events": ["run.completed", "run.failed", "run.approval_required"]}}
```

Inspect deliveries:

```text
botpods_api_get {"path": "/v1/webhooks/WEBHOOK_ID/deliveries", "query": {"limit": 20}}
```

Pause a webhook, or rotate its secret (rotation invalidates the old one at once; confirm first):

```text
botpods_api_write {"method": "PATCH", "path": "/v1/webhooks/WEBHOOK_ID", "body": {"status": "paused"}}
botpods_api_write {"method": "POST", "path": "/v1/webhooks/WEBHOOK_ID/rotate"}
```

### Calling a trigger from the external system

This runs on the other system, not through the MCP tools. It signs `<timestamp>.<body>` with the trigger secret you were given once (placeholders in capitals):

```bash
printf '%s' '1767225600000.{"order_id": 123}' | openssl dgst -sha256 -hmac 'YOUR_TRIGGER_SECRET' -hex
curl -sS -X POST "https://platform.botpods.app/hooks/TRIGGER_ID" \
  -H "X-Platform-Timestamp: 1767225600000" \
  -H "X-Platform-Signature-256: sha256=HEX_SIGNATURE_FROM_ABOVE" \
  -H "Content-Type: application/json" -d '{"order_id": 123}'
```

Replace `1767225600000` with the current timestamp in milliseconds (it must be within 5 minutes), and `HEX_SIGNATURE_FROM_ABOVE` with the hex digest printed by the first command. For a `token` trigger send `-H "Authorization: Bearer YOUR_TRIGGER_SECRET"` instead.

## Related

- https://docs.botpods.app/guides/automations
- https://docs.botpods.app/guides/webhooks
