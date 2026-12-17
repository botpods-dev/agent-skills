---
name: botpods-sessions
description: Start BotPods sessions, send messages, follow runs by polling session events, and approve, reject, answer or cancel runs, using the BotPods MCP tools. Use to test an agent, chat with it through the API, or handle a run that is waiting for approval.
---

# BotPods sessions and runs

Read `botpods-platform` first (MCP connection, IDs, errors, console hand-off). Calls below are tool calls on the BotPods MCP server; operations are also named by their REST path as documentation. There is no generic API tool: anything without a named tool is done by the user in the console (`botpods_console_guide`).

A **session** is a conversation with one **published** agent. Each message starts a **run**. Only one run is active per session; later messages queue (`status: queued`).

Scopes (Operate preset): `sessions:write` creates sessions and uploads attachments, `runs:write` sends messages and decides on runs, `sessions:read` reads sessions, events and files.

**Sessions and messages cost money.** `botpods_delete_session` removes a session permanently: confirm first. Confirm with the user before creating a session or sending a message the first time, and keep test prompts short.

## Workflow: test an agent

1. `botpods_get_agent` with `agent_id` and check `status` is `published`. If `draft`, publish it first (`botpods-agents`), with the user's consent.
2. `botpods_create_session` (`POST /v1/sessions`) with `agent_id` and a first `message` (result: `session.id` and `run`). Optional `title`, `environment_id`. If the result is `409 environment_required`, the agent has no environment and the tenant has no default; see `botpods-agents`. Over MCP you act as the signed-in user; running as a specific end user (`x-platform-user-id`) is a REST and service-account feature.
3. Follow the run: poll `botpods_get_session_events` with `session_id`, `after` (start at 0, then the previous result's `last`) and `wait_seconds` (0-10) to long-poll. Read the final assistant `message` event; the run ends with a `run.finished` event whose `data.status` is `completed`, `failed` or `cancelled`. Keep polling until you see it.
4. If the run is `waiting_approval`, decide (below), then keep polling.
5. Send follow-ups with `botpods_send_message`; read the whole transcript with `botpods_get_session_history`.

`botpods_get_run` (`GET /v1/runs/RUN_ID`) returns `status`, `statusReason`, `turns`, `inputTokens`, `outputTokens`, `costUsd`, and `pendingApproval` (`callId`, `toolName`, `input`) when waiting.

## Messages

`botpods_send_message` (`POST /v1/sessions/SESSION_ID/messages`) takes `session_id`, `message` (1 to 16,384 chars), optional `attachments` (`[{"attachmentId": "..."}]`) and `client_request_id` (a UUID v4 you generate; a retry with the same id returns the original run instead of a second one). Always answers `202` with the `run`. Errors: `409 agent_archived`, `409 execution_paused`, `402` budget exhausted, `400 attachment_not_found`/`attachment_expired`.

Images: `POST /v1/sessions/SESSION_ID/attachments` takes raw bytes (up to 10 MB), which MCP cannot send. Binary uploads are a REST-only operation; over MCP, ask the user to attach the image in the console Playground (see `botpods-platform`, `references/console.md`).

## Following events

Events have a `seq`, `runId`, `kind`, `data` and, for transcript items, `message`. Kinds: `message.accepted`, `run.queued`, `run.started`, `message`, `run.waiting_approval`, `run.resumed`, `run.finished` (ignore unknown kinds).

| Tool | Use |
| --- | --- |
| `botpods_get_session_events` | Poll with `after` and `wait_seconds` (0-10). Returns `events` and `last`; the next poll uses that `last` as its `after`. |
| `botpods_get_session_history` | The transcript, newest first, paged with `before`. |

REST alternatives (not available over MCP): `GET /v1/sessions/SESSION_ID/stream` (Server-Sent Events) and `GET /v1/sessions/SESSION_ID/ws` (WebSocket). Details: `references/events.md`.

## Deciding on a waiting run

When `run.waiting_approval` appears, read `pendingApproval` from `botpods_get_run`. Show the user the tool name and input, and **ask before approving** unless they pre-approved this tool.

| Waiting on | Call |
| --- | --- |
| A tool call | `botpods_approve_run` or `botpods_reject_run` with `run_id` and `call_id` (the `callId`). `allow_always: true` on approve stops asking for that MCP tool; only use it if the user says so. |
| A question (`toolName` is `ask_user_question`) | `botpods_answer_run` with `run_id`, `call_id` and `answers` (`{"<question text>": "<answer>"}`). Ask the user; do not invent answers. |
| A secret (`toolName` is `request_secret`) | You never see, ask for or handle the value. Tell the user to enter it in the console Playground. Or call `botpods_dismiss_run_secret` with `run_id` and `call_id` to continue without it. |

Conflicts: `409 run_not_waiting` (the run moved on), `call_id_mismatch` (use the current `callId`), `call_already_resolved`. Repeating the same decision is an idempotent `200`.

`botpods_cancel_run` stops an active or queued run (asynchronous; ends as `cancelled`). Confirm first; work done so far is kept but the answer is lost.

## Other reads

- `botpods_list_sessions` with `limit` and `agent_id` lists the acting user's sessions (`all_users=1` for all users, `automation=0` to hide scheduled and trigger sessions).
- `botpods_get_session` returns one session; `view: "status"` skips the messages.
- `botpods_list_session_files` with `path: "/"` lists workspace files.
- `botpods_list_session_security_events` (`session_id`) lists blocked outbound requests, secret use and approval events.
- `botpods_generate_session_image` (`session_id`, `model`, `prompt`) generates an image with the named image model and stores it as a session attachment. It is billed like a run: confirm first.

## Examples

Each line is one tool call.

```text
botpods_list_sessions {"limit": 5}
botpods_get_agent {"agent_id": "AGENT_ID"}
botpods_create_session {"agent_id": "AGENT_ID", "title": "Smoke test", "message": "Summarize: the launch moved to Friday; Dana owns the checklist."}
botpods_get_session_events {"session_id": "SESSION_ID", "after": 0, "wait_seconds": 10}
botpods_get_session_events {"session_id": "SESSION_ID", "after": 12, "wait_seconds": 10}
botpods_send_message {"session_id": "SESSION_ID", "message": "Now make it one sentence.", "client_request_id": "A-NEW-UUID-V4"}
botpods_get_run {"run_id": "RUN_ID"}
botpods_approve_run {"run_id": "RUN_ID", "call_id": "CALL_ID"}
botpods_answer_run {"run_id": "RUN_ID", "call_id": "CALL_ID", "answers": {"Which environment?": "staging"}}
botpods_cancel_run {"run_id": "RUN_ID"}
```

- Listing sessions needs `sessions:read`; creating a session needs `sessions:write` and costs money.
- `botpods_create_session` returns `{"ok":true,"session":{"id":"ses-..."},"run":{"id":"...","status":"queued"|"running",...}}`.
- In the second poll, `after` is the `last` returned by the first.
- Sending a follow-up needs `runs:write`; `client_request_id` makes a retry safe.
- Approve only after asking the user; answer only with what the user said.
- Cancel only after confirming.

## Related

- https://docs.botpods.app/guides/sessions-and-runs
- https://docs.botpods.app/guides/streaming
- Outbound webhooks (`botpods-automation`) notify you when a run finishes or needs approval, so you need not keep polling.
