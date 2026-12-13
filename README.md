# BotPods agent skills

Skills that teach coding agents (Claude Code, Codex, Cursor and others) to work with the [BotPods](https://platform.botpods.app) platform API: concepts, authentication, and workflows for agents, sessions, runs, MCP connections, secrets, schedules, triggers, webhooks and sandbox pools.

| Skill | What it covers |
| --- | --- |
| [`botpods-platform`](skills/botpods-platform/SKILL.md) | Core: concepts, base URL, auth, errors, pagination, ID formats, scope presets, and what to do in the console |
| [`botpods-agents`](skills/botpods-agents/SKILL.md) | Create, update, publish and archive agents; models; environments |
| [`botpods-sessions`](skills/botpods-sessions/SKILL.md) | Sessions, messages, the SSE event stream, approving, rejecting, answering and cancelling runs |
| [`botpods-connections`](skills/botpods-connections/SKILL.md) | MCP connections, tool discovery and approval, permissions, OAuth, secrets |
| [`botpods-automation`](skills/botpods-automation/SKILL.md) | Schedules, webhook triggers and outbound webhooks |
| [`botpods-sandbox-pools`](skills/botpods-sandbox-pools/SKILL.md) | Managing remote sandbox pools |

Documentation: https://bot-pods.mintlify.site. API base URL: `https://platform.botpods.app/v1`.

## 1. Give your agent access

The skills call the BotPods API with a service-account token. You create it once, in the [platform console](https://platform.botpods.app):

1. **Roles**: create a role with the smallest preset that covers the job (below).
2. **Service accounts**: create a service account and attach the role.
3. **Credentials**: generate an API token with an **expiry**. It is shown once.

Then export it in the shell where your agent runs. **Never paste the token into the chat with the agent or commit it.**

```bash
export BOTPODS_API_TOKEN="bp_tok_..."
# optional, this is the default
export BOTPODS_API_URL="https://platform.botpods.app/v1"
```

Check it works:

```bash
curl -sS "${BOTPODS_API_URL:-https://platform.botpods.app/v1}/agents?limit=1" \
  -H "Authorization: Bearer $BOTPODS_API_TOKEN"
```

Step-by-step guide: https://bot-pods.mintlify.site/guides/agents/connect-your-agent

### Scope presets

| Preset | Scopes |
| --- | --- |
| Read-only | Every `*:read` scope plus `usage:read`: `agents:read`, `sessions:read`, `environments:read`, `connections:read`, `secrets:read`, `schedules:read`, `triggers:read`, `users:read`, `webhooks:read`, `usage:read`, `audit:read`, `runtime_settings:read`, `user_budgets:read`, `sandbox_pools:read` |
| Build | Read-only plus `agents:write`, `environments:write`, `connections:write`, `secrets:write` |
| Operate | Build plus `sessions:write`, `runs:write`, `schedules:write`, `triggers:write`, `webhooks:write` |

Start with Read-only to explore, Build to create agents, Operate to run and automate them. Secret values are write-only: no scope can read them back.

## 2. Install the skills

### Any agent, with the `skills` CLI

```bash
# list what is available
npx skills add botpods-dev/agent-skills --list

# install everything for the agents on this machine
npx skills add botpods-dev/agent-skills

# or pick agents and skills
npx skills add botpods-dev/agent-skills -a claude-code -a codex --skill botpods-platform --skill botpods-agents
```

See the [`skills` CLI](https://github.com/vercel-labs/skills) for the list of supported agents and options.

### Claude Code plugin

```text
/plugin marketplace add botpods-dev/agent-skills
/plugin install botpods@botpods
```

### Manual

Copy any folder under `skills/` into your agent's skills directory (for example `.claude/skills/` or `~/.claude/skills/`).

## What the agent will and will not do

- It reads the token only from `BOTPODS_API_TOKEN`; it never asks you to paste it.
- It reads state before it writes, and asks you to confirm before anything destructive or costly: archiving or deleting, cancelling runs, creating schedules or triggers, handling secrets, starting sessions.
- When something cannot be done through the API (team members, roles, service accounts, tenant settings, plan limits, the audit log UI, widening its own access), it tells you why and sends you to the right console page with short steps. The table is in [`skills/botpods-platform/references/console.md`](skills/botpods-platform/references/console.md).

## Maintaining this repository

- Each skill is `skills/<name>/SKILL.md` with YAML frontmatter (`name` equal to the directory, and a short `description`). Put long material in `references/` and helpers in `scripts/`.
- Content follows the public API: https://bot-pods.mintlify.site/api-reference/introduction. Link to the docs rather than copying large sections. Never document undocumented or internal behavior.
- Use only placeholder IDs and values in examples (`agt-...`, `tusr_000...`, `bp_tok_...`).
- The scope presets appear in the README, in `skills/botpods-platform/SKILL.md` and in `references/scopes.md`. Keep all three identical to the presets on the console's "Connect your agent" page and in the docs.
- The console hand-off table (`skills/botpods-platform/references/console.md`) is mirrored by the platform's MCP console guide. Update both together when a console page, label or path changes.
- The Claude Code plugin lives in `plugins/botpods/`. Its `skills` entry is a symlink to the shared `skills/` directory, so there is a single copy of each skill. Claude Code copies the linked files into its plugin cache on install. Do not replace the link with a copy.
- The marketplace is named `botpods` (the name `agent-skills` is reserved by Claude Code). Bump `version` in `plugins/botpods/.claude-plugin/plugin.json` when you release changes users should receive.
- Run `node scripts/validate.mjs` before committing (frontmatter, manifests, relative links, token-like strings; set `VALIDATE_EXTRA_DENYLIST` to a local file of extra terms to block). CI also runs a link check and a secret scan.
- `plugins/botpods/.mcp.json` is intentionally absent until the hosted MCP server is available.

## License

[Apache-2.0](LICENSE)
