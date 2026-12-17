# BotPods plugin for Claude Code

Build, run and automate AI agents on the [BotPods](https://platform.botpods.app) platform from Claude Code. The plugin adds the hosted BotPods MCP server and skills that teach Claude the platform's concepts and workflows.

## Install

```text
/plugin install botpods --marketplace botpods-dev/agent-skills
```

On older Claude Code versions, add the marketplace first:

```text
/plugin marketplace add botpods-dev/agent-skills
/plugin install botpods@botpods
```

## What it adds

- **The BotPods MCP server** (`https://platform.botpods.app/mcp`, configured in `.mcp.json`). It signs you in with OAuth in the browser: no token to create, store or paste.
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

After installing, run `/mcp`, select `botpods` and authenticate. Your browser opens the BotPods console: sign in, pick a tenant and the access to grant (Read-only, Build or Operate), and approve. Claude then acts as you, with your role narrowed to what you granted. Governance (members, roles, service accounts, tenant settings) can never be granted.

To change the access level, run `/mcp` and authenticate again. To revoke access, open the console, go to Connect your agent, then Connected apps.

## What Claude will and will not do

- It reads state before it writes, and asks you to confirm before anything destructive or costly: archiving or deleting, cancelling runs, creating or deleting schedules, deleting secrets or webhooks, starting sessions.
- It never asks for a token or a secret value in the chat. You enter secret values in the console.
- When something cannot be done through the MCP server (team members, roles, service accounts, tenant settings, secret values, triggers, webhook creation, sandbox pools, plan limits, widening its own access), it tells you why and sends you to the right console page with short steps.

## Links

- Documentation: https://docs.botpods.app
- Connect your agent guide: https://docs.botpods.app/guides/agents/connect-your-agent
- Privacy policy: https://botpods.app/privacy
- Source: https://github.com/botpods-dev/agent-skills

## License

[Apache-2.0](LICENSE)
