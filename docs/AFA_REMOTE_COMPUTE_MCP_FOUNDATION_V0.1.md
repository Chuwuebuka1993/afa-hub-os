# AFA Hub OS — Remote Compute & Agent Access Foundation v0.1

**Status:** Architecture/specification committed; deployment and runtime integration are NOT implemented or verified by this document.  
**Cost policy:** Free-first. No paid service, GPU instance, subscription, or account resource is provisioned by this change.  
**Branch:** `afa/remote-compute-foundation-v0.1`

## 1. Product objective

AFA Hub OS is a phone-first thin client for remote development and compute. A low-end Android phone or Chromebook sends work to a separately provisioned remote machine and receives a responsive interactive desktop/game stream. The phone is not expected to perform Unreal/Blender rendering locally.

The first acceptance target is a remotely accessible Linux workstation that an authorized coding agent (Claude or ChatGPT) can use through a constrained MCP interface, while the user views the workstation and running game from the phone.

## 2. Honest capability boundary

Cloudflare is suitable for the control plane, identity boundary, routing, session coordination, durable metadata, and static/project asset delivery. Cloudflare Workers AI is model inference, not a general-purpose GPU workstation. Cloudflare Durable Objects' WebGPU API is documented as local-development-only, not deployable GPU compute. Cloudflare Containers provide Linux container workloads, but this project must not assume CUDA, a discrete GPU, Unreal Engine rendering, or arbitrary high-performance GPU access unless Cloudflare explicitly documents and exposes those capabilities for the selected product/plan.

Therefore the AFA design separates:

- **Control plane (Cloudflare):** authenticated API, MCP gateway, job/session broker, audit events, short-lived capability grants, project metadata, artifact references, routing.
- **Compute plane (external GPU host):** Linux host with explicitly provisioned CPU/RAM/GPU/VRAM, container runtime, game-engine toolchain, render workers, and optional licensed Windows host.
- **Client plane (AFA phone/Chromebook):** responsive PWA, terminal/file UI, WebRTC or supported remote-display client, reconnect/suspend controls.

No remote GPU capacity exists until a compute provider/host is provisioned, registered, health-checked, and measured.

## 3. Proposed topology

```text
AFA PWA (Android / Chromebook)
  | HTTPS + user identity
  v
Cloudflare Access / AFA API Worker
  |-- Durable Object: session + lease coordinator
  |-- D1: metadata, policy, audit index (optional; approval/config required)
  |-- R2: project artifacts and build outputs (optional; approval/config required)
  |-- MCP endpoint: tools exposed to Claude / ChatGPT
  |
  | outbound authenticated connection (mTLS or short-lived signed job grant)
  v
AFA Compute Agent on GPU Linux host
  |-- isolated per-project containers
  |-- Godot / Blender / compiler / test runner
  |-- optional Unreal toolchain where host licensing and hardware permit
  |-- WebRTC / remote display gateway
  v
GPU renderer -> encoded stream -> phone
```

The compute agent should initiate an outbound connection to the control plane where possible. Do not expose SSH, Docker, container sockets, raw shell, or GPU host administration ports to the public Internet.

## 4. MCP contract (v1)

Expose a remote MCP server over HTTPS using the MCP Streamable HTTP transport. The MCP server is an agent-facing control surface, not a general unrestricted shell.

Initial tools:

| Tool | Purpose | Safety boundary |
|---|---|---|
| `afa.compute.status` | Report registered workers, capabilities, availability and health | Read-only; report unknown if stale |
| `afa.compute.create_session` | Request a named project session | User approval, quota and policy check |
| `afa.compute.session_status` | Read session state, resource allocation and logs summary | Session-scoped |
| `afa.compute.run_task` | Run a declared task in a project workspace | Allow-listed command profiles; approval for mutations |
| `afa.compute.stop_session` | Stop/suspend a session | Owner or authorized operator only |
| `afa.project.list_files` | List project workspace files | Project-scoped |
| `afa.project.read_file` | Read a bounded text file | Project-scoped; size cap |
| `afa.project.write_patch` | Apply a patch to a feature branch/workspace | Explicit approval; diff preview and audit |
| `afa.artifact.get` | Return a time-limited artifact URL | Short-lived, single-purpose URL |

Do not initially expose arbitrary `exec`, unrestricted terminal, arbitrary network fetch, secrets, account administration, billing, or host provisioning tools. A future shell tool must be a separate, disabled-by-default capability with strict command policy, workspace confinement, process/time/resource limits, and explicit approval.

### Authentication

- Human UI: Cloudflare Access / OIDC login.
- Agent MCP: per-agent identity and revocable credentials; use a dedicated Access Service Auth policy or a standards-compliant OAuth authorization flow supported by the MCP client. Never reuse a personal Cloudflare API token as an MCP bearer token.
- Compute agent: mTLS or short-lived signed workload identity; rotate credentials; bind each lease to project, session, allowed actions, expiry, and nonce.
- Store secrets only in secret stores/environment bindings; never return them in tool output or logs.

