---
name: botpods-sessions
description: Start BotPods sessions, send messages, follow runs over the SSE stream, and approve, reject, answer or cancel runs. Use to test an agent, chat with it through the API, or handle a run that is waiting for approval.
---

# BotPods sessions and runs

Read `botpods-platform` first (auth, IDs, errors, console hand-off). Base URL: `$BOTPODS_API_URL` (default `https://platform.botpods.app/v1`).

A **session** is a conversation with one **published** agent. Each message starts a **run**. Only one run is active per session; later messages queue (`status: queued`).

Scopes (Operate preset): `sessions:write` creates sessions and uploads attachments, `runs:write` sends messages and decides on runs, `sessions:read` reads sessions, events and files.

**Sessions and messages cost money and cannot be deleted.** Confirm with the user before creating a session or sending a message the first time, and keep test prompts short.

## Workflow: test an agent

1. `GET /agents/{id}` and check `status` is `published`. If `draft`, publish it first (`botpods-agents`), with the user's consent.
2. `POST /sessions` with `agent_id` and a first `message` (201: `session.id` and `run`). Optional `title`, `environment_id`. If the response is `409 environment_required`, the agent has no environment and the tenant has no default; see `botpods-agents`. Add `x-platform-user-id` to run as a specific end user.
3. Follow the run: `GET /sessions/{id}/stream?after=0` (Server-Sent Events). Read the final assistant `message` event; the stream ends with `run.finished` and `data.status` of `completed`, `failed` or `cancelled`.
4. If the run is `waiting_approval`, decide (below), then keep following.
5. Send follow-ups with `POST /sessions/{id}/messages`; read the whole transcript with `GET /sessions/{id}/history`.

`GET /runs/{id}` returns `status`, `statusReason`, `turns`, `inputTokens`, `outputTokens`, `costUsd`, and `pendingApproval` (`callId`, `toolName`, `input`) when waiting.

## Messages

`POST /sessions/{id}/messages` body: `message` (1 to 16,384 chars), optional `attachments` (`[{"attachmentId": "..."}]`) and `client_request_id` (a UUID v4 you generate; a retry with the same id returns the original run instead of a second one). Always answers `202` with the `run`. Errors: `409 agent_archived`, `409 execution_paused`, `402` budget exhausted, `400 attachment_not_found`/`attachment_expired`.

Images: `POST /sessions/{id}/attachments` with the raw bytes (`Content-Type: application/octet-stream`, up to 10 MB), then reference the returned `attachmentId`.

## Following events

Events have a `seq`, `runId`, `kind`, `data` and, for transcript items, `message`. Kinds: `message.accepted`, `run.queued`, `run.started`, `message`, `run.waiting_approval`, `run.resumed`, `run.finished` (ignore unknown kinds).

| Method | Endpoint | Use |
| --- | --- | --- |
| SSE | `GET /sessions/{id}/stream?after=N` | Live follow; closes at `run.finished` or after about 5 minutes. Reconnect with `after=<last seq>` or `Last-Event-ID`. `once=1` returns one page (up to 100 events) and closes. |
| Poll | `GET /sessions/{id}/events?after=N&limit=100` | Returns `events` and `last`; pass `last` as the next `after`. |
| History | `GET /sessions/{id}/history` | Newest first, paged with `before`. |
| WebSocket | `GET /sessions/{id}/ws?after=N` | One connection per session. |

`429 too_many_streams` means too many concurrent streams: close one. `scripts/follow-session.sh` follows a session and prints events compactly. Details: `references/events.md`.

## Deciding on a waiting run

When `run.waiting_approval` appears, read `pendingApproval` from `GET /runs/{id}`. Show the user the tool name and input, and **ask before approving** unless they pre-approved this tool.

