# BotPods agent skills

Skills that teach coding agents (Claude Code, Codex, Cursor and others) to work with the [BotPods](https://platform.botpods.app) platform API: concepts, authentication, and workflows for agents, sessions, runs, MCP connections, secrets, schedules, triggers, webhooks and sandbox pools.

| Skill | What it covers |
| --- | --- |
| [`botpods-platform`](plugin/skills/botpods-platform/SKILL.md) | Core: concepts, connecting the MCP server, errors, pagination, ID formats, scope presets, and what to do in the console |
| [`botpods-agents`](plugin/skills/botpods-agents/SKILL.md) | Create, update, publish and archive agents; models; environments |
| [`botpods-sessions`](plugin/skills/botpods-sessions/SKILL.md) | Sessions, messages, polling session events, approving, rejecting, answering and cancelling runs |
| [`botpods-connections`](plugin/skills/botpods-connections/SKILL.md) | MCP connections, tool discovery and approval, permissions, OAuth, secrets |
| [`botpods-automation`](plugin/skills/botpods-automation/SKILL.md) | Schedules, webhook triggers and outbound webhooks |
| [`botpods-sandbox-pools`](plugin/skills/botpods-sandbox-pools/SKILL.md) | What remote sandbox pools are and how to manage them in the console |

Documentation: [docs.botpods.app](https://docs.botpods.app/). API base URL: `https://platform.botpods.app/v1`.

## Quick install

[![Add to Cursor](https://cursor.com/deeplink/mcp-install-dark.svg)](https://cursor.com/install-mcp?name=botpods&config=eyJ1cmwiOiJodHRwczovL3BsYXRmb3JtLmJvdHBvZHMuYXBwL21jcCJ9)
[![Install in VS Code](https://img.shields.io/badge/VS_Code-Install_BotPods_MCP-0098FF?logo=visualstudiocode&logoColor=white)](https://vscode.dev/redirect/mcp/install?name=botpods&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fplatform.botpods.app%2Fmcp%22%7D)

```text
# Claude Code: plugin with all skills and the hosted MCP server
/plugin marketplace add botpods-dev/agent-skills
/plugin install botpods@botpods

# Gemini CLI: extension with all skills and the hosted MCP server
gemini extensions install https://github.com/botpods-dev/agent-skills

# Any agent (Claude Code, Codex, Cursor, GitHub Copilot and others): skills only
npx skills add botpods-dev/agent-skills
```

The buttons add the hosted MCP server; your editor then opens a browser to sign in. Details and the token-based setup for CI are below.

## 1. Give your agent access

There are two ways. Use OAuth sign-in with the hosted MCP server (section 3) when you work interactively: no token to create or store. Use a service-account token for CI and headless runs, and for the REST API.

- **OAuth (recommended)**: add `https://platform.botpods.app/mcp` to your client with no header. The client opens your browser, you sign in to the BotPods console, pick a tenant and the access to grant, and the agent acts as you with your current role narrowed to what you granted. See [Scope presets](#scope-presets) for the access levels. You can revoke it any time in the console under Connect your agent, then Connected apps.
- **Service-account token (CI and headless)**: created once in the [platform console](https://platform.botpods.app):

  1. **Roles**: create a role with the smallest preset that covers the job (below).
  2. **Service accounts**: create a service account and attach the role.
  3. **Credentials**: generate an API token with an **expiry**. It is shown once.

Keep it in your CI's secret store or a password manager. **Never paste the token into the chat with the agent or commit it.** The examples below use the placeholder `YOUR_API_KEY`; put your token in its place only in your own configuration.

Check it works:

```bash
curl -sS "https://platform.botpods.app/v1/agents?limit=1" \
  -H "Authorization: Bearer YOUR_API_KEY"
```

Step-by-step guide: https://docs.botpods.app/guides/agents/connect-your-agent

### Scope presets

| Preset | Scopes |
| --- | --- |
| Read-only | Every `*:read` scope plus `usage:read`: `agents:read`, `sessions:read`, `environments:read`, `connections:read`, `secrets:read`, `schedules:read`, `triggers:read`, `users:read`, `webhooks:read`, `usage:read`, `audit:read`, `runtime_settings:read`, `user_budgets:read`, `sandbox_pools:read` |
| Build | Read-only plus `agents:write`, `environments:write`, `connections:write`, `secrets:write` |
| Operate | Build plus `sessions:write`, `runs:write`, `schedules:write`, `triggers:write`, `webhooks:write` |

Start with Read-only to explore, Build to create agents, Operate to run and automate them. When you sign in with OAuth you choose one of these presets (or specific scopes) on the consent screen. Governance (members, roles, service accounts, tenant settings) can never be granted. Secret values are write-only: no scope can read them back.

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

### Gemini CLI extension

```bash
gemini extensions install https://github.com/botpods-dev/agent-skills
```

The extension bundles the skills, the hosted MCP server and a short `GEMINI.md` context file. Update it with `gemini extensions update botpods`.

### Manual

Copy any folder under `plugin/skills/` into your agent's skills directory (for example `.claude/skills/` or `~/.claude/skills/`).

## 3. Hosted MCP server

BotPods runs an MCP server at `https://platform.botpods.app/mcp` (Streamable HTTP, stateless). It supports OAuth sign-in (MCP authorization with PKCE, dynamic client registration and Client ID Metadata Documents) and, for CI and headless use, the same service-account token as the REST API sent as `Authorization: Bearer <token>`. `tools/list` is filtered by the granted scopes.

Tools are prefixed `botpods_` and every one is named for what it does; there is no generic API tool. Agents (list, get, create, update, publish, archive, models, model catalog and endpoints), environments (list, get, create, update, delete), sessions (list, get, create, send message, history, events, files, security events, generate image, delete), runs (get, approve, reject, answer, dismiss secret request, cancel), MCP connections (list, get, create, discover and approve tools, permissions, authorize, delete), secrets (list names and policies, delete), schedules (list, create, delete), triggers (list, delete), outbound webhooks (list, get, update, delete, deliveries), usage (summary, by agent, by actor, billable runs, compute, egress), and `botpods_console_guide` for where to do something in the console. Everything else is done by the user in the console: anything that sets or returns a secret (secret values, trigger and webhook creation, webhook secret rotation, pool registration tokens), runtime settings, budgets, managed end users, sandbox pools, the default environment, the audit log, plan limits and governance. Not available over MCP: token exchange, WebSocket and SSE streams (poll with `botpods_get_session_events`), binary uploads and downloads, and the pool connector protocol. Tool errors for those include a `console` object with a link and steps.

### Sign in with OAuth (default)

Add the URL with no header. When the client connects, it opens your browser: sign in to the BotPods console, pick a tenant and the access to grant (Read-only, Build or Operate, or specific scopes), and approve. The agent then acts as you, with your current role narrowed to what you granted. OAuth tokens work on `/mcp` only, not on the REST API.

- **Claude Code plugin**: installing the plugin (step 2) adds the server. Run `/mcp`, select `botpods` and authenticate.
- **Claude Code, manual**:

  ```bash
  claude mcp add --transport http botpods https://platform.botpods.app/mcp
  ```

  Then run `/mcp`, select `botpods` and sign in in the browser.

- **Cursor** (`~/.cursor/mcp.json`):

  ```json
  {
    "mcpServers": {
      "botpods": { "url": "https://platform.botpods.app/mcp" }
    }
  }
  ```

- **VS Code** (`.vscode/mcp.json`):

  ```json
  {
    "servers": {
      "botpods": { "type": "http", "url": "https://platform.botpods.app/mcp" }
    }
  }
  ```

- **Codex** (`~/.codex/config.toml`), then sign in:

  ```toml
  [mcp_servers.botpods]
  url = "https://platform.botpods.app/mcp"
  ```

  ```bash
  codex mcp login botpods
  ```

- **Gemini CLI**: installing the extension (step 2) adds the server. Gemini CLI opens the browser to sign in the first time it connects; run `/mcp auth botpods` to sign in again. To add only the server, put this in `~/.gemini/settings.json`:

  ```json
  {
    "mcpServers": {
      "botpods": { "httpUrl": "https://platform.botpods.app/mcp" }
    }
  }
  ```

- **claude.ai**: Settings, Connectors, Add custom connector, with the URL `https://platform.botpods.app/mcp`.

If a tool call is denied because the scope was not granted to this connection, reconnect with a wider access level: in Claude Code run `/mcp` and re-authenticate (or remove and re-add the server), or revoke the connection in the console (Connect your agent, Connected apps) and sign in again. If your role itself lacks the permission, ask a tenant admin.

### Service-account token (CI and headless)

Clients that cannot open a browser (CI, `claude -p`, scripts) use a token from step 1, sent in the `Authorization` header. Replace `YOUR_API_KEY` with it:

- **Claude Code plugin**: the plugin configures OAuth. For headless runs use the manual command below.
- **Claude Code**:

  ```bash
  claude mcp add --transport http botpods https://platform.botpods.app/mcp --header "Authorization: Bearer YOUR_API_KEY"
  ```

- **Cursor** (`~/.cursor/mcp.json`):

  ```json
  {
    "mcpServers": {
      "botpods": {
        "url": "https://platform.botpods.app/mcp",
        "headers": { "Authorization": "Bearer YOUR_API_KEY" }
      }
    }
  }
  ```

- **VS Code** (`.vscode/mcp.json`; VS Code prompts for the token once and stores it):

  ```json
  {
    "inputs": [
      { "type": "promptString", "id": "botpods-token", "description": "BotPods API token", "password": true }
    ],
    "servers": {
      "botpods": {
        "type": "http",
        "url": "https://platform.botpods.app/mcp",
        "headers": { "Authorization": "Bearer ${input:botpods-token}" }
      }
    }
  }
  ```

- **Codex** (`~/.codex/config.toml`):

  ```toml
  [mcp_servers.botpods]
  url = "https://platform.botpods.app/mcp"
  http_headers = { "Authorization" = "Bearer YOUR_API_KEY" }
  ```

The REST API (`https://platform.botpods.app/v1`) also takes the token: `Authorization: Bearer YOUR_API_KEY`.

## What the agent will and will not do

- It works through the hosted MCP server with OAuth sign-in, so it never handles a token and never asks you to paste one.
- It reads state before it writes, and asks you to confirm before anything destructive or costly: archiving or deleting, cancelling runs, creating schedules or triggers, handling secrets, starting sessions.
- When something cannot be done through the API (team members, roles, service accounts, tenant settings, plan limits, the audit log UI, widening its own access), it tells you why and sends you to the right console page with short steps. The table is in [`skills/botpods-platform/references/console.md`](plugin/skills/botpods-platform/references/console.md).

## Maintaining this repository

- Each skill is `plugin/skills/<name>/SKILL.md` with YAML frontmatter (`name` equal to the directory, and a short `description`). Put long material in `references/`. Skills hold Markdown only: no scripts. They act through the MCP tools and never read a token from the environment.
- Content follows the public API: https://docs.botpods.app/api-reference/introduction. Link to the docs rather than copying large sections. Never document undocumented or internal behavior.
- Use only placeholder IDs and values in examples (`agt-...`, `tusr_000...`). Write a token as `YOUR_API_KEY`, never as an environment variable.
- The scope presets appear in the README, in `plugin/skills/botpods-platform/SKILL.md` and in `references/scopes.md`. Keep all three identical to the presets on the console's "Connect your agent" page and in the docs.
- The console hand-off table (`plugin/skills/botpods-platform/references/console.md`) is mirrored by the platform's MCP console guide. Update both together when a console page, label or path changes.
- The Claude Code plugin is the `plugin/` folder, and the marketplace entry in `.claude-plugin/marketplace.json` uses `"source": "./plugin"`. It holds only `.claude-plugin/plugin.json`, `.mcp.json`, `skills/`, `README.md` and `LICENSE`, because the plugin directory accepts only Markdown, text, JSON, YAML and images. Tooling (`scripts/`, `lychee.toml`, `.github/`) stays outside it. The skills must be real files inside the plugin: a plugin installed from a directory listing does not follow links out of its folder. Submit `plugin/` to the directory and run `claude plugin validate plugin --strict` before a release.
- `plugin/.claude-plugin/icon.png` is the listing icon (`icon` in `plugin.json`): a square PNG, 512 to 2048 px, under 2 MB. The directory takes it only the first time the plugin is saved or submitted in the developer portal; changing it later does not change the listing.
- The marketplace is named `botpods` (the name `agent-skills` is reserved by Claude Code). Bump `version` in `plugin/.claude-plugin/plugin.json` when you release changes users should receive.
- Run `node scripts/validate.mjs` before committing (frontmatter, manifests, the plugin folder's contents, relative links, token-like strings; set `VALIDATE_EXTRA_DENYLIST` to a local file of extra terms to block). CI also runs a link check and a secret scan.
- `plugin/.mcp.json` configures the hosted MCP server for the plugin. Keep the tool list in the README and in `plugin/skills/botpods-platform/SKILL.md` in line with the server.
- `gemini-extension.json` makes the repository root a Gemini CLI extension: Gemini CLI installs only a repository root and loads `skills/` and `GEMINI.md` from it, so the root `skills` is a relative link to `plugin/skills` (Gemini CLI copies it as is), and the extension adds the hosted MCP server itself. Keep its `version` in line with `plugin/.claude-plugin/plugin.json`. The repository's `gemini-cli-extension` topic lists it in the Gemini CLI extension gallery.
- `server.json` describes the hosted MCP server for the [MCP Registry](https://registry.modelcontextprotocol.io). Publish it with `mcp-publisher publish` after a change to the URL, title or description, and raise its `version`.

## License

[Apache-2.0](LICENSE)
