# AFA × openKylin 3.0 SP1 — Remote integration

## Status

This branch adds the shared integration contract and AFA Hub entry point. It does **not** claim that a remote host, identity provider, desktop stream, or MCP bridge is already provisioned.

The official openKylin download catalogue currently lists SP1 desktop images for AMD64, ARM and LoongArch. Its server images remain openKylin 3.0 (not SP1). The target in this integration is therefore an SP1 desktop installed on a remote VM or bare-metal host. Do not relabel the 3.0 server image as SP1.

## Shared architecture

All AFA products use the same integration identity and protocol:

- AFA Hub OS: user-facing remote workstation launcher and session view.
- AFA Agent: server-side policy-controlled MCP client/proxy.
- SoundSignature Studio: optional remote workspace and compute consumer.
- AFA OS Gateway: authenticated control plane, session broker, audit and routing.
- openKylin host: remote desktop and workspace runtime.

The applications must not each implement their own SSH, VNC, MCP or credential handling.

## Remote access design

1. Provision an x86_64/AMD64 VM or physical host with the official openKylin 3.0 SP1 desktop image. ARM64 and LoongArch are supported targets when the chosen host/provider supports them.
2. Install and verify the desktop and required remote-display server on the host. Select a browser-compatible VNC/RDP streaming stack after checking package compatibility with the exact SP1 image; this repository intentionally does not assume an unverified package command.
3. Put the host behind an outbound-only Cloudflare Tunnel. Do not expose SSH, VNC, RDP or the MCP listener directly to the public Internet.
4. Protect the AFA gateway and desktop route with Cloudflare Access (or an equivalent OIDC identity-aware proxy). Require per-user identity and MFA where available.
5. Keep host credentials and service tokens in server-side secret storage. The browser receives only an authenticated session, never a host password, SSH key, service token or model API key.
6. The AFA gateway validates the user, authorizes the requested capability, records an audit event, and proxies only allowlisted operations to the private host.
7. AFA Agent exposes approved MCP tools through the same gateway. The default policy is deny; no arbitrary shell, filesystem traversal, privilege escalation or unrestricted browser control is exposed.

## Free-first policy

- Start with an already-owned or genuinely free eligible compute host.
- No VM, GPU, paid API, storage subscription or usage-based resource is created by this integration.
- Paid resources remain disabled unless the user explicitly approves the provider, price ceiling and duration.
- The openKylin desktop ISO itself is a large download; do not download it to the user's 2 GB Chromebook or phone.
- AFA's existing PWA remains the thin client; remote compute is optional and does not block local applications.

## Current implementation boundary

Implemented in this branch:
- Shared integration manifest and product scope.
- AFA Hub launcher/status panel that clearly reports an unconfigured remote host.
- Deployment and security runbook.
- Contract test wired into CI.

Not yet connected:
- AFA OS Gateway identity/session broker.
- Actual openKylin VM or bare-metal host.
- Remote desktop streaming endpoint.
- MCP host bridge and per-user workspace isolation.
- SoundSignature Studio and AFA Agent runtime wiring.

Do not mark these as connected until a real host has passed the acceptance checks in `ACCEPTANCE.md`.
