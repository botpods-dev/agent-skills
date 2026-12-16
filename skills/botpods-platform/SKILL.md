---
name: botpods-platform
description: Core concepts, authentication, errors, pagination and resource IDs for the BotPods platform API (https://platform.botpods.app/v1). Use first whenever a task involves BotPods agents, sessions, runs, MCP connections, secrets or automations, or when a BotPods API call fails.
---

# BotPods platform (core)

BotPods runs AI agents in sandboxes and exposes everything through one REST API. This skill is the starting point: read it first, then use the specialised skills (`botpods-agents`, `botpods-sessions`, `botpods-connections`, `botpods-automation`, `botpods-sandbox-pools`).

## MCP tools or curl

Prefer the `botpods` MCP tools when they are connected (tool names start with `botpods_`); fall back to the REST API with curl otherwise. The hosted server is `https://platform.botpods.app/mcp`. It signs the user in with OAuth in the browser (no header, no token to handle); a service-account token in `Authorization: Bearer` also works, for CI and headless runs. Examples below use curl; the tools map to the same operations.

Tools (the list you see is filtered by the scopes granted to the connection): `botpods_list_agents`, `botpods_get_agent`, `botpods_create_agent`, `botpods_update_agent`, `botpods_publish_agent`, `botpods_list_models`, `botpods_list_environments`, `botpods_create_session`, `botpods_send_message`, `botpods_get_session_history`, `botpods_get_session_events` (polls with `wait_seconds` 0-10 instead of SSE), `botpods_get_run`, `botpods_approve_run`, `botpods_reject_run`, `botpods_answer_run`, `botpods_cancel_run`, `botpods_list_connections`, `botpods_create_connection`, `botpods_discover_connection_tools`, `botpods_approve_connection_tools`, `botpods_list_schedules`, `botpods_create_schedule`, `botpods_get_usage`. For anything else use `botpods_api_search` to find an operation, then `botpods_api_get` for reads, `botpods_api_write` for `POST`, `PUT` and `PATCH`, or `botpods_api_delete` for `DELETE` on any `/v1/...` path. `botpods_console_guide` says where and how to do something in the console; use it proactively when a task needs the console.

Not available over MCP: token exchange, WebSocket and SSE streams, binary uploads and downloads, the pool connector protocol, and governance (members, roles, service accounts, tenant settings). When a tool error includes a `console` object (`url`, `steps`, `docs_url`), relay it to the user as is, then offer to continue. The same safety rules apply to tools as to curl.

## Setup

**Preferred: the MCP server with OAuth.** If the `botpods_*` tools are not connected, tell the user to add `https://platform.botpods.app/mcp` with no header (Claude Code: `claude mcp add --transport http botpods https://platform.botpods.app/mcp`, then `/mcp` and authenticate) and sign in in the browser, choosing a tenant and an access level. The agent then acts as that user, with their role narrowed to what was granted. Governance can never be granted. The user can revoke it in the console under Connect your agent, Connected apps.

**When a tool call is denied because the scope was not granted to this connection**, tell the user to reconnect with a wider access level: in Claude Code `/mcp` and re-authenticate (or remove and re-add the server), or revoke the connection in the console (Connect your agent, Connected apps) and sign in again. **When the user's role lacks the permission**, ask a tenant admin to change it.

**REST fallback (and CI/headless):** OAuth tokens work only on `/mcp`, not on the REST API, so REST uses a service-account token as below.

- Base URL: `$BOTPODS_API_URL`, default `https://platform.botpods.app/v1`.
- Credential: a service-account token in `$BOTPODS_API_TOKEN` (format `bp_tok_<kid>.<secret>`), sent as `Authorization: Bearer $BOTPODS_API_TOKEN`.
- **Never ask the user to paste the token into the chat, and never print, log or write it to a file.** Reference it only as `$BOTPODS_API_TOKEN`. If it is unset, tell the user to create one (see below) and export it in their shell.
- Check access: `curl -sS "${BOTPODS_API_URL:-https://platform.botpods.app/v1}/agents?limit=1" -H "Authorization: Bearer $BOTPODS_API_TOKEN"`. A helper that does this safely is in `scripts/botpods-curl.sh`.

### How the user creates a token (REST, CI and headless)

A human does this once in the console (an API cannot create service accounts, by design):

1. Roles: create a role with the minimum scopes (see [Scope presets](#scope-presets)).
2. Service accounts: create one and attach the role.
3. Credentials tab: generate an API token with an expiry.

Deep links and steps: `references/console.md`. Guide: https://docs.botpods.app/guides/agents/connect-your-agent

## Concepts

| Concept | What it is |
| --- | --- |
| Tenant | The workspace. Every credential belongs to exactly one tenant, so requests never name a tenant. |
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
| Model | `vendor/model` (for example `anthropic/claude-sonnet-4.5`); list with `GET /models` |

## Conventions

- JSON in and out. Success responses have `"ok": true`; errors have `{"ok": false, "error": {"code", "message"}}`. Branch on `error.code`, not `message`.
- **Pagination**: list endpoints take `limit` (1 to 200) and return `next_cursor`; pass it back as `cursor` until it is `null`. The audit log pages with `before` (a ULID) instead. Without `limit`, `GET /agents` returns everything.
- **Acting as an end user**: send `x-platform-user-id: tusr_...` to act as that user. Without it a service account acts as the tenant's default user. List endpoints return the acting user's items; add `all_users=1` to list across users.
- Timestamps are epoch milliseconds. Request bodies use snake_case; some response objects (a session, a run) use camelCase.
- Rate limits: `429` with a `Retry-After` header (seconds). Wait, then retry.
- Spend: `402` means a budget is exhausted (`error.limit_usd`, `error.used_usd`).

## Errors and fixes

| Status / code | Meaning | What to do |
| --- | --- | --- |
| `401 unauthenticated` / `invalid_token` | Token missing, malformed, expired or revoked. | Check `$BOTPODS_API_TOKEN` is exported in this shell and the `Authorization: Bearer` header is sent. If it expired or was revoked, the user creates a new token (console, Service accounts). |
| `403 insufficient_scope` | The token's role lacks the scope this endpoint needs. | Name the missing scope to the user and ask them to add it to the role or use a wider preset. See [Operations you can't do](#operations-you-cant-do--send-the-user-to-the-console). |
| `403 forbidden_resource` / `agent_access_denied` | The scope is granted, but the role binding is restricted to other agents or users. | The user widens the binding's restriction in the console. |
| `403 acting_user_denied` | The `x-platform-user-id` user does not exist, is inactive, or is outside the binding. | Drop the header, or list users (`GET /users`) and pick an active one the binding allows. |
| `403 limit_exceeded` / `hosted_compute_not_entitled` | The plan does not include this. | Send the user to Plan & limits in the console. |
| `404 not_found` | Wrong ID, wrong acting user, or the agent is not published. | List the resource first; check the agent status and `x-platform-user-id`. |
| `409 *` | State conflict, for example `agent_archived`, `environment_required`, `run_not_waiting`, `revision_conflict`. | Read the current state, then retry with fresh data. |
| `400 invalid_request` / `unknown_field` | Bad body. `error.field` names the field. | Fix the field; do not retry unchanged. |
| `402 *_budget_exceeded` | A spend cap is used up. | Tell the user; caps are changed in the console under Usage & budgets. |
| `429` | Rate limited. | Sleep for `Retry-After`, retry. |
| `5xx` | Upstream or server failure. | Retry later with backoff. |

Full list: https://docs.botpods.app/guides/errors

## Scope presets

Ask the user for the smallest preset that covers the task. Scopes are granted through a role in the console.

| Preset | Scopes |
| --- | --- |
| Read-only | Every `*:read` scope plus `usage:read`: `agents:read`, `sessions:read`, `environments:read`, `connections:read`, `secrets:read`, `schedules:read`, `triggers:read`, `users:read`, `webhooks:read`, `usage:read`, `audit:read`, `runtime_settings:read`, `user_budgets:read`, `sandbox_pools:read` |
| Build | Read-only plus `agents:write`, `environments:write`, `connections:write`, `secrets:write` |
| Operate | Build plus `sessions:write`, `runs:write`, `schedules:write`, `triggers:write`, `webhooks:write` |

Build can create and publish agents but cannot start sessions; Operate is needed to chat with, test or schedule an agent. Secret values are write-only: `secrets:read` lists names and policies, never values. Scope-by-endpoint detail: `references/scopes.md`.

## Safety rules

- Prefer read calls first: list agents, environments, connections and models to learn what exists before creating anything.
- Before any destructive or costly call, state what you will do and get the user's explicit confirmation: archiving or deleting anything, cancelling a run, creating or deleting schedules and triggers, creating or rotating secrets, creating sessions or sending messages (they spend money), changing tenant defaults.
- Never put secret values in prompts, files, logs or chat. Secrets are write-only; hand the user a command that reads the value from their own environment.
- Create with the minimum: smallest model that works, limits (`limits.max_turns`, `daily_budget_usd`) on new agents.

## Operations you can't do — send the user to the console

Some things are intentionally not available through the API: team members and invites, roles, service accounts and tokens, tenant settings (including the model-provider key), the "Connect your agent" access flow, plan limits, tenant budget caps and the audit log UI. Other times a call is denied (`403`) or a feature is missing from your token's scope.

**Never stop at the error.** Do all of the following:

1. Tell the user why it cannot be done here (for example "service accounts can only be managed in the console" or "your token lacks `agents:write`").
2. Give the exact place: the deep link on `https://platform.botpods.app`, a few short steps, and the docs how-to link. Take them from the table in `references/console.md`.
3. Offer to continue once they are done, and say how you will verify (for example re-run `GET /agents`).
4. If a tool error or a hosted MCP guide returns a `console` object, prefer it over the table; fall back to `references/console.md` otherwise.

Example reply: "I can't create roles through the API. Open https://platform.botpods.app/roles, click Create Role, choose the Build preset scopes, then attach the role to your service account under https://platform.botpods.app/service-accounts. Tell me when done and I'll retry."

## Examples

All examples use `$BOTPODS_API_TOKEN` and `$BOTPODS_API_URL` (default `https://platform.botpods.app/v1`).

```bash
export BOTPODS_API_URL="${BOTPODS_API_URL:-https://platform.botpods.app/v1}"

# 1. Verify the token and list agents (needs agents:read)
curl -sS "$BOTPODS_API_URL/agents?limit=5" \
  -H "Authorization: Bearer $BOTPODS_API_TOKEN"

# 2. List the models the tenant may use (needs agents:read)
curl -sS "$BOTPODS_API_URL/models" \
  -H "Authorization: Bearer $BOTPODS_API_TOKEN"

# 3. Page through a list: pass next_cursor back as cursor until it is null
curl -sS "$BOTPODS_API_URL/agents?limit=50&cursor=$NEXT_CURSOR" \
  -H "Authorization: Bearer $BOTPODS_API_TOKEN"

# 4. Act as one of your end users (take a real id from GET /users; this one is a placeholder)
curl -sS "$BOTPODS_API_URL/sessions?limit=5" \
  -H "Authorization: Bearer $BOTPODS_API_TOKEN" \
  -H "x-platform-user-id: tusr_000000000000000000000000"

# 5. Usage and spend (needs usage:read)
curl -sS "$BOTPODS_API_URL/usage" \
  -H "Authorization: Bearer $BOTPODS_API_TOKEN"

# 6. Read the audit log (needs audit:read; 403 insufficient_scope without it)
curl -sS "$BOTPODS_API_URL/audit-logs?limit=5" \
  -H "Authorization: Bearer $BOTPODS_API_TOKEN"
```

## Related

- `references/scopes.md`: every scope and what it allows.
- `references/console.md`: console hand-off table.
- API reference: https://docs.botpods.app/api-reference/introduction.
- Authentication guide: https://docs.botpods.app/guides/authentication
