# Console hand-off

Use this table when an operation is not available through the API (or a call was denied) and the user must do it in the BotPods console. Call `botpods_console_guide` (optionally with a `topic`) first: it returns the exact console links, steps and docs links. If a tool error also returns a `console` object, prefer that; this table mirrors it in words.

Always tell the user (1) why you cannot do it, (2) the console page name, (3) the steps, (4) the how-to guide, and (5) how you will confirm afterwards. The console asks the user to sign in first, then opens the page. The user must be a member of the tenant with the needed console permissions (an Administrator can do everything).

The how-to guides are in the BotPods docs.

## Governance and access

| The user needs to... | Console page | Steps | How-to |
| --- | --- | --- | --- |
| Invite or remove a teammate, change a member's roles | Users (Users & Team, tab Console Team) | Add Member, enter the email, add at least one role binding, Save Member. No email is sent: tell the teammate to sign in with that exact address. | Team and tenants guide |
| Create or edit a role, widen or narrow scopes | Roles | Create Role, name it, tick the scopes (see the Scope presets in `botpods-platform`), Create Role. Attach it under Service Accounts or Users & Team. | Roles and scopes guide |
| Create a service account, attach a role, make or revoke a token | Service Accounts | Create Service Account, pick a Role (optionally restrict to agents or end users), Create. Open its drawer, choose a Token expiry on the token tab, Generate API Token, copy it once into their CI secret store or password manager (never into the chat). | Authentication guide |
| Rename the tenant, set the model-provider key, delete the tenant | Tenant page | Open the tenant page. Administrators only. | Team and tenants guide |
| Connect a coding agent or widen its access | Connect your agent | Follow the page: for OAuth, add the BotPods MCP server and sign in (revoke or review under Connected apps); for CI and REST, pick a scope preset, create the service account and token and store it in their CI secret store. | Connect your coding agent guide |
| See or raise plan limits (agents, sessions, hosted compute, ...) | Plan & limits | Read what the plan includes and current usage. Plan changes are not available through the API. | Errors, limits and pagination guide |
| Read or export the audit log in the UI | Audit Logs | Filter by actor, action, outcome and date; export JSONL or CSV. The audit log has no MCP tool. | Audit log guide |
| Set tenant budget caps | Usage & Budgets | Fill Tenant Budget Controls (daily and monthly USD), Save Budgets. | Usage and budgets guide |

## File uploads

| The user needs to... | Where | Steps | How-to |
| --- | --- | --- | --- |
| Give an agent an image | REST only: the session attachments operation (needs `sessions:write`, max 10 MB, images only), then reference it in a message. Binary uploads are not available over MCP: ask the user to attach the image in the console Playground instead. | See `botpods-sessions`. | Sessions and runs guide |
| Give an agent any other file | The API has no general file upload. Ask the user to chat with the agent in the console Playground, or to make the file reachable by URL and let the agent fetch it with its workspace tools. | Confirm the agent has the workspace tools and, for fetching files, the right allowed hosts. | Sessions and runs guide |

## Resource pages (when the user wants to see or edit things visually)

| Resource | Console page | How-to |
| --- | --- | --- |
| Agents (create, publish, archive) | Agents | Agents guide |
| Chat with an agent, approve tool calls | Playground | Sessions and runs guide |
| Environments and sandbox pools | Environments | Environments guide, Sandbox pools guide |
| MCP connections (add, OAuth authorize) | MCP Servers | MCP connections guide |
| Secrets vault (the user enters secret values here, never in chat) | Secrets | Secrets guide |
| Schedules and webhook triggers | Automations | Schedules and triggers guide |
| Outbound webhooks | Webhooks | Outbound webhooks guide |
| Tenant default model, prompt and run limits | Runtime defaults | Models guide |
| Usage and budgets | Usage & Budgets | Usage and budgets guide |
| End users (managed users, budgets) | Users (tab Managed Runtime Users) | End users guide |

## Typical hand-offs

- A tool call denied because the scope was not granted to this OAuth connection: the user reconnects with a wider access level (Claude Code: reconnect the `botpods` server and authenticate again; or revoke it at the Connect your agent page, Connected apps, and sign in again). If their role lacks it, a tenant admin changes the role at the Roles page.
- `403 insufficient_scope` on a write over REST: the token's role lacks the scope. Send the user to the Roles page (add the scope) and, if the role is shared, the Service Accounts page (check the binding).
- `403 acting_user_denied`: the binding is restricted to other end users. Service Accounts page, Edit Bindings.
- `403 limit_exceeded` or `hosted_compute_not_entitled`: the Plan & limits page.
- `401 invalid_token` after it worked before: over MCP, the sign-in expired or was revoked, so the user reconnects the server and authenticates again. Over REST, the token expired or was revoked: Service Accounts page, open the account, Generate API Token.
- Agent cannot run because no model key is configured: the tenant page, add the key.
- An MCP connection needs OAuth: call `botpods_authorize_connection` with the `connection_id`, give the user the returned `authorize_url` to open; or the MCP Servers page, Authorize OAuth.
