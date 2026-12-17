---
name: botpods-connections
description: Add MCP connections to BotPods, discover and approve their tools, grant them to agents, authorize OAuth, and manage write-only secrets. Use when an agent needs external tools (MCP servers) or credentials such as API keys.
---

# BotPods MCP connections and secrets

Read `botpods-platform` first (it covers connecting the MCP server, IDs, errors and the console hand-off).

Scopes (Build preset): `connections:read`/`connections:write`, `secrets:read`/`secrets:write`, plus `agents:write` to grant tools. A connection and a secret belong to one end user and are usable by that user's agents; over MCP you act as the signed-in user.

## How tools reach an agent

1. **Connection** (`botpods_create_connection`, `POST /v1/connections`): where the MCP server is. Two transports: `remote_http` (an HTTPS URL on a public MCP host) and `local_stdio` (a process the platform runs in the agent's sandbox, such as an `npx` package). The transport and its settings cannot be changed later; delete and recreate instead.
2. **Discover** (`botpods_discover_connection_tools`, `POST /v1/connections/{id}/discover`): lists the server's tools with their schemas.
3. **Approve** (`botpods_approve_connection_tools`, `POST /v1/connections/{id}/approve-tools` with `tools: ["name", ...]`): pins each tool to the schema the user reviewed. If the server later changes a tool, discovery reports drift and it needs approval again.
4. **Grant** to an agent: add `{"connection_id": "mcp_...", "tool": "name"}` to the agent's `mcp_tools` (`botpods_update_agent`, see `botpods-agents`). An unapproved tool is accepted but the agent cannot call it.

Review the tool list with the user before approving; approve only what the task needs. Set `requires_approval: true` on grants of tools that write or spend.

## Authentication of a connection (`auth_type`)

- `none`.
- `static_headers`: `{"static_headers": {"Authorization": "SECRET_NAME"}}` maps a header name to the **name** of a stored secret, never a value. The secret must be kind `static` and its `allowed_hosts` must include the connection URL's host; the agent must have access to the secret.
- `oauth`: after creating, call `POST /v1/connections/{id}/authorize` (`botpods_api_write`). It returns `authorize_url`: give it to the user to open and sign in; the connection then becomes connected. (Also possible in the console, see `botpods-platform/references/console.md`.)

For `local_stdio`, `local` holds `command`, `args`, `env` (variable name to **secret name**), and `egress_hosts` (exact hostnames the process may reach; empty blocks all network). The process only sees placeholders; the real value is substituted on outbound requests to the listed hosts. Local servers need a placement set once for the tenant (`PUT /v1/settings/local-mcp-pool` via `botpods_api_write` with `{"pool": "hosted"}` or an `sbp_...` id); while unset, discovery returns `409` and runs that need one are refused with `local_mcp_pool_required`. Confirm the placement with the user. Details: `references/connections.md`.

## Per-tool approval preferences

`GET /v1/connections/{id}/permissions` (`botpods_api_get`) returns the policy with a `revision` and a `hash` per tool. `PUT` (`botpods_api_write`) with `{"revision": N, "tools": [{"name", "hash", "require_approval"}]}` changes which tools ask before each call (stale revision: `409`). A grant with `requires_approval: true` on the agent always asks.

## Secrets (write-only vault)

A secret value can never be read back, by you or the agent. Agents use a placeholder that the platform swaps for the real value only on outbound requests to the allowed hosts.

| Kind | Category | Use |
| --- | --- | --- |
| `static` | `workspace` | API key or token; needs `allowed_hosts` (wildcards like `*.example.com` work) |
| `totp_seed` | `workspace` | Base32 TOTP seed for `fill_totp` |
| `fields` | `browser` | Login form fields; needs `allowed_origins` (exact `https://` origins) |
| `browser_session` | `browser` | Saved browser session, captured with `POST /v1/sessions/{id}/browser-sessions` |

- `GET /v1/secrets` (`botpods_api_get`) lists names, kinds, scopes, hosts and sync status. That is all you do with secrets over MCP, plus delete.
- **A secret value must never pass through the chat, files or tool arguments, so the user creates, replaces or rotates secrets in the console Secrets page** (`/secrets`, see [console hand-off](../botpods-platform/references/console.md)). Call `botpods_console_guide` for the steps and relay them. Tell the user the name, kind, allowed hosts (or origins) and agent scope to use, so the connection or agent you set up afterwards can reference it by name.
- The API behind the console: `POST /v1/secrets` creates or replaces (name: letters, digits, `_`, starts with a letter, up to 64 chars; replacing an existing name needs `"replace_of": {"revision": <current revision>}`, otherwise `409 revision_conflict`; scope `all_agents` or `specific_agents` with `agent_ids`; it updates the agents' `secret_refs` automatically). It requires the value in the request body, so do not call it yourself.
- `DELETE /v1/secrets/{name}` (`botpods_api_delete`) removes it from every agent at once. Confirm first.

## Safety

- Confirm before: deleting a connection or secret, approving tools, setting the local MCP placement.
- Deleting a connection (`POST /v1/connections/{id}/delete` via `botpods_api_write`; `DELETE` is not supported) removes its tools from every agent immediately and purges its stored credentials.
- Restrict a secret's `allowed_hosts` to exactly the hosts that need it.

## Examples

List connections and secrets (names only; needs `connections:read`, `secrets:read`), and check where local MCP servers run (`{"pool": null}` means unset):

```text
botpods_list_connections {}
botpods_api_get {"path": "/v1/secrets"}
botpods_api_get {"path": "/v1/settings/local-mcp-pool"}
```

Add a remote MCP server whose Authorization header comes from a secret the user already stored in the console (needs `connections:write`). The secret's `allowed_hosts` must include `mcp.example.com`:

```text
botpods_create_connection {"name": "Example tracker", "transport": "remote_http", "url": "https://mcp.example.com/mcp", "auth_type": "static_headers", "static_headers": {"Authorization": "EXAMPLE_API_KEY"}}
```

Discover, then approve the tools the user chose:

```text
botpods_discover_connection_tools {"connection_id": "CONNECTION_ID"}
botpods_approve_connection_tools {"connection_id": "CONNECTION_ID", "tools": ["search_issues"]}
```

Grant an approved tool to an agent (read the agent first and merge with its existing `mcp_tools`):

```text
botpods_get_agent {"agent_id": "AGENT_ID"}
botpods_update_agent {"agent_id": "AGENT_ID", "mcp_tools": [{"connection_id": "CONNECTION_ID", "tool": "search_issues"}]}
```

OAuth connections: get the URL the user must open:

```text
botpods_api_write {"method": "POST", "path": "/v1/connections/CONNECTION_ID/authorize"}
```

Read per-tool approval preferences:

```text
botpods_api_get {"path": "/v1/connections/CONNECTION_ID/permissions"}
```

Send the agent's complete `mcp_tools` list (read the agent first, add your grant, send it back) and check the response, so existing grants are not lost.

## Related

- https://docs.botpods.app/guides/mcp-connections
- https://docs.botpods.app/guides/secrets
