---
name: botpods-connections
description: Add MCP connections to BotPods, discover and approve their tools, grant them to agents, authorize OAuth, and manage write-only secrets. Use when an agent needs external tools (MCP servers) or credentials such as API keys.
---

# BotPods MCP connections and secrets

Read `botpods-platform` first (auth, IDs, errors, console hand-off). Base URL: `$BOTPODS_API_URL` (default `https://platform.botpods.app/v1`).

Scopes (Build preset): `connections:read`/`connections:write`, `secrets:read`/`secrets:write`, plus `agents:write` to grant tools. A connection and a secret belong to one end user and are usable by that user's agents; pass `x-platform-user-id` to work for a specific user.

## How tools reach an agent

1. **Connection** (`POST /connections`): where the MCP server is. Two transports: `remote_http` (an HTTPS URL on a public MCP host) and `local_stdio` (a process the platform runs in the agent's sandbox, such as an `npx` package). The transport and its settings cannot be changed later; delete and recreate instead.
2. **Discover** (`POST /connections/{id}/discover`): lists the server's tools with their schemas.
3. **Approve** (`POST /connections/{id}/approve-tools` with `{"tools": ["name", ...]}`): pins each tool to the schema the user reviewed. If the server later changes a tool, discovery reports drift and it needs approval again.
4. **Grant** to an agent: add `{"connection_id": "mcp_...", "tool": "name"}` to the agent's `mcp_tools` (`PATCH /agents/{id}`, see `botpods-agents`). An unapproved tool is accepted but the agent cannot call it.

Review the tool list with the user before approving; approve only what the task needs. Set `requires_approval: true` on grants of tools that write or spend.

## Authentication of a connection (`auth_type`)

- `none`.
- `static_headers`: `{"static_headers": {"Authorization": "SECRET_NAME"}}` maps a header name to the **name** of a stored secret, never a value. The secret must be kind `static` and its `allowed_hosts` must include the connection URL's host; the agent must have access to the secret.
- `oauth`: after creating, call `POST /connections/{id}/authorize`. It returns `authorize_url`: give it to the user to open and sign in; the connection then becomes connected. (Also possible in the console, see `botpods-platform/references/console.md`.)

For `local_stdio`, `local` holds `command`, `args`, `env` (variable name to **secret name**), and `egress_hosts` (exact hostnames the process may reach; empty blocks all network). The process only sees placeholders; the real value is substituted on outbound requests to the listed hosts. Local servers need a placement set once for the tenant (`PUT /settings/local-mcp-pool` with `{"pool": "hosted"}` or an `sbp_...` id); while unset, discovery returns `409` and runs that need one are refused with `local_mcp_pool_required`. Confirm the placement with the user. Details: `references/connections.md`.

## Per-tool approval preferences

`GET /connections/{id}/permissions` returns the policy with a `revision` and a `hash` per tool. `PUT` with `{"revision": N, "tools": [{"name", "hash", "require_approval"}]}` changes which tools ask before each call (stale revision: `409`). A grant with `requires_approval: true` on the agent always asks.

## Secrets (write-only vault)

A secret value can never be read back, by you or the agent. Agents use a placeholder that the platform swaps for the real value only on outbound requests to the allowed hosts.

| Kind | Category | Use |
| --- | --- | --- |
| `static` | `workspace` | API key or token; needs `allowed_hosts` (wildcards like `*.example.com` work) |
| `totp_seed` | `workspace` | Base32 TOTP seed for `fill_totp` |
| `fields` | `browser` | Login form fields; needs `allowed_origins` (exact `https://` origins) |
| `browser_session` | `browser` | Saved browser session, captured with `POST /sessions/{id}/browser-sessions` |

- `GET /secrets` lists names, kinds, scopes, hosts and sync status.
- `POST /secrets` creates or replaces. Name: letters, digits, `_`, starts with a letter, up to 64 chars. Replacing an existing name needs `"replace_of": {"revision": <current revision>}`, otherwise `409 revision_conflict`. Scope: `all_agents` or `specific_agents` with `agent_ids`. It updates the agents' `secret_refs` automatically.
- `DELETE /secrets/{name}` removes it from every agent at once. Confirm first.

**Never ask the user to type a secret value into the chat, and never echo one.** The value has to travel in the request body, so have the user put it in their own environment (for example `export MY_SECRET_VALUE=...`) and build the request from that variable (see the example). If that is not possible, send the user to the console Secrets page (`/secrets`).

## Safety

- Confirm before: creating or replacing a secret, deleting a connection or secret, approving tools, setting the local MCP placement.
- Deleting a connection (`POST /connections/{id}/delete`; `DELETE` is not supported) removes its tools from every agent immediately and purges its stored credentials.
- Restrict a secret's `allowed_hosts` to exactly the hosts that need it.

## Examples

```bash
export BOTPODS_API_URL="${BOTPODS_API_URL:-https://platform.botpods.app/v1}"
AUTH=(-H "Authorization: Bearer $BOTPODS_API_TOKEN")

# List connections and secrets (names only; needs connections:read, secrets:read)
curl -sS "$BOTPODS_API_URL/connections" "${AUTH[@]}"
curl -sS "$BOTPODS_API_URL/secrets" "${AUTH[@]}"

# Where do local MCP servers run for this tenant? ({"pool": null} means unset)
curl -sS "$BOTPODS_API_URL/settings/local-mcp-pool" "${AUTH[@]}"

# Store an API key from the user's own environment variable (needs secrets:write).
# The value is read from $EXAMPLE_API_KEY in the shell; it is never typed into a prompt or file.
curl -sS -X POST "$BOTPODS_API_URL/secrets" "${AUTH[@]}" \
  -H "Content-Type: application/json" \
  -d "$(jq -n --arg v "$EXAMPLE_API_KEY" '{
        name: "EXAMPLE_API_KEY", kind: "static", category: "workspace",
        value: $v, allowed_hosts: ["api.example.com"], scope: "all_agents"}')"

# Add a remote MCP server whose Authorization header comes from that secret (needs connections:write)
curl -sS -X POST "$BOTPODS_API_URL/connections" "${AUTH[@]}" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Example tracker",
    "transport": "remote_http",
    "url": "https://mcp.example.com/mcp",
    "auth_type": "static_headers",
    "static_headers": {"Authorization": "EXAMPLE_API_KEY"}
  }'
# The secret's allowed_hosts must include mcp.example.com for this to work.

# Discover, then approve the tools the user chose
curl -sS -X POST "$BOTPODS_API_URL/connections/$CONNECTION_ID/discover" "${AUTH[@]}"
curl -sS -X POST "$BOTPODS_API_URL/connections/$CONNECTION_ID/approve-tools" "${AUTH[@]}" \
  -H "Content-Type: application/json" -d '{"tools": ["search_issues"]}'

# Grant an approved tool to an agent (merge with the agent's existing mcp_tools first!)
curl -sS -X PATCH "$BOTPODS_API_URL/agents/$AGENT_ID" "${AUTH[@]}" \
  -H "Content-Type: application/json" \
  -d "{\"mcp_tools\": [{\"connection_id\": \"$CONNECTION_ID\", \"tool\": \"search_issues\"}]}"

# OAuth connections: get the URL the user must open
curl -sS -X POST "$BOTPODS_API_URL/connections/$CONNECTION_ID/authorize" "${AUTH[@]}"

# Read and change per-tool approval preferences
curl -sS "$BOTPODS_API_URL/connections/$CONNECTION_ID/permissions" "${AUTH[@]}"
```

Send the agent's complete `mcp_tools` list (read the agent first, add your grant, send it back) and check the response, so existing grants are not lost.

## Related

- https://bot-pods.mintlify.site/guides/mcp-connections
- https://bot-pods.mintlify.site/guides/secrets
