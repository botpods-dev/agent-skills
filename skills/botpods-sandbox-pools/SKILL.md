---
name: botpods-sandbox-pools
description: List, create, edit, re-enroll and revoke BotPods remote sandbox pools (customer-run compute), and place environments on them. Use when an agent's sandboxes should run on the customer's own infrastructure instead of the hosted pool.
---

# BotPods sandbox pools

Read `botpods-platform` first (auth, IDs, errors, console hand-off). Base URL: `$BOTPODS_API_URL` (default `https://platform.botpods.app/v1`).

By default sandboxes run on the built-in `hosted` pool. A **remote pool** runs them on the customer's machines: the customer runs a connector there, which connects out to the platform. This skill covers **pool management through the API only**; installing and running the connector is customer-side and is documented at https://bot-pods.mintlify.site/guides/sandbox-pools.

Scopes: `sandbox_pools:read` and `sandbox_pools:write` (not part of the Build or Operate presets: ask the user to add them to the role if needed). Environments use `environments:write`.

## Concepts

- Pool IDs: `hosted` (always listed first, cannot be edited or revoked) or `sbp_...`.
- Status: `pending` (created, not enrolled), `active`, `revoked`.
- `capabilities` are what the pool is declared to host: `workspace`, `browser`, `mcp` (at least one). The pool host must also have them enabled. `connector.capabilities` shows what the host reported.
- `instanceTypes` lists the sizes the pool reports (after its first connection); environments on a remote pool must use those sizes.

## Workflow: move agents onto the customer's pool

1. `GET /sandbox-pools`: see existing pools and their status, capabilities and `connector` (connected, last seen, version).
2. `POST /sandbox-pools` with `name` and `capabilities`. The response has the `pool` (`status: pending`) and a `registration` token (valid one hour, one enrollment). **The token is shown once.** Tell the user to hand it to the connector on their infrastructure; do not print or store it elsewhere.
3. Wait until the pool is `active` and connected (poll `GET /sandbox-pools/{id}`; it needs the connector to be running, which is the customer's step).
4. Create an environment on the pool: `POST /environments` with `"sandbox_pool": "sbp_..."`, a `workspace_instance` from the pool's `instanceTypes`, and `browser_enabled` only if the pool declares `browser`. Until the pool has connected once, this fails `409 pool_instances_unknown`.
5. Point an agent at the environment (`botpods-agents`).
6. Optional: `PUT /settings/local-mcp-pool` with `{"pool": "sbp_..."}` places local MCP servers on it (needs the `mcp` capability; see `botpods-connections`).

## Maintenance

- `PATCH /sandbox-pools/{id}` with `name` and/or `capabilities`. `409 pool_in_use` if you remove a capability something relies on; `409 conflict` for a revoked pool; `400 hosted_pool_immutable` for `hosted`.
- `POST /sandbox-pools/{id}/tokens` issues a new one-time registration token (re-enroll, for example when moving the connector to a new machine). Enrolling replaces the pool's keys: confirm first.
- `DELETE /sandbox-pools/{id}` revokes the pool permanently and closes its connection; runs that need it fail afterwards. `409 pool_in_use` while an environment uses it. **Confirm with the user and list the affected environments first.**

Errors on environments and pools: `invalid_sandbox_pool`, `pool_lacks_workspace`, `pool_lacks_browser`, `pool_lacks_mcp`, `pool_in_use`, `pool_instances_unknown`, and plan limits `403 limit_exceeded` / `hosted_compute_not_entitled` (send the user to /plan-limits, see `botpods-platform/references/console.md`).

## Examples

```bash
export BOTPODS_API_URL="${BOTPODS_API_URL:-https://platform.botpods.app/v1}"
AUTH=(-H "Authorization: Bearer $BOTPODS_API_TOKEN")

# List pools (needs sandbox_pools:read). The hosted pool comes first.
curl -sS "$BOTPODS_API_URL/sandbox-pools" "${AUTH[@]}"

# Read one pool
curl -sS "$BOTPODS_API_URL/sandbox-pools/$POOL_ID" "${AUTH[@]}"

# Create a pool (needs sandbox_pools:write); the one-time registration token is in the response
curl -sS -X POST "$BOTPODS_API_URL/sandbox-pools" "${AUTH[@]}" \
  -H "Content-Type: application/json" \
  -d '{"name": "On-prem cluster", "capabilities": ["workspace", "browser"]}'

# Rename or change capabilities
curl -sS -X PATCH "$BOTPODS_API_URL/sandbox-pools/$POOL_ID" "${AUTH[@]}" \
  -H "Content-Type: application/json" \
  -d '{"name": "On-prem cluster", "capabilities": ["workspace", "browser", "mcp"]}'

# New one-time registration token for the connector (confirm first)
curl -sS -X POST "$BOTPODS_API_URL/sandbox-pools/$POOL_ID/tokens" "${AUTH[@]}"

# Environment on the pool, using a size the pool reported
curl -sS -X POST "$BOTPODS_API_URL/environments" "${AUTH[@]}" \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"On-prem workspace\", \"sandbox_pool\": \"$POOL_ID\", \"workspace_instance\": \"$SIZE\", \"browser_enabled\": false}"

# Revoke (permanent; confirm first)
curl -sS -X DELETE "$BOTPODS_API_URL/sandbox-pools/$POOL_ID" "${AUTH[@]}"
```

## Related

- https://bot-pods.mintlify.site/guides/sandbox-pools
- https://bot-pods.mintlify.site/guides/environments
