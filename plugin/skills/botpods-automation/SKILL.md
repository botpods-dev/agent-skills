---
name: botpods-automation
description: Run BotPods agents on a schedule (recurring or one-shot), from signed webhook triggers, and receive outbound webhooks when runs finish or need approval. Use when a task should run without someone sending a message, or when an external system must be notified.
---

# BotPods automation: schedules, triggers, webhooks

See `botpods-platform` for the MCP connection, IDs, errors and the console hand-off. There is no generic API tool. You can list, create and delete schedules, list and delete triggers, and list, read, update (pause or resume) and delete webhooks and read their deliveries. Creating triggers and webhooks and rotating a webhook secret are console only, because the signing secret is shown once: use `botpods_console_guide` and the table in `botpods-platform/references/console.md` (Schedules and webhook triggers, Outbound webhooks).

Scopes (Operate preset): `schedules:read`/`schedules:write`, `triggers:read`/`triggers:write`, `webhooks:read`/`webhooks:write`.

Three different things:

| | Direction | What it does |
| --- | --- | --- |
| **Schedule** | time -> agent | Runs an agent with a fixed prompt on a recurring schedule or once. |
| **Trigger** | another system -> agent | A signed web address; each authenticated call from the other system runs the agent with the payload inserted into a prompt template. |
| **Outbound webhook** | platform -> your server | Signed callbacks to the user's server for run events. |

**Every schedule and trigger run spends money, unattended.** Confirm with the user before creating one: agent, prompt, frequency or caller, and the agent's budget caps (`daily_budget_usd`). Create them against agents with sensible limits. Prefer a one-shot `at` schedule while testing. Deleting is also a confirm-first action.

Automations target a **published** agent and run as the end user who owns them (over MCP, the signed-in user). A draft or archived agent gives `404 not_found`; archiving an agent disables its schedules and triggers.

## Schedules

`botpods_create_schedule`: `agent_id`, `timezone` (an IANA zone name) and `input` (1 to 16,384 chars) are required, plus exactly one of `cron` (a standard five-field recurrence) or `at` (a future date and time with a zone or offset). Optional `session_mode`: `new_session` (default, fresh session per run) or `reuse_session`.

- Recurring schedules can run at most every 5 minutes.
- `botpods_list_schedules` lists; `botpods_delete_schedule` removes. There is no update: delete and recreate.
- `schedule_type` is `recurring` or `once`; the response includes `next_fire_at`.

## Webhook triggers

Creating a trigger is **console only** (there is no tool), because the response carries a one-time signing secret. Send the user to the Automations page. The secret is shown once and is not retrievable: tell the user to store it in their own secret manager; it never appears in chat, tool results or files.

How an external system calls and signs a trigger is for the user to follow in the Schedules and triggers guide of the BotPods docs; you do not need those details. `botpods_list_triggers` lists triggers and `botpods_delete_trigger` (`trigger_id`) removes one (it stops working at once). There is no update.

## Outbound webhooks

Creating a webhook is **console only** (there is no tool), because the response includes a signing secret once. The user chooses the destination address (public and secure), an optional description, which run and session events to send (default all) and whether it starts active or paused. Verifying and deduplicating deliveries is covered in the Outbound webhooks guide of the BotPods docs, for the user.

- `botpods_list_webhooks`, `botpods_get_webhook`, `botpods_update_webhook` (pause or resume with `status`), `botpods_delete_webhook`.
- Rotating the secret is console only: it issues a new secret and invalidates the old one immediately, so tell the user to confirm and do it on the webhooks page.
- `botpods_list_webhook_deliveries` (`webhook_id`, `limit`) shows delivery status and errors; use it to debug.

Webhooks avoid holding a poll loop open (`botpods-sessions`).

## Examples

Each bullet describes one tool call.

- List automations (needs `schedules:read`, `triggers:read`, `webhooks:read`): `botpods_list_schedules`, `botpods_list_triggers`, `botpods_list_webhooks`.
- One-shot schedule (needs `schedules:write`; confirm first): `botpods_create_schedule` with `agent_id` AGENT_ID, `at` set to a future date and time the user chose, `timezone` UTC and `input` "Post the daily summary."
- Recurring, on weekday mornings in New York, one shared session: `botpods_create_schedule` with `agent_id` AGENT_ID, `cron` set to the five-field recurrence for weekdays at nine, `timezone` America/New_York, the same `input` and `session_mode` reuse_session. Confirm the timing with the user.
- Delete a schedule: `botpods_delete_schedule` with `schedule_id` SCHEDULE_ID.
- Creating a trigger or an outbound webhook has no tool. Call `botpods_console_guide` (for example with topic automations or webhooks) and relay the steps; the user creates it and keeps the one-time secret. Afterwards verify with `botpods_list_triggers` or `botpods_list_webhooks`.
- Inspect deliveries: `botpods_list_webhook_deliveries` with `webhook_id` WEBHOOK_ID and `limit` 20.
- Pause a webhook (secret rotation is console only): `botpods_update_webhook` with `webhook_id` WEBHOOK_ID and `status` paused.

## Related

- The user can find more in the Schedules and triggers guide and the Outbound webhooks guide of the BotPods docs.