| Waiting on | Call |
| --- | --- |
| A tool call | `POST /runs/{id}/approve` or `/reject` with `{"call_id": "<callId>"}`. `"allow_always": true` on approve stops asking for that MCP tool; only use it if the user says so. |
| A question (`toolName` is `ask_user_question`) | `POST /runs/{id}/answer` with `{"call_id": "...", "answers": {"<question text>": "<answer>"}}`. Ask the user; do not invent answers. |
| A secret (`toolName` is `request_secret`) | The user provides the value in the console Playground (never in chat). Or `POST /runs/{id}/dismiss-secret` with `{"call_id": "..."}` to continue without it. |

Conflicts: `409 run_not_waiting` (the run moved on), `call_id_mismatch` (use the current `callId`), `call_already_resolved`. Repeating the same decision is an idempotent `200`.

`POST /runs/{id}/cancel` stops an active or queued run (asynchronous; ends as `cancelled`). Confirm first; work done so far is kept but the answer is lost.

## Other reads

- `GET /sessions?limit=20&agent_id=...` lists the acting user's sessions (`all_users=1` for all users, `automation=0` to hide scheduled and trigger sessions).
- `GET /sessions/{id}?view=status` skips the messages.
- `GET /sessions/{id}/files?path=/` lists workspace files; `GET /sessions/{id}/security-events` lists blocked outbound requests and secret use.

## Examples

```bash
export BOTPODS_API_URL="${BOTPODS_API_URL:-https://platform.botpods.app/v1}"
AUTH=(-H "Authorization: Bearer $BOTPODS_API_TOKEN")

# List recent sessions (needs sessions:read)
curl -sS "$BOTPODS_API_URL/sessions?limit=5" "${AUTH[@]}"

# Start a session with a first message (needs sessions:write; costs money)
curl -sS -X POST "$BOTPODS_API_URL/sessions" "${AUTH[@]}" \
  -H "Content-Type: application/json" \
  -d "{\"agent_id\": \"$AGENT_ID\", \"title\": \"Smoke test\", \"message\": \"Summarize: the launch moved to Friday; Dana owns the checklist.\"}"
# -> {"ok":true,"session":{"id":"ses-..."},"run":{"id":"...","status":"queued"|"running",...}}

# Follow it live (SSE). -N disables buffering.
curl -sS -N "$BOTPODS_API_URL/sessions/$SESSION_ID/stream?after=0" "${AUTH[@]}"

# Or fetch one page of events without holding a connection
curl -sS "$BOTPODS_API_URL/sessions/$SESSION_ID/events?after=0&limit=100" "${AUTH[@]}"

# Send a follow-up; client_request_id makes a retry safe (needs runs:write)
curl -sS -X POST "$BOTPODS_API_URL/sessions/$SESSION_ID/messages" "${AUTH[@]}" \
  -H "Content-Type: application/json" \
  -d "{\"message\": \"Now make it one sentence.\", \"client_request_id\": \"$(uuidgen)\"}"

# Check a run
curl -sS "$BOTPODS_API_URL/runs/$RUN_ID" "${AUTH[@]}"

# Approve the pending tool call the run is waiting on (ask the user first)
curl -sS -X POST "$BOTPODS_API_URL/runs/$RUN_ID/approve" "${AUTH[@]}" \
  -H "Content-Type: application/json" -d "{\"call_id\": \"$CALL_ID\"}"

# Answer a question the agent asked
curl -sS -X POST "$BOTPODS_API_URL/runs/$RUN_ID/answer" "${AUTH[@]}" \
  -H "Content-Type: application/json" \
  -d "{\"call_id\": \"$CALL_ID\", \"answers\": {\"Which environment?\": \"staging\"}}"

# Cancel a run (confirm first)
curl -sS -X POST "$BOTPODS_API_URL/runs/$RUN_ID/cancel" "${AUTH[@]}"
```

## Related

- https://bot-pods.mintlify.site/guides/sessions-and-runs
- https://bot-pods.mintlify.site/guides/streaming
- Outbound webhooks (`botpods-automation`) notify you when a run finishes or needs approval, so you need not hold a stream open.
