# Connection reference

Source: https://bot-pods.mintlify.site/guides/mcp-connections

## Create bodies

Remote:

```json
{
  "name": "Issue tracker",
  "transport": "remote_http",
  "url": "https://mcp.example.com/mcp",
  "auth_type": "static_headers",
  "static_headers": {"Authorization": "TRACKER_TOKEN"}
}
```

Local (a process in the agent's sandbox):

```json
{
  "name": "Filesystem",
  "transport": "local_stdio",
  "auth_type": "none",
  "local": {
    "command": "npx",
    "args": ["-y", "@modelcontextprotocol/server-filesystem", "/workspace"],
    "env": {},
    "egress_hosts": ["registry.npmjs.org"]
  }
}
```

`name` is 1 to 80 characters. Remote URLs must be HTTPS on a public MCP host the platform allows.

## Local server secrets

`local.env` maps an environment variable to a secret name: `{"TRACKER_TOKEN": "TRACKER_TOKEN"}`. The secret must be kind `static`, its `allowed_hosts` must cover every `egress_hosts` entry, and the agent must have access. On a customer-run pool `egress_hosts` must be exact hostnames (no wildcards).

## Placement errors

| Status | Code | Meaning |
| --- | --- | --- |
| 403 | `limit_exceeded` | Plan does not include local MCP servers. |
| 403 | `hosted_compute_not_entitled` | `hosted` chosen but the plan lacks hosted compute. |
| 400 | `invalid_sandbox_pool` | Pool missing or revoked. |
| 400 | `pool_lacks_mcp` | The pool lacks the `mcp` capability. |
| 409 | | `discover` or `approve-tools` while no placement is set. |

## Discovery notes

Discovery for a local server starts it on the tenant's placement, lists tools and stops it. No secret values are delivered during discovery, so a server that needs its secret just to start may fail discovery. A cold `npx` start on a customer pool can be slow; retry once.

## Secrets: create bodies

```json
{"name": "GITHUB_TOKEN", "kind": "static", "category": "workspace", "value": "<from the user's environment>",
 "allowed_hosts": ["api.github.com"], "scope": "specific_agents", "agent_ids": ["agt-00000000-0000-4000-8000-000000000000"]}
```

```json
{"name": "ACME_LOGIN", "kind": "fields", "category": "browser",
 "fields": [{"key": "username", "name": "Username", "type": "email", "value": "..."},
            {"key": "password", "name": "Password", "type": "password", "value": "..."}],
 "allowed_origins": ["https://app.example.com"], "scope": "all_agents"}
```

Response `201`: `secret` (metadata, never the value), `policy` (agent access) and `sync` (`syncedAgents`, `updatedAgents`, `failedAgents`). Errors: `400 invalid_request`, `400 agent_not_found` (`error.field` is `agent_ids`), `409 revision_conflict`.
