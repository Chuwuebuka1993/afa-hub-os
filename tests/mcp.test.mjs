import test from 'node:test';
import assert from 'node:assert/strict';
import { handleMcpRequest } from '../cloudflare/mcp.js';

const token = 'test-secret-token-with-32-bytes';
const makeRequest = (body, headers = {}) => new Request('https://afa.example/mcp', {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token, ...headers },
  body: JSON.stringify(body)
});

test('rejects unauthenticated MCP calls', async () => {
  const response = await handleMcpRequest(makeRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, { authorization: '' }), { AFA_MCP_TOKEN: token });
  assert.equal(response.status, 401);
});

test('rejects non-JSON-RPC payloads', async () => {
  const response = await handleMcpRequest(makeRequest({ method: 'tools/list' }), { AFA_MCP_TOKEN: token });
  assert.equal(response.status, 400);
});

test('advertises only the constrained read-only compute status tool', async () => {
  const response = await handleMcpRequest(makeRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list' }), { AFA_MCP_TOKEN: token });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(body.result.tools.map(tool => tool.name), ['afa.compute.status']);
});

test('reports compute unavailable when no agent is configured', async () => {
  const response = await handleMcpRequest(makeRequest({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'afa.compute.status', arguments: {} } }), { AFA_MCP_TOKEN: token });
  const body = await response.json();
  assert.equal(body.result.structuredContent.status, 'UNAVAILABLE');
  assert.match(body.result.content[0].text, /No compute agent is registered/);
});

test('does not expose arbitrary tool execution', async () => {
  const response = await handleMcpRequest(makeRequest({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'shell.exec', arguments: { command: 'id' } } }), { AFA_MCP_TOKEN: token });
  const body = await response.json();
  assert.equal(body.error.code, -32602);
});

test('does not leak compute agent credentials in status output', async () => {
  const response = await handleMcpRequest(makeRequest({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'afa.compute.status', arguments: {} } }), { AFA_MCP_TOKEN: token, AFA_COMPUTE_AGENT_URL: 'https://compute.example', AFA_COMPUTE_AGENT_TOKEN: 'private-agent-secret' }, async () => new Response(JSON.stringify({ status: 'READY', gpu_model: 'NVIDIA Example', cpu_cores: 8, memory_gb: 32, secret: 'leak-me' }), { status: 200 }));
  const raw = await response.text();
  assert.match(raw, /NVIDIA Example/);
  assert.doesNotMatch(raw, /private-agent-secret|leak-me/);
});
