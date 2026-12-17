# Console hand-off

Use this table when an operation is not available through the API (or a call was denied) and the user must do it in the BotPods console at https://platform.botpods.app. If a tool error or a hosted MCP guide returns a `console` object, prefer that; this table mirrors it.

Always tell the user (1) why you cannot do it, (2) the link, (3) the steps, (4) the how-to doc, and (5) how you will confirm afterwards. The console redirects to sign-in first, then to the page, so the links work for a signed-in or signed-out user. The user must be a member of the tenant with the needed console permissions (an Administrator can do everything).

Docs host: https://docs.botpods.app

## Governance and access

| The user needs to... | Console page | Steps | How-to |
| --- | --- | --- | --- |
| Invite or remove a teammate, change a member's roles | [Users](https://platform.botpods.app/users) (Users & Team, tab Console Team) | Add Member, enter the email, add at least one role binding, Save Member. No email is sent: tell the teammate to sign in with that exact address. | [Team and tenants](https://docs.botpods.app/guides/team-and-tenants) |
| Create or edit a role, widen or narrow scopes | [Roles](https://platform.botpods.app/roles) | Create Role, name it, tick the scopes (see the Scope presets in `botpods-platform`), Create Role. Attach it under Service Accounts or Users & Team. | [Roles and scopes](https://docs.botpods.app/guides/roles-and-scopes) |
| Create a service account, attach a role, make or revoke a token | [Service Accounts](https://platform.botpods.app/service-accounts) | Create Service Account, pick a Role (optionally restrict to agents or end users), Create. Open its drawer, choose a Token expiry on the token tab, Generate API Token, copy it once into their CI secret store or password manager (never into the chat). | [Authentication](https://docs.botpods.app/guides/authentication) |
| Rename the tenant, set the model-provider key, delete the tenant | [Tenant page](https://platform.botpods.app/settings) | Open the tenant page. Administrators only. | [Team and tenants](https://docs.botpods.app/guides/team-and-tenants) |
| Connect a coding agent or widen its access | [Connect your agent](https://platform.botpods.app/connect-agent) | Follow the page: for OAuth, add the MCP server URL and sign in (revoke or review under Connected apps); for CI and REST, pick a scope preset, create the service account and token and store it in their CI secret store. | [Connect your coding agent](https://docs.botpods.app/guides/agents/connect-your-agent) |
| See or raise plan limits (agents, sessions, hosted compute, ...) | [Plan Limits](https://platform.botpods.app/plan-limits) (Plan & limits) | Read what the plan includes and current usage. Plan changes are not available through the API. | [Errors, limits and pagination](https://docs.botpods.app/guides/errors) |
| Read or export the audit log in the UI | [Audit Logs](https://platform.botpods.app/audit-logs) | Filter by actor, action, outcome and date; export JSONL or CSV. The audit log has no MCP tool. | [Audit log](https://docs.botpods.app/guides/audit-log) |
| Set tenant budget caps | [Usage](https://platform.botpods.app/usage) (Usage & Budgets) | Fill Tenant Budget Controls (daily and monthly USD), Save Budgets. | [Usage and budgets](https://docs.botpods.app/guides/usage-and-budgets) |

## File uploads

| The user needs to... | Where | Steps | How-to |
| --- | --- | --- | --- |
| Give an agent an image | REST only: `POST /v1/sessions/SESSION_ID/attachments` (needs `sessions:write`, max 10 MB, images only), then reference it in a message. Binary uploads are not available over MCP: ask the user to attach the image in the console Playground instead. | See `botpods-sessions`. | [Sessions and runs](https://docs.botpods.app/guides/sessions-and-runs) |
| Give an agent any other file | The API has no general file upload. Ask the user to chat with the agent in the console Playground at [Playground](https://platform.botpods.app/playground), or to make the file reachable by URL and let the agent fetch it with its workspace tools. | Confirm the agent has the workspace tools and, for fetching files, the right allowed hosts. | [Sessions and runs](https://docs.botpods.app/guides/sessions-and-runs) |

## Resource pages (when the user wants to see or edit things visually)

| Resource | Console page | How-to |
| --- | --- | --- |
| Agents (create, publish, archive) | [Agents](https://platform.botpods.app/agents) | [Agents](https://docs.botpods.app/guides/agents) |
| Chat with an agent, approve tool calls | [Playground](https://platform.botpods.app/playground) | [Sessions and runs](https://docs.botpods.app/guides/sessions-and-runs) |
| Environments and sandbox pools | [Environments](https://platform.botpods.app/environments) | [Environments](https://docs.botpods.app/guides/environments), [Sandbox pools](https://docs.botpods.app/guides/sandbox-pools) |
| MCP connections (add, OAuth authorize) | [MCP Servers](https://platform.botpods.app/mcp-servers) | [MCP connections](https://docs.botpods.app/guides/mcp-connections) |
| Secrets vault (the user enters secret values here, never in chat) | [Secrets](https://platform.botpods.app/secrets) | [Secrets](https://docs.botpods.app/guides/secrets) |
| Schedules and webhook triggers | [Automations](https://platform.botpods.app/automations) | [Schedules and triggers](https://docs.botpods.app/guides/automations) |
| Outbound webhooks | [Webhooks](https://platform.botpods.app/webhooks) | [Outbound webhooks](https://docs.botpods.app/guides/webhooks) |
| Tenant default model, prompt and run limits | [Runtime defaults](https://platform.botpods.app/runtime-settings) | [Models](https://docs.botpods.app/guides/models-and-settings) |
| Usage and budgets | [Usage](https://platform.botpods.app/usage) | [Usage and budgets](https://docs.botpods.app/guides/usage-and-budgets) |
| End users (managed users, budgets) | [Users](https://platform.botpods.app/users) (tab Managed Runtime Users) | [End users](https://docs.botpods.app/guides/runtime-users) |

## Typical hand-offs

- A tool call denied because the scope was not granted to this OAuth connection: the user reconnects with a wider access level (Claude Code: reconnect the `botpods` server and authenticate again; or revoke it at the Connect your agent page, Connected apps, and sign in again). If their role lacks it, a tenant admin changes the role at the Roles page.
- `403 insufficient_scope` on a write over REST: the token's role lacks the scope. Send the user to the Roles page (add the scope) and, if the role is shared, the Service Accounts page (check the binding).
- `403 acting_user_denied`: the binding is restricted to other end users. Service Accounts page, Edit Bindings.
- `403 limit_exceeded` or `hosted_compute_not_entitled`: the Plan Limits page.
- `401 invalid_token` after it worked before: over MCP, the sign-in expired or was revoked, so the user reconnects the server and authenticates again. Over REST, the token expired or was revoked: Service Accounts page, open the account, Generate API Token.
- Agent cannot run because no model key is configured: the tenant page, add the key.
- An MCP connection needs OAuth: call `botpods_authorize_connection` with the `connection_id`, give the user the returned `authorize_url` to open; or the MCP Servers page, Authorize OAuth.
