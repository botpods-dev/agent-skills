# BotPods

This extension connects you to the BotPods platform, which runs AI agents in isolated sandboxes.

- The `botpods` MCP server (`https://platform.botpods.app/mcp`) acts as the signed-in user. On first use Gemini CLI opens a browser to sign in to the BotPods console; the user picks a tenant and an access level (Read-only, Build or Operate). Its tools are prefixed `botpods_`.
- The `botpods-*` skills explain the concepts and workflows. Start with `botpods-platform` for concepts, authentication, errors and what must be done in the console; then `botpods-agents`, `botpods-sessions`, `botpods-connections`, `botpods-automation` or `botpods-sandbox-pools` for the task at hand.
- Read state before you write. Ask the user to confirm before anything destructive or costly: archiving or deleting, cancelling runs, creating or deleting schedules, deleting secrets or webhooks, starting sessions.
- Work through the `botpods_*` tools. They sign in with OAuth, so never ask the user for a token or to paste one into the chat, and never read one from the environment.
- When something cannot be done through the API (team members, roles, service accounts, tenant settings, secret values, triggers, webhook creation, sandbox pools, plan limits, widening your own access), say why and send the user to the right console page; `botpods_console_guide` gives the link and steps.

Documentation: https://docs.botpods.app
