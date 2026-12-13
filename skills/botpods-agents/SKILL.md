---
name: botpods-agents
description: Create, configure, publish and archive BotPods agents; choose models; set up environments. Use when a task is to build, change or retire a BotPods agent, pick a model, or give an agent a sandbox environment.
---

# BotPods agents, models and environments

Read `botpods-platform` first for auth (`$BOTPODS_API_TOKEN`), IDs, errors and the console hand-off. Base URL: `$BOTPODS_API_URL` (default `https://platform.botpods.app/v1`).

Scopes: read = `agents:read` (models too) and `environments:read`; write = `agents:write` and `environments:write` (the Build preset). Starting a session to test an agent needs the Operate preset (`botpods-sessions`).

## Lifecycle

`draft` (created, cannot run) -> `published` (sessions, schedules and triggers can use it) -> `archived`.

1. **Discover first**: `GET /models`, `GET /environments`, `GET /connections`, `GET /agents`. Reuse an existing agent or environment when it fits.
2. **Create** a draft: `POST /agents` (returns the full agent).
3. **Publish**: `POST /agents/{id}/publish` (idempotent). A draft cannot start sessions.
4. **Change**: `PATCH /agents/{id}` with only the fields to change. It returns the full agent. Send array fields (`tools`, `mcp_tools`, `secret_refs`) in full, built from the current agent, and check the response.
5. **Archive**: `POST /agents/{id}/archive`. **Permanent, no unarchive.** It disables the agent's schedules and triggers, and its sessions refuse new messages (`409 agent_archived`). Confirm with the user first.

There is no delete for agents; archive instead.

## Fields that matter

| Field | Notes |
| --- | --- |
| `name` (required) | 1 to 80 characters. |
| `system_prompt` | Up to 8,000 characters, sent verbatim every run. Write it as instructions for the job. |
| `model` | `vendor/model` from `GET /models`. Omit to use the tenant default. Optional `fallback_models` (max 3) and `model_params`. |
| `tools` | Built-in tools, each `{"name": "bash"}`, optionally `"requires_approval": true`. Workspace: `bash`, `read_file`, `write_file`, `edit_file`, `list_dir`. Browser: `browser_navigate`, `browser_snapshot`, `browser_screenshot`, `show_image`, `browser_click`, `browser_type`, `browser_select`, `browser_back` (need an environment with the browser enabled). Others: `fill_secret`, `fill_totp`, `schedule_create`, `schedule_list`, `schedule_edit`, `schedule_delete`. |
| `mcp_tools` | `[{"connection_id": "mcp_...", "tool": "name", "requires_approval": false}]`. The tool must be approved on the connection first (`botpods-connections`). |
| `tool_loading` | `eager` (default) or `lazy` (the model searches for tools; use for many tools). |
| `secret_refs` | Usually maintained for you when you save a secret with an agent scope. |
| `limits` | `max_turns` 1-200, `timeout_s` 10-900, `on_sandbox_lost` `continue` or `fail`. Set these on every new agent. |
| `daily_budget_usd`, `monthly_budget_usd` | Spend caps, `null` for none. Prefer a small cap while testing. |
| `environment_id` | `env_...`. If omitted, sessions use the tenant default environment; with neither, creating a session fails `409 environment_required`. |
| `tags` | Free-form, used for filtering and usage attribution. |

Unsupported or removed fields give `400 unknown_field` with `error.field`. Full schema: https://bot-pods.mintlify.site/api-reference/agents/create-agent. More detail in `references/agent-fields.md`.

## Models

`GET /models` lists what the tenant may use, with `pricing.input_usd_per_mtok` and `output_usd_per_mtok`; the entry with `"default": true` is the tenant default. `GET /models/catalog` lists the full catalog; `GET /models/endpoints?model=vendor/model` shows providers. Choose the cheapest model that fits the task and tell the user your choice. Guide: https://bot-pods.mintlify.site/guides/models-and-settings

Agents cannot run until the tenant has a model-provider key; that is set by an administrator in the console (`/settings`, see `botpods-platform/references/console.md`).

## Environments

An environment is a sandbox preset: workspace size, optional browser, persistence, scope and idle timeout, placed on a pool (`hosted` by default). Create one only when no existing environment fits.

- `POST /environments`: only `name` is required. Set `"browser_enabled": false` unless the agent needs a browser (a pool without the browser capability rejects `true`).
- `PATCH /environments/{id}`; `DELETE /environments/{id}` fails with `409` while an agent or the tenant default uses it. Deleting is destructive: confirm first.
- Tenant default: `PUT /settings/default-environment` with `{"environment_id": "env_..."}` (or `null`). This affects every agent without its own environment: confirm first.
- Sizes on the hosted pool: `lite`, `basic` (default), `standard-1` to `standard-4`. See `references/environments.md`.

Guide: https://bot-pods.mintlify.site/guides/environments

## Safety

- Confirm with the user before: publishing an agent that can spend money or call external tools, archiving, deleting an environment, changing the tenant default environment or model.
- Mark risky tools (`bash` against production systems, writing MCP tools, browser actions) with `requires_approval: true` so a human approves each call.
- Never put secret values in `system_prompt`; use secrets (`botpods-connections`).

## Examples

```bash
export BOTPODS_API_URL="${BOTPODS_API_URL:-https://platform.botpods.app/v1}"
AUTH=(-H "Authorization: Bearer $BOTPODS_API_TOKEN")

# List agents, models, environments
curl -sS "$BOTPODS_API_URL/agents?limit=20" "${AUTH[@]}"
curl -sS "$BOTPODS_API_URL/models" "${AUTH[@]}"
curl -sS "$BOTPODS_API_URL/environments" "${AUTH[@]}"

# Read one agent (use an id from the list)
curl -sS "$BOTPODS_API_URL/agents/$AGENT_ID" "${AUTH[@]}"

# Create a draft agent (needs agents:write)
curl -sS -X POST "$BOTPODS_API_URL/agents" "${AUTH[@]}" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Inbox summarizer",
    "description": "Summarizes the messages it is given",
    "model": "anthropic/claude-sonnet-4.5",
    "system_prompt": "You summarize messages. Reply with a short list of key points and any action items.",
    "tools": [{"name": "read_file"}, {"name": "write_file"}],
    "limits": {"max_turns": 20, "timeout_s": 300},
    "daily_budget_usd": 2,
    "tags": ["demo"]
  }'

# Publish it, then change its prompt
curl -sS -X POST "$BOTPODS_API_URL/agents/$AGENT_ID/publish" "${AUTH[@]}"
curl -sS -X PATCH "$BOTPODS_API_URL/agents/$AGENT_ID" "${AUTH[@]}" \
  -H "Content-Type: application/json" \
  -d '{"system_prompt": "You summarize messages in at most five bullet points."}'

# Create an environment without a browser (needs environments:write)
curl -sS -X POST "$BOTPODS_API_URL/environments" "${AUTH[@]}" \
  -H "Content-Type: application/json" \
  -d '{"name": "Basic workspace", "workspace_instance": "basic", "browser_enabled": false}'

# Archive (permanent; confirm first)
curl -sS -X POST "$BOTPODS_API_URL/agents/$AGENT_ID/archive" "${AUTH[@]}"
```

Use `model` ids from your own `GET /models`; the one above is illustrative. To test the agent end to end, continue with `botpods-sessions`.

## Related

- https://bot-pods.mintlify.site/guides/agents
- https://bot-pods.mintlify.site/guides/environments
- https://bot-pods.mintlify.site/guides/models-and-settings
