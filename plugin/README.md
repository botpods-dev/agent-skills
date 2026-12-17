# BotPods plugin for Claude Code

Build, run and automate AI agents on the [BotPods](https://platform.botpods.app) platform from Claude Code. The plugin adds the hosted BotPods MCP server and skills that teach Claude the platform's concepts and workflows.

## What it adds

- **The BotPods MCP server** (`https://platform.botpods.app/mcp`). It signs you in with OAuth in the browser: no token to create, store or paste.
- **Skills**:

| Skill | What it covers |
| --- | --- |
| [`botpods-platform`](skills/botpods-platform/SKILL.md) | Core: concepts, connecting the MCP server, errors, pagination, ID formats, access levels, and what to do in the console |
| [`botpods-agents`](skills/botpods-agents/SKILL.md) | Create, update, publish and archive agents; models; environments |
| [`botpods-sessions`](skills/botpods-sessions/SKILL.md) | Sessions, messages, polling session events, approving, rejecting, answering and cancelling runs |
| [`botpods-connections`](skills/botpods-connections/SKILL.md) | MCP connections, tool discovery and approval, permissions, OAuth, secrets |
| [`botpods-automation`](skills/botpods-automation/SKILL.md) | Schedules, webhook triggers and outbound webhooks |
| [`botpods-sandbox-pools`](skills/botpods-sandbox-pools/SKILL.md) | What remote sandbox pools are and how to manage them in the console |

## Sign in

The first time Claude uses BotPods, Claude Code asks you to connect the `botpods` server: authenticate, and your browser opens the BotPods console: sign in, pick a tenant and the access to grant (Read-only, Build or Operate), and approve. Claude then acts as you, with your role narrowed to what you granted. Governance (members, roles, service accounts, tenant configuration) can never be granted.

To change the access level, reconnect the `botpods` server from Claude Code's MCP server list and authenticate again. To revoke access, open the console, go to Connect your agent, then Connected apps.

## What Claude will and will not do

- It reads state before it writes, and asks you to confirm before anything destructive or costly: archiving or deleting, cancelling runs, creating or deleting schedules, deleting secrets or webhooks, starting sessions.
- It never asks for a token or a secret value in the chat. You enter secret values in the console.
- When something cannot be done through the MCP server (team members, roles, service accounts, tenant configuration, secret values, triggers, webhook creation, sandbox pools, plan limits, widening its own access), it tells you why and sends you to the right console page with short steps.

## Links

- Documentation: https://docs.botpods.app
- Console: https://platform.botpods.app
- Docs guides:
  - Concepts: https://docs.botpods.app/guides/concepts
  - Authentication: https://docs.botpods.app/guides/authentication
  - Connect your coding agent: https://docs.botpods.app/guides/agents/connect-your-agent
  - Roles and scopes: https://docs.botpods.app/guides/roles-and-scopes
  - Team and tenants: https://docs.botpods.app/guides/team-and-tenants
  - Errors, limits and pagination: https://docs.botpods.app/guides/errors
  - Audit log: https://docs.botpods.app/guides/audit-log
  - Usage and budgets: https://docs.botpods.app/guides/usage-and-budgets
  - Agents (including what archiving does): https://docs.botpods.app/guides/agents
  - Models: https://docs.botpods.app/guides/models-and-settings
  - Environments: https://docs.botpods.app/guides/environments
  - Sandbox pools: https://docs.botpods.app/guides/sandbox-pools
  - Sessions and runs: https://docs.botpods.app/guides/sessions-and-runs
  - Streaming: https://docs.botpods.app/guides/streaming
  - MCP connections: https://docs.botpods.app/guides/mcp-connections
  - Secrets: https://docs.botpods.app/guides/secrets
  - Schedules and triggers: https://docs.botpods.app/guides/automations
  - Outbound webhooks: https://docs.botpods.app/guides/webhooks
  - End users: https://docs.botpods.app/guides/runtime-users
  - API reference, introduction: https://docs.botpods.app/api-reference/introduction
  - API reference, create agent: https://docs.botpods.app/api-reference/agents/create-agent
- Privacy policy: https://botpods.app/privacy
- Source: https://github.com/botpods-dev/agent-skills

## License

[Apache-2.0](LICENSE)
