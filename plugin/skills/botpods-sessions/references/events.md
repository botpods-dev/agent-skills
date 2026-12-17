# Session events

Source: https://docs.botpods.app/guides/streaming

Event shape:

```json
{
  "seq": 42,
  "runId": "run-id",
  "kind": "message",
  "data": {},
  "message": {"role": "assistant", "content": [{"type": "text", "text": "..."}]},
  "createdAt": 1765100000000
}
```

`message.role` is `user`, `assistant` or `tool`. `message` is `null` for non-message kinds.

## Polling over MCP

```text
botpods_get_session_events {"session_id": "SESSION_ID", "after": 0, "wait_seconds": 10}
```

- `after=N` returns events with `seq` greater than N. Start at 0.
- `wait_seconds` (0-10) holds the call open until new events arrive or the time is up; use it instead of tight loops.
- The result has `events` and `last`. Pass `last` as the next `after`.
- Stop when a `run.finished` event arrives (`data.status` is `completed`, `failed` or `cancelled`).
- Each page holds up to 100 events (the `limit` parameter); keep paging while a page is full.

## Streaming over REST only

SSE (`GET /v1/sessions/SESSION_ID/stream?after=N`, with `Last-Event-ID` or `after` to resume, `once=1` for one page) and WebSocket (`GET /v1/sessions/SESSION_ID/ws?after=N`) exist only on the REST API; there is no SSE or WebSocket over MCP. Over REST, `429 too_many_streams` means too many concurrent streams: close one. See the streaming guide above for the framing.

## Reading the answer

The agent's visible reply is the last `message` event with `message.role == "assistant"` that has `text` content, before `run.finished`. Tool calls and results appear as other `message` events; do not present them as the answer unless the user asks.
