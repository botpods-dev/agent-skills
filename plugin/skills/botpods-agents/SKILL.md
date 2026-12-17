---
name: botpods-agents
description: Create, configure, publish and archive BotPods agents; choose models; set up environments. Use when a task is to build, change or retire a BotPods agent, pick a model, or give an agent a sandbox environment.
---

# BotPods agents, models and environments

Read `botpods-platform` first (it covers connecting the MCP server, IDs, errors and the console hand-off). Calls below are `botpods_*` tools; the REST operation behind each is shown as documentation. There is no generic API tool: anything without a named tool is done by the user in the console (`botpods_console_guide`).

Scopes: read = `agents:read` (models too) and `environments:read`; write = `agents:write` and `environments:write` (the Build preset). Starting a session to test an agent needs the Operate preset (`botpods-sessions`).

## Lifecycle

`draft` (created, cannot run) -> `published` (sessions, schedules and triggers can use it) -> `archived`.

1. **Discover first**: `botpods_list_models`, `botpods_list_environments`, `botpods_list_connections`, `botpods_list_agents`. Reuse an existing agent or environment when it fits.
2. **Create** a draft with `botpods_create_agent` (`POST /v1/agents`; returns the full agent).
3. **Publish** with `botpods_publish_agent` (`POST /v1/agents/{id}/publish`, idempotent). A draft cannot start sessions.
4. **Change** with `botpods_update_agent` (`PATCH /v1/agents/{id}`) and only the fields to change. It returns the full agent. Send array fields (`tools`, `mcp_tools`, `secret_refs`) in full, built from the current agent, and check the response.
5. **Archive**: `botpods_archive_agent` (`POST /v1/agents/{id}/archive`). **Permanent, no unarchive.** It disables the agent's schedules and triggers, and its sessions refuse new messages (`409 agent_archived`). Confirm with the user first.

There is no delete for agents; archive instead.

## Fields that matter

| Field | Notes |
| --- | --- |
| `name` (required) | 1 to 80 characters. |
| `system_prompt` | Up to 8,000 characters, sent verbatim every run. Write it as instructions for the job. |
| `model` | `vendor/model` from `botpods_list_models`. Omit to use the tenant default. Optional `fallback_models` (max 3) and `model_params`. |
| `tools` | Built-in tools, each `{"name": "bash"}`, optionally `"requires_approval": true`. Workspace: `bash`, `read_file`, `write_file`, `edit_file`, `list_dir`. Browser: `browser_navigate`, `browser_snapshot`, `browser_screenshot`, `show_image`, `browser_click`, `browser_type`, `browser_select`, `browser_back` (need an environment with the browser enabled). Others: `fill_secret`, `fill_totp`, `schedule_create`, `schedule_list`, `schedule_edit`, `schedule_delete`. |
| `mcp_tools` | `[{"connection_id": "mcp_...", "tool": "name", "requires_approval": false}]`. The tool must be approved on the connection first (`botpods-connections`). |
| `tool_loading` | `eager` (default) or `lazy` (the model searches for tools; use for many tools). |
| `secret_refs` | Usually maintained for you when you save a secret with an agent scope. |
| `limits` | `max_turns` 1-200, `timeout_s` 10-900, `on_sandbox_lost` `continue` or `fail`. Set these on every new agent. |
| `daily_budget_usd`, `monthly_budget_usd` | Spend caps, `null` for none. Prefer a small cap while testing. |
| `environment_id` | `env_...`. If omitted, sessions use the tenant default environment; with neither, creating a session fails `409 environment_required`. |
| `tags` | Free-form, used for filtering and usage attribution. |

Unsupported or removed fields give `400 unknown_field` with `error.field`. Full schema: https://docs.botpods.app/api-reference/agents/create-agent. More detail in `references/agent-fields.md`.

## Models

`botpods_list_models` (`GET /v1/models`) lists what the tenant may use, with `pricing.input_usd_per_mtok` and `output_usd_per_mtok`; the entry with `"default": true` is the tenant default. `botpods_list_model_catalog` lists the full model catalog, and `botpods_list_model_endpoints` (`model`) lists the providers that serve one of its models. Choose the cheapest model that fits the task and tell the user your choice. Guide: https://docs.botpods.app/guides/models-and-settings

Agents cannot run until the tenant has a model-provider key; that is set by an administrator on the tenant page of the console (see `botpods_console_guide` and `botpods-platform/references/console.md`).

## Environments

An environment is a sandbox preset: workspace size, optional browser, persistence, scope and idle timeout, placed on a pool (`hosted` by default). Create one only when no existing environment fits.

- `botpods_create_environment` (`POST /v1/environments`): only `name` is required. Set `"browser_enabled": false` unless the agent needs a browser (a pool without the browser capability rejects `true`).
- `botpods_get_environment` and `botpods_update_environment` (`PATCH /v1/environments/{id}`); `botpods_delete_environment` (`DELETE /v1/environments/{id}`) fails with `409` while an agent or the tenant default uses it. Deleting is destructive: confirm first.
- Tenant default environment: console only (no tool; `botpods_console_guide`, Environments page). It is set with an `environment_id` or cleared, and affects every agent without its own environment. Tell the user which environment to pick.
- Sizes on the hosted pool: `lite`, `basic` (default), `standard-1` to `standard-4`. See `references/environments.md`.

Guide: https://docs.botpods.app/guides/environments

## Safety

- Confirm with the user before: publishing an agent that can spend money or call external tools, archiving, deleting an environment, changing the model.
- Mark risky tools (`bash` against production systems, writing MCP tools, browser actions) with `requires_approval: true` so a human approves each call.
- Never put secret values in `system_prompt`; use secrets (`botpods-connections`).

## Examples

```text
botpods_list_agents {"limit": 20}
botpods_list_models {}
botpods_list_environments {}
botpods_get_agent {"agent_id": "AGENT_ID"}
```

Create a draft agent (needs `agents:write`):

```text
botpods_create_agent {"name": "Inbox summarizer", "description": "Summarizes the messages it is given", "model": "anthropic/claude-sonnet-4.5", "system_prompt": "You summarize messages. Reply with a short list of key points and any action items.", "tools": [{"name": "read_file"}, {"name": "write_file"}], "limits": {"max_turns": 20, "timeout_s": 300}, "daily_budget_usd": 2, "tags": ["demo"]}
```

Publish it, then change its prompt:

```text
botpods_publish_agent {"agent_id": "AGENT_ID"}
botpods_update_agent {"agent_id": "AGENT_ID", "system_prompt": "You summarize messages in at most five bullet points."}
```

Create an environment without a browser (needs `environments:write`):

```text
botpods_create_environment {"name": "Basic workspace", "workspace_instance": "basic", "browser_enabled": false}
```

Archive (permanent; confirm first):

```text
botpods_archive_agent {"agent_id": "AGENT_ID"}
```

Use `model` ids from your own `botpods_list_models`; the one above is illustrative. To test the agent end to end, continue with `botpods-sessions`.

## Related

- https://docs.botpods.app/guides/agents
- https://docs.botpods.app/guides/environments
- https://docs.botpods.app/guides/models-and-settings
