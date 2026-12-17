# Session events

Each event has:

- `seq`: a sequence number
- `runId`: the run id
- `kind`: for example `message`
- `data`: an object
- `message`: the transcript item (a role and its content parts), or null for non-message kinds
- `createdAt`: epoch milliseconds

The message role is user, assistant or tool.

## Polling over MCP

Call `botpods_get_session_events` with `session_id` SESSION_ID, `after` 0 and `wait_seconds` 10.

- `after` N returns events with `seq` greater than N. Start at 0.
- `wait_seconds` (0-10) holds the call open until new events arrive or the time is up; use it instead of tight loops.
- The result has `events` and `last`. Use `last` as the next `after`.
- Stop when a `run.finished` event arrives (`data.status` is `completed`, `failed` or `cancelled`).
- Each page holds up to 100 events (the `limit` parameter); keep paging while a page is full.

Live streaming exists outside the tools and is not available here; the user can read about it in the Streaming guide of the BotPods docs.

## Reading the answer

The agent's visible reply is the last `message` event with the assistant role that has text content, before `run.finished`. Tool calls and results appear as other `message` events; do not present them as the answer unless the user asks.