Claude and ChatGPT integrations must be configured independently. A working URL alone does not grant access: each client must support the chosen remote MCP transport and complete its own authentication flow.

## 5. Session and job lifecycle

Use explicit states:

`REQUESTED -> AUTHORIZED -> QUEUED -> STARTING -> READY -> RUNNING -> SUSPENDING -> SUSPENDED -> STOPPING -> STOPPED`

Terminal/error states: `FAILED`, `EXPIRED`, `CANCELLED`.

Requirements:
- Idempotency key on create/run/stop operations.
- Heartbeats and lease expiry; stale workers are unavailable, not assumed healthy.
- CPU, RAM, GPU model, VRAM, storage, network and encoder capabilities are reported from the host, not inferred from a provider label.
- Per-user/project quotas and maximum wall-clock runtime.
- Job logs are bounded, redacted, timestamped and correlated by request/session ID.
- Suspend/stop must terminate processes and release GPU allocation; persist project data separately from ephemeral compute disks.
- Never claim a session is READY until a real health probe succeeds.

## 6. Game-development profile

Initial low-cost path:
1. Godot 4.x project on Linux for the first playable 3D football prototype.
2. Blender for character/stadium assets and animation.
3. Git-based source control and reproducible project setup.
4. GPU host profile selected by measured engine/renderer requirements.
5. Stream the editor/game to the phone using a supported low-latency remote display/WebRTC stack.

Unreal Engine can be a later profile if the GPU host meets the actual engine version's CPU, RAM, VRAM, driver, OS and licensing requirements. Do not promise photorealistic rendering or motion-capture performance before benchmarking a real host. Windows is a separate licensed remote environment, not an emulated desktop.

## 7. Security invariants

1. Tenant/project/session isolation is mandatory.
2. No public unauthenticated compute endpoint.
3. No secrets in prompts, MCP results, job logs, artifacts, source bundles, or client storage.
4. Every mutating action has an actor, authorization decision, approval record where required, request ID, timestamp, and result.
5. Default deny for tools, commands, network destinations, and file paths.
6. No privileged/root host execution for ordinary project jobs.
7. Worker/host compromise must not grant Cloudflare account administration.
8. Signed, expiring artifact URLs; no permanent public workspace URLs.
9. Resource exhaustion controls: queue caps, CPU/RAM/GPU quotas, timeout, process limits, output-size caps.
10. Provider outages and missing credentials return `UNAVAILABLE` / `NOT_CONFIGURED`, never simulated success.

## 8. Deployment phases and exit criteria

### Phase A — access and inventory
- Confirm the Cloudflare account connection and exact API permissions.
- Read-only inventory of existing Workers, domains, Access applications, and relevant resources.
- No changes to DNS, billing, subscriptions, or existing production resources.

### Phase B — control-plane scaffold
- Add Worker/API and MCP transport source in a dedicated feature branch.
- Unit and integration tests for authentication, tool authorization, state transitions, idempotency, redaction, and stale leases.
- Local development only until a deployment target and secret handling are verified.

### Phase C — external compute agent
- Install on a separately provisioned Linux GPU host.
- Register host capabilities and heartbeat.
- Test one isolated CPU job, then one GPU benchmark, then a small Godot render.
- Record actual GPU model, driver, VRAM, CPU/RAM and measured frame/render performance.

### Phase D — remote stream and agent clients
- Stream a real running game/editor to the Android phone.
- Verify reconnect, bandwidth adaptation, touch controls, suspend/resume.
- Connect Claude and ChatGPT separately to the authenticated MCP endpoint; test least-privilege tool calls.

### Phase E — production readiness
- Threat-model review, load tests, backup/restore, audit review, cost ceilings and kill switch.
- User approval before paid resources, public DNS changes, production deployment, or billing activation.

## 9. Current verification snapshot (2026-12-30)

- GitHub repository `Chuwuebuka1993/afa-hub-os` was reachable; a dedicated feature branch was created for this specification.
- Cloudflare MCP connection returned one accessible account.
- A read-only request to list Workers returned HTTP 403 with an ambiguous empty-list/visibility message. Worker inventory is therefore **BLOCKED / UNVERIFIED**; the connected token does not currently prove Workers Scripts Read permission.
- No Worker endpoint, MCP endpoint, GPU host, remote Linux workstation, game stream, or agent connection was verified.
- No paid resources or Cloudflare account resources were created or modified by this change.

## 10. Required next inputs / blockers

1. Grant the connected Cloudflare identity read-only access to Workers Scripts and Access configuration (or confirm the exact resource-scoped account/Worker access). Do not grant broad write/admin permissions merely to inspect.
2. Choose/authorize a compute provider or provide an existing GPU Linux host. AFA_ALLOW_PAID remains false; do not provision paid compute without explicit cost approval.
3. Confirm whether the first game target is Godot (recommended first playable build) or Unreal Engine (higher hardware and toolchain demands).

Until these are resolved, the correct external handoff is this repository/branch specification, not a fabricated live workstation or MCP URL.
