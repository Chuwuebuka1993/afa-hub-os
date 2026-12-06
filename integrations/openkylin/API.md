# AFA openKylin remote API contract (v1)

All endpoints are private gateway endpoints. The browser must authenticate through the identity-aware gateway; it must never submit a reusable host credential.

## GET /v1/openkylin/status

Returns a non-secret status document:

```json
{
  "integration": "openkylin",
  "release": "3.0 SP1",
  "state": "unconfigured",
  "hostId": null,
  "desktop": "disconnected",
  "mcp": "disconnected",
  "capabilities": []
}
```

## POST /v1/openkylin/sessions

Creates a short-lived, user-bound session. The gateway derives the user identity from its verified OIDC/Access assertion; it must not trust a userId supplied by the browser.

Request:
```json
{ "capability": "remote-desktop", "workspace": "default" }
```

Response contains an opaque, short-lived session URL and expiry. Never return host addresses, host passwords, SSH keys or upstream service tokens.

## GET /v1/openkylin/sessions/{sessionId}

Returns the current state for the authenticated owner only.

## DELETE /v1/openkylin/sessions/{sessionId}

Revokes the session and terminates its upstream desktop connection.

## MCP proxy

The AFA Agent connects server-to-server to the private MCP bridge. The browser never connects directly to MCP. Tool discovery is filtered by the user's policy; every invocation is schema-validated, bounded by time/output limits, and audited.

## Mandatory controls

- Verify OIDC/Cloudflare Access JWT signature, issuer, audience, expiry and nonce/session binding.
- Use per-user authorization and isolation; do not rely on an opaque session ID alone.
- CSRF protection for cookie-authenticated state-changing requests.
- Rate-limit session creation and tool invocation.
- Deny by default; no generic command execution endpoint.
- Audit actor, action, resource, decision, timestamp and result without logging secrets.
- Enforce session TTL, idle timeout, explicit revocation and resource quotas.
- Apply strict CORS allowlists; never use wildcard origins with credentials.
- Store upstream secrets only in server-side secret bindings or a secret manager.
