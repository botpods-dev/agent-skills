---
name: botpods-platform
description: Core concepts, MCP connection, errors, pagination and resource IDs for the BotPods platform, used through the BotPods MCP tools (botpods_*). Use first whenever a task involves BotPods agents, sessions, runs, MCP connections, secrets or automations, or when a BotPods tool call fails.
---

# BotPods platform (core)

BotPods runs AI agents in sandboxes and exposes everything through one API. This skill is the starting point: read it first, then use the specialised skills (`botpods-agents`, `botpods-sessions`, `botpods-connections`, `botpods-automation`, `botpods-sandbox-pools`). You work through the BotPods MCP tools; the operations below are named by their REST path (for example `POST /v1/sessions`) as documentation; you call the named tools listed below.

## Using the BotPods MCP tools

The hosted MCP server is `https://platform.botpods.app/mcp`. It signs the user in with OAuth in the browser: you never handle, ask for or reference a token. The tool names start with `botpods_`.

**If the `botpods_*` tools are missing**, tell the user to connect the server. The Claude Code plugin adds it automatically; otherwise they add `https://platform.botpods.app/mcp` as a remote (HTTP) MCP server in their client and authenticate. In the browser they pick a tenant and an access level. You then act as that user, with their role narrowed to what was granted. Governance can never be granted. The user can revoke the connection in the console under Connect your agent, Connected apps.

The tools you see are filtered by the scopes granted to the connection.

There is no generic API tool: every operation has a named tool, and anything without one is done by the user in the console. The tools take path ids as named below (`agent_id`, `session_id`, `run_id`, `call_id`, `connection_id`, ...), with body fields and query parameters flattened next to them:

