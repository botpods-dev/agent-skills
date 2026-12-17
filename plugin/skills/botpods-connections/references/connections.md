# Connection reference

## Creating a connection

Remote: `botpods_create_connection` with `name`, `transport` remote_http, `url` (a secure web address of the MCP server), and `auth_type` static_headers with `static_headers` mapping a header name to a secret name.

Local (a process in the agent's sandbox): `transport` is `local_stdio`, `auth_type` is usually `none`, and the `local` object describes the process to start and its `egress_hosts`. Its exact fields are in the `botpods_create_connection` tool schema.

`name` is 1 to 80 characters. Remote addresses must be secure and on a public MCP host the platform allows.

## Local server secrets

The variable map inside `local` maps a variable name to a secret name. The secret must be kind `static`, its `allowed_hosts` must cover every `egress_hosts` entry, and the agent must have access. On a customer-run pool `egress_hosts` must be exact hostnames (no wildcards).

## Placement errors

| Status | Code | Meaning |
| --- | --- | --- |
| 403 | `limit_exceeded` | Plan does not include local MCP servers. |
| 403 | `hosted_compute_not_entitled` | `hosted` chosen but the plan lacks hosted compute. |
| 400 | `invalid_sandbox_pool` | Pool missing or revoked. |
| 400 | `pool_lacks_mcp` | The pool lacks the `mcp` capability. |
| 409 | | `discover` or `approve-tools` while no placement is set. |

## Discovery notes

Discovery for a local server starts it on the tenant's placement, lists tools and stops it. No secret values are delivered during discovery, so a server that needs its secret just to start may fail discovery. A cold start on a customer pool can be slow; retry once.

## Secrets: console-created

Secret values are entered by the user on the Secrets page of the console (see `botpods-platform/references/console.md`); never send one through a tool call. What you can rely on afterwards: `botpods_list_secrets` lists metadata (name, kind, category, scope, `allowed_hosts` or `allowed_origins`, sync status, revision, never the value), and connections and agents refer to a secret by name.

The console creates two common shapes (the user fills in the values, not you):

- A static secret: a name, kind static, category workspace, the allowed hosts, and a scope of all agents or specific agents.
- Browser login fields: a name, kind fields, category browser, a list of field definitions (username and password), the allowed origins (exact origins with the https scheme), and a scope.

The result of creating one holds the secret metadata (never the value), the agent access policy and a sync summary. Errors: `400 invalid_request`, `400 agent_not_found` (`error.field` is `agent_ids`), `409 revision_conflict`.
