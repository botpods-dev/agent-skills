# Session events

Source: https://bot-pods.mintlify.site/guides/streaming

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

## SSE framing

```text
id: 42
event: run.finished
data: {"seq":42,"runId":"...","kind":"run.finished","data":{"status":"completed"},...}
```

- `after=N` replays events with `seq` greater than N, then continues live.
- A `: keepalive` comment line arrives about every 20 seconds.
- The stream closes after `run.finished` or about 5 minutes; reconnect with the last `id`.
- `once=1`: one page (up to 100 events) ending at the first `run.finished`.

## WebSocket frames

`wss://.../v1/sessions/{id}/ws?after=0` with the `Authorization` header. Each text frame: `{"type": "events", "events": [...], "last": 43}`. A plain HTTP request gets `426`.

## Reading the answer

The agent's visible reply is the last `message` event with `message.role == "assistant"` that has `text` content, before `run.finished`. Tool calls and results appear as other `message` events; do not present them as the answer unless the user asks.

## Extracting with jq

```bash
curl -sS "$BOTPODS_API_URL/sessions/$SESSION_ID/events?after=0&limit=200" \
  -H "Authorization: Bearer $BOTPODS_API_TOKEN" \
  | jq -r '.events[] | select(.kind=="message" and .message.role=="assistant") | .message.content[]? | select(.type=="text") | .text'
```