- Agents: `botpods_list_agents`, `botpods_get_agent` (`agent_id`), `botpods_create_agent`, `botpods_update_agent` (`agent_id`), `botpods_publish_agent` (`agent_id`), `botpods_archive_agent` (`agent_id`), `botpods_list_models`, `botpods_list_model_catalog`, `botpods_list_model_endpoints` (`model`)
- Environments: `botpods_list_environments`, `botpods_get_environment` (`environment_id`), `botpods_create_environment`, `botpods_update_environment` (`environment_id`), `botpods_delete_environment` (`environment_id`)
- Sessions: `botpods_list_sessions`, `botpods_get_session` (`session_id`), `botpods_create_session`, `botpods_send_message` (`session_id`), `botpods_get_session_history` (`session_id`), `botpods_get_session_events` (`session_id`, `after`, `wait_seconds` 0-10; the previous result's `last` is the next `after`; there is no SSE or WebSocket over MCP), `botpods_list_session_files` (`session_id`), `botpods_list_session_security_events` (`session_id`), `botpods_delete_session` (`session_id`)
- Runs: `botpods_get_run` (`run_id`), `botpods_approve_run` (`run_id`, `call_id`, optional `allow_always`), `botpods_reject_run` (`run_id`, `call_id`), `botpods_answer_run` (`run_id`, `call_id`, `answers`), `botpods_dismiss_run_secret` (`run_id`, `call_id`), `botpods_cancel_run` (`run_id`)
- Connections: `botpods_list_connections`, `botpods_get_connection` (`connection_id`), `botpods_create_connection`, `botpods_discover_connection_tools` (`connection_id`), `botpods_approve_connection_tools` (`connection_id`), `botpods_get_connection_permissions` (`connection_id`), `botpods_update_connection_permissions` (`connection_id`, `revision`, `tools`), `botpods_authorize_connection` (`connection_id`), `botpods_delete_connection` (`connection_id`)
- Secrets: `botpods_list_secrets` (names and policies only, never values), `botpods_delete_secret` (`secret_name`)
- Schedules: `botpods_list_schedules`, `botpods_create_schedule`, `botpods_delete_schedule` (`schedule_id`)
- Triggers: `botpods_list_triggers`, `botpods_delete_trigger` (`trigger_id`)
- Webhooks: `botpods_list_webhooks`, `botpods_get_webhook` (`webhook_id`), `botpods_update_webhook` (`webhook_id`), `botpods_delete_webhook` (`webhook_id`), `botpods_list_webhook_deliveries` (`webhook_id`)
- Usage: `botpods_get_usage`, `botpods_list_usage_by_agent`, `botpods_list_usage_by_actor`, `botpods_list_billable_runs`, `botpods_list_compute_usage`, `botpods_list_egress_usage`
- Console hand-off: `botpods_console_guide {topic?}` gives console links and steps; use it proactively when a task needs the console.

Console only (no tool exists; send the user to the console with `botpods_console_guide` and the table in `references/console.md`): anything that sets or returns a secret value (storing secret values, creating triggers, whose signing secret is shown once, creating webhooks, rotating a webhook secret, sandbox pool registration tokens), tenant runtime defaults, budgets, managed end users, sandbox pools, the default environment, local MCP pool placement, the audit log, plan limits, and saving browser sessions.

Not available over MCP: token exchange, WebSocket and SSE streams, binary file transfers, the pool connector protocol, and governance (members, roles, service accounts, tenant configuration). Over MCP you act as the signed-in user; acting as an end user with `x-platform-user-id` is a REST and service-account feature only.

When a tool error includes a `console` object (`url`, `steps`, `docs_url`), relay it to the user as is, then offer to continue.

**When a tool call fails with `insufficient_scope`**, the scope was not granted to this connection. Tell the user to reconnect with a wider access level: in Claude Code reconnect the `botpods` server from the MCP server list and authenticate again (or remove and re-add the server), or revoke the connection in the console (Connect your agent, Connected apps) and sign in again. **When the user's role lacks the permission**, ask a tenant admin to change it.

## Running without MCP (CI and scripts)

Only for headless runs where the OAuth sign-in is not possible. OAuth tokens work only on the MCP server, not on the REST API, so REST uses a service-account token (format `bp_tok_<kid>.<secret>`) sent as `Authorization: Bearer`. REST base URL: `https://platform.botpods.app/v1`; every request carries the header `Authorization: Bearer` followed by the token.

**Never ask the user to paste a token into the chat, and never print, log or write one to a file.** The user keeps it in their CI secret store.

A human creates the token once in the console (an API cannot create service accounts, by design):

1. Roles: create a role with the minimum scopes (see [Scope presets](#scope-presets)).
2. Service accounts: create one and attach the role.
3. In the service account's drawer, generate an API token with an expiry.

Deep links and steps: `references/console.md`. Guide: https://docs.botpods.app/guides/agents/connect-your-agent

## Concepts

| Concept | What it is |
| --- | --- |
| Tenant | The workspace. Every token belongs to exactly one tenant, so requests never name a tenant. |
| Agent | A reusable definition: model, prompt, tools, MCP grants, secrets, limits. Status `draft`, `published`, `archived`. Only published agents run. |
| Environment | A sandbox preset (workspace size, browser, persistence) an agent runs in. |
| Session | A conversation with one published agent. |
| Run | One turn of an agent working on one message. Statuses: `queued`, `running`, `waiting_approval`, `completed`, `failed`, `cancelled`. |
| End user (`tusr_*`) | The identity an agent runs for. Agents, sessions, connections, secrets, schedules and triggers belong to one. |
| Service account | Your non-human API identity, with role bindings (scopes) and a rate limit. |

More: https://docs.botpods.app/guides/concepts

## Resource ID formats

Treat IDs as opaque strings returned by the API; never build them yourself.

| Resource | Format |
| --- | --- |
| Agent | `agt-<uuid>` |
| Environment | `env_<24 hex>` |
| MCP connection | `mcp_<24 alphanumeric>` |
| Schedule | `sch_<24 alphanumeric>` |
| Trigger | `trg_<24 alphanumeric>` |
| Webhook endpoint | `whk_<24 hex>` |
| End user | `tusr_<24 hex>` |
| Service account | `sa_<24 hex>` |
| Sandbox pool | `hosted` or `sbp_<id>` |
| Session | `ses-<uuid>` (older ones may differ) |
| Run | returned as `run.id` |
| Secret | addressed by name (letters, digits, `_`, starts with a letter, max 64) |
| Model | `vendor/model` (for example `anthropic/claude-sonnet-4.5`); list with `botpods_list_models` |

## Conventions

- JSON in and out. Success responses have `"ok": true`; errors have `{"ok": false, "error": {"code", "message"}}`. Branch on `error.code`, not `message`.
- **Pagination**: list endpoints take `limit` (1 to 200) and return `next_cursor`; send it back as `cursor` until it is `null`. Without `limit`, `GET /v1/agents` returns everything.
- **Acting as an end user** (REST and service accounts only): send `x-platform-user-id: tusr_...` to act as that user. Without it a service account acts as the tenant's default user. Over MCP you act as the signed-in user. List endpoints return the acting user's items; add `all_users=1` to list across users.
- Timestamps are epoch milliseconds. Request bodies use snake_case; some response objects (a session, a run) use camelCase.
- Rate limits: `429` with a `Retry-After` header (seconds). Wait, then retry.
- Spend: `402` means a budget is exhausted (`error.limit_usd`, `error.used_usd`).

## Errors and fixes

| Status / code | Meaning | What to do |
| --- | --- | --- |
| `401 unauthenticated` / `invalid_token` | Over MCP: the sign-in expired or was revoked. Over REST: the token is missing, malformed, expired or revoked. | MCP: the user reconnects the server in their client and authenticates (or signs in again after revoking under Connect your agent, Connected apps). REST: check the `Authorization: Bearer` header is sent; if the token expired or was revoked, the user creates a new one (console, Service accounts). |
| `403 insufficient_scope` | The scope this operation needs was not granted: to this MCP connection, or to the token's role. | Name the missing scope to the user. MCP: reconnect with a wider access level (reconnect the server, authenticate again). REST: add it to the role or use a wider preset. See [Operations you can't do](#operations-you-cant-do--send-the-user-to-the-console). |
| `403 forbidden_resource` / `agent_access_denied` | The scope is granted, but the role binding is restricted to other agents or users. | The user widens the binding's restriction in the console. |
| `403 acting_user_denied` | The `x-platform-user-id` user does not exist, is inactive, or is outside the binding (REST only). | Drop the header, or ask the user to pick an active one the binding allows. |
| `403 limit_exceeded` / `hosted_compute_not_entitled` | The plan does not include this. | Send the user to Plan & limits in the console. |
| `404 not_found` | Wrong ID, wrong acting user, or the agent is not published. | List the resource first; check the agent status (and `x-platform-user-id` on REST). |
| `409 *` | State conflict, for example `agent_archived`, `environment_required`, `run_not_waiting`, `revision_conflict`. | Read the current state, then retry with fresh data. |
| `400 invalid_request` / `unknown_field` | Bad body. `error.field` names the field. | Fix the field; do not retry unchanged. |
| `402 *_budget_exceeded` | A spend cap is used up. | Tell the user; caps are changed in the console under Usage & budgets. |
| `429` | Rate limited. | Wait for `Retry-After`, retry. |
| `5xx` | Upstream or server failure. | Retry later with backoff. |

Full list: https://docs.botpods.app/guides/errors

## Scope presets

Ask the user for the smallest preset that covers the task. Over MCP the user picks an access level when connecting; for REST, scopes are granted through a role in the console.

| Preset | Scopes |
| --- | --- |
| Read-only | Every `*:read` scope plus `usage:read`: `agents:read`, `sessions:read`, `environments:read`, `connections:read`, `secrets:read`, `schedules:read`, `triggers:read`, `users:read`, `webhooks:read`, `usage:read`, `audit:read`, `runtime_settings:read`, `user_budgets:read`, `sandbox_pools:read` |
| Build | Read-only plus `agents:write`, `environments:write`, `connections:write`, `secrets:write` |
| Operate | Build plus `sessions:write`, `runs:write`, `schedules:write`, `triggers:write`, `webhooks:write` |

Build can create and publish agents but cannot start sessions; Operate is needed to chat with, test or schedule an agent. Secret values are write-only: `secrets:read` lists names and policies, never values. Scope-by-endpoint detail: `references/scopes.md`.

## Safety rules

- Prefer read calls first: list agents, environments, connections and models to learn what exists before creating anything.
- Before any destructive or costly call, state what you will do and get the user's explicit confirmation: archiving or deleting anything, cancelling a run, creating or deleting schedules and triggers, creating or rotating secrets, creating sessions or sending messages (they spend money), changing tenant defaults.
- Never put secret values in prompts, files, logs, chat or tool arguments. Secrets are write-only; the user enters the value in the console (`references/console.md`, Secrets vault).
- Create with the minimum: smallest model that works, limits (`limits.max_turns`, `daily_budget_usd`) on new agents.

## Operations you can't do — send the user to the console

Some things are intentionally not available through the API: team members and invites, roles, service accounts and tokens, tenant configuration (including the model-provider key), the "Connect your agent" access flow, plan limits, tenant budget caps and the audit log UI. Other times a call is denied (`403`) or a feature is missing from the connection's scope.

**Never stop at the error.** Do all of the following:

1. Tell the user why it cannot be done here (for example "service accounts can only be managed in the console" or "this connection lacks `agents:write`").
2. Give the exact place: the deep link on `https://platform.botpods.app`, a few short steps, and the docs how-to link. Take them from the table in `references/console.md`.
3. Offer to continue once they are done, and say how you will verify (for example re-run `botpods_list_agents`).
4. If a tool error or `botpods_console_guide` returns a `console` object, prefer it over the table; fall back to `references/console.md` otherwise.

Example reply: "I can't create roles through the API. Open https://platform.botpods.app/roles, click Create Role, choose the Build preset scopes, then attach the role to your service account under https://platform.botpods.app/service-accounts. Tell me when done and I'll retry."

## Examples

Each line is one tool call.

```text
botpods_list_agents {"limit": 5}
botpods_list_models {}
botpods_list_agents {"limit": 50, "cursor": "NEXT_CURSOR"}
botpods_get_usage {}
botpods_list_secrets {}
botpods_list_usage_by_agent {}
```

1. `botpods_list_agents` verifies the connection and lists agents (needs `agents:read`).
2. `botpods_list_models` lists the models the tenant may use (needs `agents:read`).
3. Paging: send `next_cursor` back as `cursor` until it is `null`.
4. `botpods_get_usage` shows usage and spend (needs `usage:read`).
5. `botpods_list_secrets` returns secret names and policies, never values (needs `secrets:read`).
6. `botpods_list_usage_by_agent` breaks usage down per agent (needs `usage:read`). Take real ids from results; never invent them.

## Related

- `references/scopes.md`: every scope and what it allows.
- `references/console.md`: console hand-off table.
- API reference: https://docs.botpods.app/api-reference/introduction.
- Authentication guide: https://docs.botpods.app/guides/authentication
