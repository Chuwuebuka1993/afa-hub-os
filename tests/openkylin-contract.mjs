import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const manifest = JSON.parse(readFileSync(new URL('../integrations/openkylin/manifest.json', import.meta.url), 'utf8'));
assert.equal(manifest.integration, 'openkylin');
assert.equal(manifest.release, '3.0 SP1');
assert.equal(manifest.deployment.mode, 'remote');
assert.equal(manifest.deployment.provisioning, 'user-controlled');
assert.equal(manifest.security.clientStoresAccessTokens, false);
assert.equal(manifest.security.requireAuthenticatedGateway, true);
assert.equal(manifest.billing.paidResourcesEnabledByDefault, false);
assert.ok(Array.isArray(manifest.applications));
for (const app of ['afa-hub-os', 'afa-agent', 'sound-signature-studio']) assert.ok(manifest.applications.includes(app));
assert.ok(manifest.capabilities.includes('mcp-proxy'));
assert.ok(manifest.capabilities.includes('remote-desktop'));
console.log('AFA openKylin integration contract tests passed');
