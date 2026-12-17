# Connection reference

Source: the MCP connections guide in the BotPods docs.

## Create bodies

Remote: `botpods_create_connection` with `name` "Issue tracker", `transport` "remote_http", `url` "MCP_SERVER_URL" (an HTTPS address), `auth_type` "static_headers" and `static_headers` `{"X-Api-Key": "TRACKER_KEY"}`.

Local (a process in the agent's sandbox): `transport` is `local_stdio`, `auth_type` is usually `none`, and the `local` object describes the process to start and its `egress_hosts`. Its exact fields are in the `botpods_create_connection` tool schema.

`name` is 1 to 80 characters. Remote URLs must be HTTPS on a public MCP host the platform allows.

## Local server secrets

The variable map inside `local` maps a variable name to a secret name, for example `TRACKER_KEY` to the secret `TRACKER_KEY`. The secret must be kind `static`, its `allowed_hosts` must cover every `egress_hosts` entry, and the agent must have access. On a customer-run pool `egress_hosts` must be exact hostnames (no wildcards).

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

Secret values are entered by the user on the Secrets page of the console (see [console reference](../../botpods-platform/references/console.md)); never send one through a tool call. What you can rely on afterwards: `botpods_list_secrets` lists metadata (name, kind, category, scope, `allowed_hosts` or `allowed_origins`, sync status, revision, never the value), and connections and agents refer to a secret by name.

The console creates secrets with these shapes (shown for the metadata; the value fields are filled in by the user, not by you):

- Static secret: `name` "GITHUB_TOKEN", `kind` "static", `category` "workspace", `allowed_hosts` `["API_HOST"]`, `scope` "specific_agents", `agent_ids` `["agt-00000000-0000-4000-8000-000000000000"]`.
- Browser login fields: `name` "ACME_LOGIN", `kind` "fields", `category` "browser", `fields` `[{"key": "username", "name": "Username", "type": "email"}, {"key": "password", "name": "Password", "type": "password"}]`, `allowed_origins` `["APP_ORIGIN"]` (exact origins with the https scheme), `scope` "all_agents".

Create response `201`: `secret` (metadata, never the value), `policy` (agent access) and `sync` (`syncedAgents`, `updatedAgents`, `failedAgents`). Errors: `400 invalid_request`, `400 agent_not_found` (`error.field` is `agent_ids`), `409 revision_conflict`.
