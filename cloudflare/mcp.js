const MCP_PROTOCOL_VERSION = '2025-03-26';
const MAX_BODY_BYTES = 16 * 1024;
const RESPONSE_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff'
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: RESPONSE_HEADERS });
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

function rpcError(id, code, message) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } };
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cleanHealth(data) {
  const result = { status: data.status === 'READY' ? 'READY' : 'UNAVAILABLE' };
  const stringFields = ['gpu_model', 'worker_id', 'region'];
  const numberFields = ['cpu_cores', 'memory_gb', 'gpu_count', 'vram_gb'];
  for (const key of stringFields) {
    if (typeof data[key] === 'string' && data[key].length <= 120) result[key] = data[key];
  }
  for (const key of numberFields) {
    if (Number.isFinite(data[key]) && data[key] >= 0 && data[key] <= 100000) result[key] = data[key];
  }
  if (typeof data.available === 'boolean') result.available = data.available;
  return result;
}

async function computeStatus(env, fetchImpl) {
  const endpoint = env.AFA_COMPUTE_AGENT_URL;
  const secret = env.AFA_COMPUTE_AGENT_TOKEN;
  if (typeof endpoint !== 'string' || typeof secret !== 'string' || !secret) {
    return { status: 'UNAVAILABLE', reason: 'No compute agent is registered.' };
  }

  let url;
  try {
    url = new URL(endpoint);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Invalid endpoint');
    url.pathname = url.pathname.replace(/\/$/, '') + '/healthz';
    url.search = '';
    url.hash = '';
  } catch {
    return { status: 'UNAVAILABLE', reason: 'Compute agent endpoint is not configured safely.' };
  }

  try {
    const response = await fetchImpl(url.toString(), {
      method: 'GET',
      headers: { authorization: 'Bearer ' + secret, accept: 'application/json' },
      signal: AbortSignal.timeout(2500),
      redirect: 'error'
    });
    if (!response.ok) return { status: 'UNAVAILABLE', reason: 'Compute agent health check failed.' };
    const data = await response.json();
    if (!isRecord(data)) return { status: 'UNAVAILABLE', reason: 'Compute agent returned an invalid health response.' };
    return cleanHealth(data);
  } catch {
    return { status: 'UNAVAILABLE', reason: 'Compute agent is unreachable or timed out.' };
  }
}

const TOOLS = [{
  name: 'afa.compute.status',
  title: 'AFA compute status',
  description: 'Read-only health and reported capacity of the registered AFA compute agent. Returns UNAVAILABLE when no real agent is registered.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false }
}];

export async function handleMcpRequest(request, env = {}, fetchImpl = fetch) {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { allow: 'POST', ...RESPONSE_HEADERS } });

  const expected = env.AFA_MCP_TOKEN;
  const auth = request.headers.get('authorization') || '';
  const supplied = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (typeof expected !== 'string' || expected.length < 24 || !safeEqual(supplied, expected)) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) return jsonResponse({ error: 'Expected application/json' }, 415);

  let raw;
  try {
    raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return jsonResponse({ error: 'Request body too large' }, 413);
  } catch {
    return jsonResponse({ error: 'Invalid request body' }, 400);
  }

  let message;
  try {
    message = JSON.parse(raw);
  } catch {
    return jsonResponse({ error: 'Malformed JSON' }, 400);
  }
  if (!isRecord(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string' ||
      (message.id !== undefined && !['string', 'number'].includes(typeof message.id))) {
    return jsonResponse(rpcError(message?.id, -32600, 'Invalid JSON-RPC request'), 400);
  }

  const id = message.id;
  if (message.method === 'notifications/initialized' || message.method === 'notifications/cancelled') {
    return new Response(null, { status: 202, headers: { 'cache-control': 'no-store' } });
  }
  if (id === undefined) return new Response(null, { status: 202, headers: { 'cache-control': 'no-store' } });

  if (message.method === 'initialize') {
    return jsonResponse({
      jsonrpc: '2.0', id,
      result: {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'afa-remote-compute', version: '0.1.0' }
      }
    });
  }
  if (message.method === 'ping') return jsonResponse({ jsonrpc: '2.0', id, result: {} });
  if (message.method === 'tools/list') return jsonResponse({ jsonrpc: '2.0', id, result: { tools: TOOLS } });

  if (message.method === 'tools/call') {
    const params = message.params;
    if (!isRecord(params) || params.name !== 'afa.compute.status' ||
        (params.arguments !== undefined && (!isRecord(params.arguments) || Object.keys(params.arguments).length))) {
      return jsonResponse(rpcError(id, -32602, 'Unknown tool or invalid arguments'));
    }
    const status = await computeStatus(env, fetchImpl);
    const text = status.status === 'READY'
      ? 'AFA compute agent is healthy. Capacity values are reported by the host.'
      : status.reason || 'Compute capacity is unavailable.';
    return jsonResponse({
      jsonrpc: '2.0', id,
      result: {
        content: [{ type: 'text', text }],
        structuredContent: status,
        isError: false
      }
    });
  }

  return jsonResponse(rpcError(id, -32601, 'Method not found'));
}
