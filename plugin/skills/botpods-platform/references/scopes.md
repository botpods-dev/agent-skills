# Scopes

A scope allows one kind of action. Over MCP the user picks an access level when connecting, and the connection's scopes are the user's role narrowed to that level. For REST, a role is a set of scopes; a role binding gives a role to a service account and can be restricted to specific agents and/or end users. Service accounts never receive governance scopes (roles, members, service accounts, tenant configuration): those are console-only.

| Group | Scopes | Allows |
| --- | --- | --- |
| Agents | `agents:read`, `agents:write` | Read, create, update, publish, archive agents. `agents:read` also covers the model tools (`botpods_list_models`, `botpods_list_model_catalog`, `botpods_list_model_endpoints`). |
| Sessions and runs | `sessions:read`, `sessions:write`, `runs:write` | `sessions:read`: read sessions, events, history, files, security events. `sessions:write`: create sessions, upload attachments. `runs:write`: send messages, approve, reject, answer, dismiss, cancel runs. |
| Environments | `environments:read`, `environments:write` | Environments and the tenant default environment. |
| MCP and secrets | `connections:read`, `connections:write`, `secrets:read`, `secrets:write` | MCP connections (discover, approve tools, permissions, authorize, delete) and secrets. Secret values are never readable. |
| Automations | `schedules:read`, `schedules:write`, `triggers:read`, `triggers:write` | Schedules and webhook triggers. |
| End users | `users:read`, `users:write` | Manage end users (`tusr_*`). |
| Webhooks | `webhooks:read`, `webhooks:write` | Outbound webhook endpoints. |
| Sandbox pools | `sandbox_pools:read`, `sandbox_pools:write` | Remote sandbox pools. |
| Observability | `usage:read`, `audit:read` | Usage and the audit log. |
| Tenant defaults | The tenant runtime defaults read and write scopes (listed under Tenant defaults in the console role editor), `user_budgets:read`, `user_budgets:write` | Tenant default model, prompt and run limits; per-user budgets. |

Saving a browser session secret from a session needs both `secrets:write` and `sessions:write`.

## Presets

| Preset | Scopes |
| --- | --- |
| Read-only | `agents:read`, `sessions:read`, `environments:read`, `connections:read`, `secrets:read`, `schedules:read`, `triggers:read`, `users:read`, `webhooks:read`, `usage:read`, `audit:read`, the tenant runtime defaults read scope, `user_budgets:read`, `sandbox_pools:read` |
| Build | Read-only plus `agents:write`, `environments:write`, `connections:write`, `secrets:write` |
| Operate | Build plus `sessions:write`, `runs:write`, `schedules:write`, `triggers:write`, `webhooks:write` |

Not in any preset (ask for them explicitly only when needed): `users:write`, `sandbox_pools:write`, the tenant runtime defaults write scope, `user_budgets:write`.

## Restricted bindings

A binding can limit its scopes to chosen agents and/or end users. These scopes honor restrictions: `agents:*`, `sessions:*`, `runs:write`, `schedules:*`, `triggers:*`, `secrets:*`, `connections:*`. A `403 forbidden_resource` or `agent_access_denied` means the scope is granted but the target is outside the binding.

Guide: the Roles and scopes guide in the BotPods docs.
