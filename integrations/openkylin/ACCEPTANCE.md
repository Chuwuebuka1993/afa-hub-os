# AFA openKylin acceptance checklist

Do not label the integration CONNECTED until all required checks pass.

- [ ] Official openKylin 3.0 SP1 desktop image checksum verified.
- [ ] Remote host architecture and resource profile recorded.
- [ ] Host reachable only through outbound tunnel/private network.
- [ ] Identity-aware gateway verifies issuer, audience, signature and expiry.
- [ ] User A cannot inspect, attach to or read User B's session/workspace.
- [ ] Browser storage and network responses contain no host credentials or reusable service tokens.
- [ ] Desktop stream opens over HTTPS and terminates on logout/revocation.
- [ ] MCP tool discovery returns only policy-approved tools.
- [ ] Arbitrary shell and privilege escalation are denied by default.
- [ ] File access is workspace-scoped and rejects traversal/symlinks escaping the workspace.
- [ ] Rate limits, quotas, idle timeout and audit events are verified.
- [ ] AFA Hub, AFA Agent and SoundSignature Studio use the same gateway contract.
- [ ] Free-tier limits are recorded; no paid resource was started without explicit approval.
- [ ] CI contract tests and end-to-end staging tests pass.
