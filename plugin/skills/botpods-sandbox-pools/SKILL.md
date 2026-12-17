---
name: botpods-sandbox-pools
description: Explain BotPods remote sandbox pools (customer-run compute) and guide the user through managing them in the console, and place environments on them. Use when an agent's sandboxes should run on the customer's own infrastructure instead of the hosted pool.
---

# BotPods sandbox pools

Read `botpods-platform` first (it covers connecting the MCP server, IDs, errors and the console hand-off).

By default sandboxes run on the built-in `hosted` pool. A **remote pool** runs them on the customer's machines: the customer runs a connector there, which connects out to the platform. **There are no pool tools over MCP.** All pool management (create, edit, re-enroll, revoke, registration tokens) is done by the user in the console, because creating a pool and re-enrolling it produce a one-time registration token. Your job is to explain the concepts, send the user to the console with `botpods_console_guide` (topic `sandbox-pools`) and the Environments row of `botpods-platform/references/console.md`, and then do the environment part with the tools. Installing and running the connector is customer-side and is documented at https://docs.botpods.app/guides/sandbox-pools.

Scopes for the user's console role: `sandbox_pools:read` and `sandbox_pools:write` (not part of the Build or Operate presets). Environments use `environments:write`.

## Concepts

- Pool IDs: `hosted` (always listed first, cannot be edited or revoked) or `sbp_...`.
- Status: `pending` (created, not enrolled), `active`, `revoked`.
- `capabilities` are what the pool is declared to host: `workspace`, `browser`, `mcp` (at least one). The pool host must also have them enabled. `connector.capabilities` shows what the host reported.
- `instanceTypes` lists the sizes the pool reports (after its first connection); environments on a remote pool must use those sizes.

## Workflow: move agents onto the customer's pool

1. **User, in the console** (Environments page, sandbox pools): create the pool with a name and `capabilities`. The console shows a registration token (valid one hour, one enrollment) **once**. The user hands it to the connector on their infrastructure; never ask them to paste it into the chat.
2. **User**: wait until the pool is `active` and the connector shows as connected (it needs the connector running, which is the customer's step). Ask them for the pool id (`sbp_...`) and the sizes listed under its instance types.
3. **You**: create an environment on the pool with `botpods_create_environment`: `sandbox_pool` set to the `sbp_...` id, a `workspace_instance` from the pool's `instanceTypes`, and `browser_enabled` only if the pool declares `browser`. Until the pool has connected once, this fails `409 pool_instances_unknown`. Change one with `botpods_update_environment`.
4. **You**: point an agent at the environment (`botpods-agents`, `environment_id`).
5. Optional, **user in the console**: place local MCP servers on the pool (the tenant's local MCP placement; needs the `mcp` capability; see `botpods-connections`). There is no tool for it.

Environments are the only pool-related thing the tools touch: `botpods_list_environments`, `botpods_get_environment`, `botpods_create_environment`, `botpods_update_environment`, `botpods_delete_environment`. The tenant default environment is also console only.

## Maintenance (user, in the console)

- Rename a pool or change its `capabilities`. Removing a capability something relies on fails with `409 pool_in_use`; a revoked pool cannot be edited; `hosted` cannot be changed.
- Issue a new one-time registration token (re-enroll, for example when moving the connector to a new machine). Enrolling replaces the pool's keys, so the user should confirm first.
- Revoke a pool: permanent, closes its connection, and runs that need it fail afterwards. It is refused (`pool_in_use`) while an environment uses it. Before the user revokes, list the affected environments with `botpods_list_environments` and tell them which to move or delete (`botpods_update_environment`, `botpods_delete_environment`; confirm deletes first).

Errors on environments and pools: `invalid_sandbox_pool`, `pool_lacks_workspace`, `pool_lacks_browser`, `pool_lacks_mcp`, `pool_in_use`, `pool_instances_unknown`, and plan limits `403 limit_exceeded` / `hosted_compute_not_entitled` (send the user to /plan-limits, see `botpods-platform/references/console.md`).

## Examples

See which environments exist and which pool they use:

```text
botpods_list_environments {}
```

Environment on the pool, using a size the pool reported (replace `SIZE` with one of its `instanceTypes`):

```text
botpods_create_environment {"name": "On-prem workspace", "sandbox_pool": "POOL_ID", "workspace_instance": "SIZE", "browser_enabled": false}
```

Hand-off for everything else:

```text
botpods_console_guide {"topic": "sandbox-pools"}
```

## Related

- https://docs.botpods.app/guides/sandbox-pools
- https://docs.botpods.app/guides/environments
