# Environment reference

Source: https://docs.botpods.app/guides/environments

Which environment a session uses, in order: the session's `environment_id`, the agent's `environment_id`, the tenant default. None: `409 environment_required`.

## Hosted pool sizes

| Size | CPU | Memory |
| --- | --- | --- |
| `lite` | 1/16 vCPU | 256 MiB |
| `basic` (default) | 1/4 vCPU | 1 GiB |
| `standard-1` | 1/2 vCPU | 4 GiB |
| `standard-2` | 1 vCPU | 6 GiB |
| `standard-3` | 2 vCPU | 8 GiB |
| `standard-4` | 4 vCPU | 12 GiB |

Remote pools report their own sizes (`instanceTypes`); the user sees them on the console Environments page (see `botpods-sandbox-pools`). Set `sandbox_pool` and a size on `botpods_create_environment` or `botpods_update_environment`.

## Fields

| Field | Values |
| --- | --- |
| `sandbox_pool` | `hosted` (default) or `sbp_...` |
| `workspace_instance`, `browser_instance` | a size from the pool |
| `workspace_persistence` | `native-snapshot` (hosted default), `pool-volume` (remote default), `none` |
| `browser_persistence` | `r2-profile` (hosted default), `pool-volume`, `none` |
| `workspace_scope`, `browser_scope` | `per_agent` (default), `per_session`, `shared_env` |
| `workspace_idle_ms`, `browser_idle_ms` | 1 second to 6 hours, default 5 minutes |
| `browser_enabled` | default `true`; rejected with `400 pool_lacks_browser` on a pool without the browser capability |

`default_mcp_ids` and `default_secret_names` are stored but not applied at run time. Errors: `400 invalid_sandbox_pool`, `pool_lacks_workspace`, `pool_lacks_browser`; `403 hosted_compute_not_entitled`, `limit_exceeded` (plan); `409 pool_instances_unknown`, `environment_in_use`.
