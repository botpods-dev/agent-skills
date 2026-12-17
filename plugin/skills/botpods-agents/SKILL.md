---
name: botpods-agents
description: Create, configure, publish and archive BotPods agents; choose models; set up environments. Use when a task is to build, change or retire a BotPods agent, pick a model, or give an agent a sandbox environment.
---

# BotPods agents, models and environments

See `botpods-platform` for the MCP connection, IDs, errors and the console hand-off. Calls below are `botpods_*` tools. There is no generic API tool: anything without a named tool is done by the user in the console (`botpods_console_guide`).

Scopes: read = `agents:read` (models too) and `environments:read`; write = `agents:write` and `environments:write` (the Build preset). Starting a session to test an agent needs the Operate preset (`botpods-sessions`).

## Lifecycle

`draft` (created, cannot run) -> `published` (sessions, schedules and triggers can use it) -> `archived`.

1. **Discover first**: `botpods_list_models`, `botpods_list_environments`, `botpods_list_connections`, `botpods_list_agents`. Reuse an existing agent or environment when it fits.
2. **Create** a draft with `botpods_create_agent` (returns the full agent).
3. **Publish** with `botpods_publish_agent` (idempotent). A draft cannot start sessions.
4. **Change** with `botpods_update_agent` and only the fields to change. It returns the full agent. Send list fields (`tools`, `mcp_tools`, `secret_refs`) in full, built from the current agent, and check the response.
5. **Archive**: `botpods_archive_agent`. **Permanent, no unarchive.** It disables the agent's schedules and triggers, and its sessions refuse new messages (`409 agent_archived`). Confirm with the user first.

There is no delete for agents; archive instead.

## Fields that matter

| Field | Notes |
| --- | --- |
| `name` (required) | 1 to 80 characters. |
| `system_prompt` | Up to 8,000 characters, sent verbatim every run. Write it as instructions for the job. |
| `model` | `vendor/model` from `botpods_list_models`. Omit to use the tenant default. Optional `fallback_models` (max 3) and `model_params`. |
| `tools` | A list of built-in tool grants, each naming a tool and optionally asking for approval. The built-in workspace, browser, secret-filling and scheduling tools are listed in the `botpods_create_agent` tool schema. Browser tools need an environment with the browser enabled. |
| `mcp_tools` | A list of grants, each naming a connection id, a tool name and optionally asking for approval. The tool must be approved on the connection first (`botpods-connections`). |
| `tool_loading` | `eager` (default) or `lazy` (the model searches for tools; use for many tools). |
| `secret_refs` | Usually maintained for you when you save a secret with an agent scope. |
| `limits` | `max_turns` 1-200, `timeout_s` 10-900, `on_sandbox_lost` `continue` or `fail`. Set these on every new agent. |
| `daily_budget_usd`, `monthly_budget_usd` | Spend caps, `null` for none. Prefer a small cap while testing. |
| `environment_id` | starts with env_. If omitted, sessions use the tenant default environment; with neither, creating a session fails `409 environment_required`. |
| `tags` | Free-form, used for filtering and usage attribution. |

Unsupported or removed fields give `400 unknown_field` with `error.field`. The full schema is in the `botpods_create_agent` tool. More detail in `references/agent-fields.md`.

## Models

`botpods_list_models` lists what the tenant may use, with input and output prices per million tokens; the entry marked as default is the tenant default. `botpods_list_model_catalog` lists the full model catalog, and `botpods_list_model_endpoints` (`model`) lists the providers that serve one of its models. Choose the cheapest model that fits the task and tell the user your choice.

Agents cannot run until the tenant has a model-provider key; that is set by an administrator on the tenant page of the console (see `botpods_console_guide` and `botpods-platform/references/console.md`).

## Environments

An environment is a sandbox preset: workspace size, optional browser, persistence, scope and idle timeout, placed on a pool (`hosted` by default). Create one only when no existing environment fits.

- `botpods_create_environment`: only `name` is required. Set `browser_enabled` to false unless the agent needs a browser (a pool without the browser capability rejects `true`).
- `botpods_get_environment` and `botpods_update_environment`; `botpods_delete_environment` fails with `409` while an agent or the tenant default uses it. Deleting is destructive: confirm first.
- Tenant default environment: console only (no tool; `botpods_console_guide`, Environments page). It is set with an `environment_id` or cleared, and affects every agent without its own environment. Tell the user which environment to pick.
- Sizes on the hosted pool: `lite`, `basic` (default), `standard-1` to `standard-4`. See `references/environments.md`.


## Safety

- Confirm with the user before: publishing an agent that can spend money or call external tools, archiving, deleting an environment, changing the model.
- Tools that run commands, write through MCP tools or act in a browser should require approval, so a human approves each call.
- Never put secret values in `system_prompt`; use secrets (`botpods-connections`).

## Examples

Each bullet describes one tool call.

- Look around first: `botpods_list_agents` with `limit` 20, `botpods_list_models`, `botpods_list_environments`, and `botpods_get_agent` with `agent_id` AGENT_ID.
- Create a draft agent (needs `agents:write`): `botpods_create_agent` with `name` "Inbox summarizer", a one-line `description`, a `model` taken from `botpods_list_models`, a short `system_prompt` telling it to summarize messages into key points and action items, `tools` granting two file tools without approval, `limits` of 20 turns and a 300 second timeout, `daily_budget_usd` 2 and the tag "demo".
- Publish it: `botpods_publish_agent` with `agent_id` AGENT_ID. Then change its prompt: `botpods_update_agent` with `agent_id` AGENT_ID and a new `system_prompt`.
- Create an environment without a browser (needs `environments:write`): `botpods_create_environment` with `name` "Basic workspace", `workspace_instance` basic and `browser_enabled` false.
- Archive (permanent; confirm first): `botpods_archive_agent` with `agent_id` AGENT_ID.

Use `model` ids from your own `botpods_list_models`. To test the agent end to end, continue with `botpods-sessions`.

## Related

- The user can find more in the Agents, Environments and Models guides of the BotPods docs.
