# Agent field reference

Source: the public API reference, https://docs.botpods.app/api-reference/agents/create-agent.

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

`limits.max_turns` 1-200, `limits.timeout_s` 10-900, `limits.on_sandbox_lost` `continue` or `fail`. camelCase aliases (`maxTurns`, `timeoutS`, `onSandboxLost`) are accepted. Out-of-range values return `400 invalid_request`.

## Tool grants

Fields sent in `botpods_create_agent` / `botpods_update_agent`:

```json
"tools": [
  {"name": "bash"},
  {"name": "browser_navigate", "requires_approval": true}
],
"mcp_tools": [
  {"connection_id": "mcp_000000000000000000000000", "tool": "search_issues"},
  {"connection_id": "mcp_000000000000000000000000", "tool": "create_issue", "requires_approval": true, "preload": true}
]
```

With `tool_loading: "lazy"` only `preload: true` grants are offered up front; the model finds the rest through a search tool. An agent can only be granted tools from connections owned by the same end user. A grant for a tool that is not yet approved on the connection is accepted but the agent cannot call it.

## `secret_refs`

`[{"name": "GITHUB_TOKEN", "allowed_hosts": ["api.github.com"]}]`. Normally synced automatically when a secret is saved with an agent access scope (see `botpods-connections`).

## Listing

`botpods_list_agents` (`GET /v1/agents`) supports search and pagination (`limit` 1-200, `cursor`). Without `limit` it returns all agents in one response.

## Archive effects

Permanent. Schedules and triggers of the agent become `enabled: false`; its environment reference is released; existing sessions refuse new messages with `409 agent_archived`; the archived agent can still be edited but never runs. https://docs.botpods.app/guides/agents#what-archiving-does
