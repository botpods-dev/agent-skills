# Agent field reference

## `model_params`

| Field | Range |
| --- | --- |
| `temperature` | 0 to 2 |
| `topP` | greater than 0, up to 1 |
| `maxOutputTokens` | 256 to 32,768 |
| `reasoningEffort` | `none`, `minimal`, `low`, `medium`, `high` |
| `compactionTriggerPercent` | 1 to 99: how full the context window gets before older turns are summarized |
| `providers` | 1 to 16 upstream provider slugs |
| `fallbackModels` | up to 3 models tried in order |

Leave them out to inherit the tenant defaults, which are set in the console on the tenant runtime defaults page (no tool).

## `limits`

`limits.max_turns` 1-200, `limits.timeout_s` 10-900, `limits.on_sandbox_lost` `continue` or `fail`. Out-of-range values return `400 invalid_request`.

## Tool grants

Fields passed to `botpods_create_agent` and `botpods_update_agent`:

- `tools`: built-in tool grants. Each entry names a tool and may ask for approval before each call.
- `mcp_tools`: MCP tool grants. Each entry names a connection id (starting with mcp_) and a tool name, and may ask for approval and mark the tool as preloaded.

With `tool_loading` set to lazy, only preloaded grants are offered up front; the model finds the rest through a search tool. An agent can only be granted tools from connections owned by the same end user. A grant for a tool that is not yet approved on the connection is accepted but the agent cannot call it.

## `secret_refs`

A list of entries, each naming a secret and the hosts it may be used for. Normally synced automatically when a secret is saved with an agent access scope (see `botpods-connections`).

## Listing

`botpods_list_agents` supports search and pagination (`limit` 1-200, `cursor`). Without `limit` it returns all agents in one response.

## Archive effects

Permanent. Schedules and triggers of the agent become `enabled: false`; its environment reference is released; existing sessions refuse new messages with `409 agent_archived`; the archived agent can still be edited but never runs.
The Agents guide of the BotPods docs explains what archiving does.
