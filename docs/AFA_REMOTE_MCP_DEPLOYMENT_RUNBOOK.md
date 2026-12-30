# AFA Remote MCP Gateway — Deployment Runbook

**Current state:** Source is on feature branch `afa/remote-compute-foundation-v0.1`. This is not deployed.  
**Live shell:** `https://afa-hub-os.afa-hub.workers.dev/` (static UI only; it does not expose MCP).  
**MCP path after an authorized deployment:** `https://afa-hub-os.afa-hub.workers.dev/mcp` (not live until the Worker source is deployed and secrets are configured).

## 1. Required Worker secrets

Configure these as Cloudflare Worker secrets/secret environment variables. Never put them in `index.html`, localStorage, a public Git repository, an MCP client prompt, or a screenshot.

- `AFA_MCP_TOKEN`: a dedicated random bearer secret of at least 24 characters. Use 32 random bytes or more.
- `AFA_COMPUTE_AGENT_URL`: HTTPS base URL of the AFA compute agent (omit trailing slash).
- `AFA_COMPUTE_AGENT_TOKEN`: dedicated agent-to-control-plane credential.

Generate a gateway token in a trusted terminal, for example:

```sh
openssl rand -hex 32
```

Set each secret through the Cloudflare dashboard's Worker settings or an authorized Wrangler deployment workflow. Do not send secret values to ChatGPT, Claude, GitHub issues, or this repository.

## 2. Compute agent prerequisite

The MCP gateway deliberately reports `UNAVAILABLE` until all of the following are true:

1. A Linux compute host has been provisioned by an explicitly approved provider or supplied by the user.
2. The host agent exposes an HTTPS `GET /healthz` endpoint protected by the dedicated bearer token.
3. The health response is JSON and may report only these fields: `status` (`READY`), `worker_id`, `region`, `gpu_model`, `cpu_cores`, `memory_gb`, `gpu_count`, `vram_gb`, and `available`.
4. The host reports actual measured/probed capabilities. Do not report advertised or assumed GPU capacity as available.
5. The host agent is isolated from the public internet; it should make outbound authenticated connections where practical. Do not expose SSH, Docker socket, or unrestricted shell endpoints.

The current branch implements only the control-plane health query. It does not yet contain the Linux host agent, GPU allocator, job runner, desktop streaming stack, or game-engine image.

## 3. Deploy safely

Do not deploy this branch until the existing Worker deployment configuration, account permissions, and current production source have been reviewed. The connected Cloudflare integration did not return a readable Worker inventory, so the production Worker name/configuration and write permissions remain unverified.

After review by an authorized operator:

1. Confirm the target is the existing AFA Worker and that the deployed source includes `cloudflare/worker.js` and `cloudflare/mcp.js`.
2. Configure the three secrets above. If no compute host is configured, omit the compute-agent secrets; status will correctly remain `UNAVAILABLE`.
3. Deploy through the existing approved pipeline. Do not create a second public Worker or change DNS just to bypass missing permissions.
4. Test unauthenticated POST to `/mcp` returns HTTP 401.
5. Test authenticated MCP `initialize`, `tools/list`, and `afa.compute.status`.
6. Confirm status is `UNAVAILABLE` before host registration and `READY` only after a real host health check.
7. Review Cloudflare logs for errors and confirm secrets are not present in logs.

## 4. Connect an agent client

Once the endpoint is deployed and a dedicated MCP token has been securely issued to the intended client, configure the remote MCP server URL:

```text
https://afa-hub-os.afa-hub.workers.dev/mcp
```

The current implementation uses MCP Streamable HTTP with a bearer token. Confirm that the selected Claude or ChatGPT MCP client supports this transport and can securely store/send the authorization credential. Do not paste the token into a normal chat message. If the client requires OAuth rather than a static bearer token, implement OAuth authorization before connecting it; do not weaken the gateway by making it public.

## 5. Current blockers

- Cloudflare Worker inventory/read access: BLOCKED / UNVERIFIED (API returned 403).
- Production Worker source deployment: NOT VERIFIED.
- MCP URL: CODED ON FEATURE BRANCH, NOT DEPLOYED.
- Compute host: NOT PROVISIONED.
- GPU allocation: NOT IMPLEMENTED.
- Linux workstation and game-engine environment: NOT IMPLEMENTED.
- WebRTC/remote desktop stream: NOT IMPLEMENTED.
- AFA_ALLOW_PAID: remains false; no paid infrastructure may be provisioned without explicit cost approval.

## 6. Next engineering milestone

Implement the compute-agent daemon and its signed registration/lease protocol, then add a CPU-only test host and benchmark it. Only after that should a real GPU host, Godot/Blender toolchain, and low-latency phone stream be integrated.
