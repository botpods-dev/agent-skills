---
name: botpods-automation
description: Run BotPods agents on a schedule (cron or one-shot), from signed webhook triggers, and receive outbound webhooks when runs finish or need approval. Use when a task should run without someone sending a message, or when an external system must be notified.
---

# BotPods automation: schedules, triggers, webhooks

Read `botpods-platform` first (it covers connecting the MCP server, IDs, errors and the console hand-off). There is no generic API tool. You can list, create and delete schedules, list and delete triggers, and list, read, update (pause or resume) and delete webhooks and read their deliveries. Creating triggers and webhooks and rotating a webhook secret are console only, because the signing secret is shown once: use `botpods_console_guide` and the table in `botpods-platform/references/console.md` (Schedules and webhook triggers, Outbound webhooks).

Scopes (Operate preset): `schedules:read`/`schedules:write`, `triggers:read`/`triggers:write`, `webhooks:read`/`webhooks:write`.

Three different things:

| | Direction | What it does |
| --- | --- | --- |
| **Schedule** | time -> agent | Runs an agent with a fixed prompt on a cron expression or once. |
| **Trigger** | another system -> agent | A signed URL; each authenticated POST request runs the agent with the body inserted into a prompt template. |
| **Outbound webhook** | platform -> your server | Signed HTTPS callbacks for run events. |

**Every schedule and trigger run spends money, unattended.** Confirm with the user before creating one: agent, prompt, frequency or caller, and the agent's budget caps (`daily_budget_usd`). Create them against agents with sensible limits. Prefer a one-shot `at` schedule while testing. Deleting is also a confirm-first action.

Automations target a **published** agent and run as the end user who owns them (over MCP, the signed-in user). A draft or archived agent gives `404 not_found`; archiving an agent disables its schedules and triggers.

## Schedules

`botpods_create_schedule`: `agent_id`, `timezone` (IANA) and `input` (1 to 16,384 chars) are required, plus exactly one of `cron` (5 fields) or `at` (future ISO-8601 time with `Z` or an offset). Optional `session_mode`: `new_session` (default, fresh session per run) or `reuse_session`.

- Recurring schedules can run at most every 5 minutes.
- `botpods_list_schedules` lists; `botpods_delete_schedule` removes. There is no update: delete and recreate.
- `schedule_type` is `recurring` or `once`; the response includes `next_fire_at`.

## Webhook triggers

Creating a trigger is **console only** (there is no tool), because the response carries a one-time signing secret. Send the user to the Automations page. What they set: `agent_id` required; `verify` is `token` (default), `hmac-sha256` or `github` (GitHub-style `X-Hub-Signature-256`); `input_template` must contain the payload placeholder; `session_mode` as above. The trigger gets a relative `url` (the path the external system calls) and a one-time `secret` (`whsec_...`). **The secret is shown once and is not retrievable.** Tell the user to store it in their own secret manager; it never appears in chat, tool results or files.

Calling a trigger (the external caller's side, not an MCP tool): a POST request to the trigger's `url` on the BotPods API host (the console shows the full address), body up to 64 KB:

| `verify` | The caller sends |
| --- | --- |
| `token` | The trigger secret, sent as the Schedules and triggers guide describes |
| `hmac-sha256` | `X-Platform-Timestamp: <unix ms>` and `X-Platform-Signature-256: sha256=<hex HMAC-SHA256 of "<timestamp>.<body>">`; timestamp within 5 minutes |
| `github` | `X-Hub-Signature-256: sha256=<hex HMAC-SHA256 of the body>` |

Send a stable `X-Platform-Delivery-Id` for safe retries (a repeat returns `"duplicate": true`). Limit: 10 deliveries per minute per trigger (`429`). `botpods_list_triggers` lists and `botpods_delete_trigger` (`trigger_id`) removes (the URL stops working at once). No update.

## Outbound webhooks

Creating a webhook is **console only** (there is no tool), because the response includes `signing_secret` once. The user sets: `url` (public HTTPS, no user name or password in it) required; optional `description`, `events` (default all: `run.completed`, `run.failed`, `run.cancelled`, `run.approval_required`, `run.question_asked`, `run.secret_requested`, `session.assistant_message`, `sandbox.save_failed`, or `*`), `status` (`active` or `paused`).

Each delivery is a POST request with JSON `{id, type, tenant_id, created_at, data}` and headers `X-Botpods-Event`, `X-Botpods-Delivery-Id`, `X-Botpods-Signature-256` (`sha256=` plus hex HMAC-SHA256 of the raw body with the signing secret). Respond `2xx` within 8 seconds; failed deliveries are retried up to 6 times. Deduplicate on the delivery id.

- `botpods_list_webhooks`, `botpods_get_webhook`, `botpods_update_webhook` (pause with `status: "paused"`), `botpods_delete_webhook`.
- Rotating the secret is console only: it issues a new secret and invalidates the old one immediately, so tell the user to confirm and do it on the webhooks page.
- `botpods_list_webhook_deliveries` (`webhook_id`, `limit`, e.g. 50) shows delivery status and errors; use it to debug.

Use webhooks instead of holding a stream open (`botpods-sessions`).

## Examples

- List automations (needs `schedules:read`, `triggers:read`, `webhooks:read`): `botpods_list_schedules`, `botpods_list_triggers`, `botpods_list_webhooks`.
- One-shot schedule (needs `schedules:write`; confirm first): `botpods_create_schedule` with `agent_id` "AGENT_ID", `at` "2030-01-01T09:00:00Z", `timezone` "UTC" and `input` "Post the daily summary."
- Recurring, weekdays at 09:00 New York time, one shared session: `botpods_create_schedule` with `agent_id` "AGENT_ID", `cron` "0 9 * * 1-5", `timezone` "America/New_York", `input` "Post the daily summary." and `session_mode` "reuse_session".
- Delete a schedule: `botpods_delete_schedule` with `schedule_id` "SCHEDULE_ID".
- Creating a trigger or an outbound webhook has no tool. Call `botpods_console_guide` (for example with topic `automations` or `webhooks`) and relay the steps; the user creates it and keeps the one-time secret. Afterwards verify with `botpods_list_triggers` or `botpods_list_webhooks`.
- Inspect deliveries: `botpods_list_webhook_deliveries` with `webhook_id` "WEBHOOK_ID" and `limit` 20.
- Pause a webhook (secret rotation is console only): `botpods_update_webhook` with `webhook_id` "WEBHOOK_ID" and `status` "paused".

### Calling a trigger from the external system

This runs on the other system, not through the MCP tools: the caller signs `<timestamp>.<body>` with the trigger secret it was given once, as in the table above, and sends the timestamp and signature headers with the JSON body. The timestamp is in milliseconds and must be within 5 minutes. Guide: the Schedules and triggers guide in the BotPods docs.

## Related

- The Schedules and triggers guide and the Outbound webhooks guide in the BotPods docs.
