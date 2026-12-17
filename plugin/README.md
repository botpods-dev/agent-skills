# BotPods plugin for Claude Code

Build, run and automate AI agents on the BotPods platform from Claude Code. The plugin connects the hosted BotPods MCP server and adds skills that teach Claude the platform's concepts and workflows.

## What it adds

- **The BotPods MCP server.** It signs you in with OAuth in the browser: there is no token to create, store or paste.
- **Skills** that Claude loads when a task needs them:

| Skill | What it covers |
| --- | --- |
| botpods-platform | Core: concepts, the MCP connection, errors, pagination, ID formats, access levels, and what to do in the console |
| botpods-agents | Create, update, publish and archive agents; models; environments |
| botpods-sessions | Sessions, messages, polling session events, approving, rejecting, answering and cancelling runs |
| botpods-connections | MCP connections, tool discovery and approval, permissions, OAuth, secrets |
| botpods-automation | Schedules, webhook triggers and outbound webhooks |
| botpods-sandbox-pools | What remote sandbox pools are and how to manage them in the console |

## Sign in

The first time Claude uses BotPods, your browser opens the BotPods console. Sign in, pick a tenant and the access to grant (Read-only, Build or Operate), and approve. Claude then acts as you, with your role narrowed to what you granted. Governance (members, roles, service accounts, tenant configuration) can never be granted.

To change the access level or revoke access, open the console, go to Connect your agent, then Connected apps. After a revoke, BotPods asks you to sign in again the next time Claude uses it.

## Example prompts

- "List my BotPods agents and their models."
- "Create a draft agent that summarizes meeting notes, with a small daily budget, and show me its configuration before publishing."
- "Start a session with my support agent, send it a short test message and show me the answer."
- "The last run is waiting for approval. Show me what it wants to do and wait for my decision."
- "How much did my agents spend this week, per agent?"
- "Add a schedule that runs my report agent on weekday mornings, after you confirm the timing with me."

## What Claude will and will not do

- It reads state before it writes, and asks you to confirm before anything destructive or costly: archiving or deleting, cancelling runs, creating or deleting schedules, deleting secrets or webhooks, starting sessions.
- It never asks for a token or a secret value in the chat. You enter secret values in the console.
- When something cannot be done through the MCP server (team members, roles, service accounts, tenant configuration, secret values, triggers, webhook creation, sandbox pools, plan limits, widening its own access), it tells you why and points you to the right console page with short steps.

## Troubleshooting

- **The BotPods tools are missing.** The connection is not active yet. Open the Connect your agent page in the BotPods console and sign in, then ask Claude again.
- **Access denied or a missing scope.** The access level you granted is too narrow for the task. Revoke the connection under Connected apps in the console, then sign in again the next time Claude uses BotPods and choose a wider access level.
- **Still denied after that.** Your role in the tenant lacks the permission. Ask a tenant administrator to change your role.
- **The sign-in expired.** Sign in again when BotPods asks.
- **A task needs the console.** Claude names the page and the steps; tell Claude when you are done and it will check the result.

## Links

- Documentation: https://docs.botpods.app
- Privacy policy: https://botpods.app/privacy
- Source: https://github.com/botpods-dev/agent-skills

## License

Apache-2.0, see the LICENSE file.
