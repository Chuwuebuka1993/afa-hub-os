/**
 * AFA Core reference kernel 0.1
 * Deterministic, pure, no I/O, no dynamic evaluation.
 * Research reference implementation; not a production security boundary.
 */
export const AFA_CORE_VERSION = '0.1.0';
export const SIGN_COUNT = 16;
function invariant(condition, message) { if (!condition) throw new TypeError(message); }
export function assertSign(value) {
  invariant(Number.isInteger(value) && value >= 0 && value < SIGN_COUNT, 'sign must be an integer in [0, 15]');
  return value;
}
export function encodePair(left, right) { assertSign(left); assertSign(right); return (left << 4) | right; }
export function decodePair(byte) {
  invariant(Number.isInteger(byte) && byte >= 0 && byte <= 0xff, 'pair byte must be an integer in [0, 255]');
  return Object.freeze({ left: byte >>> 4, right: byte & 0x0f });
}
export function complementSign(sign) { return assertSign(sign) ^ 0x0f; }
export function complementPair(byte) {
  invariant(Number.isInteger(byte) && byte >= 0 && byte <= 0xff, 'pair byte must be an integer in [0, 255]');
  return byte ^ 0xff;
}
export function createValue(type, value, unit = null) {
  const valid = {
    integer: Number.isSafeInteger(value), number: typeof value === 'number' && Number.isFinite(value),
    boolean: typeof value === 'boolean', text: typeof value === 'string',
    'pair-byte': Number.isInteger(value) && value >= 0 && value <= 0xff,
  };
  invariant(Object.hasOwn(valid, type), `unsupported AFA value type: ${type}`);
  invariant(valid[type], `value does not satisfy AFA type: ${type}`);
  invariant(unit === null || (typeof unit === 'string' && unit.trim()), 'unit must be null or a non-empty string');
  return Object.freeze({ type, value, unit });
}
export function createContext({ id, source, domain, observedAt = null, units = {} }) {
  invariant(typeof id === 'string' && id.trim(), 'context id is required');
  invariant(typeof source === 'string' && source.trim(), 'context source is required');
  invariant(typeof domain === 'string' && domain.trim(), 'context domain is required');
  invariant(observedAt === null || (typeof observedAt === 'string' && observedAt.trim()), 'observedAt must be null or a non-empty string');
  invariant(units && typeof units === 'object' && !Array.isArray(units), 'units must be an object');
  return Object.freeze({ id, source, domain, observedAt, units: Object.freeze({ ...units }) });
}
const OPERATIONS = Object.freeze({
  add: (a, b) => a + b, multiply: (a, b) => a * b,
  encodePair: (a, b) => encodePair(a, b), decodePair: (a) => decodePair(a),
});
export function createPlan({ requestId, operation, args, context, requiredCapability }) {
  invariant(typeof requestId === 'string' && requestId.trim(), 'requestId is required');
  invariant(Object.hasOwn(OPERATIONS, operation), 'unsupported AFA operation');
  invariant(Array.isArray(args), 'args must be an array');
  invariant(context && typeof context.id === 'string' && typeof context.source === 'string', 'valid AFA context is required');
  invariant(typeof requiredCapability === 'string' && requiredCapability.trim(), 'required capability is required');
  const frozenArgs = args.map((arg) => {
    invariant(arg && typeof arg.type === 'string', 'each argument must be an AFA typed value');
    return createValue(arg.type, arg.value, arg.unit ?? null);
  });
  const arity = operation === 'decodePair' ? 1 : 2;
  invariant(frozenArgs.length === arity, `operation ${operation} requires ${arity} arguments`);
  return Object.freeze({ version: AFA_CORE_VERSION, requestId, operation,
    args: Object.freeze(frozenArgs), context, requiredCapability });
}
export function verifyPlan(plan, policy) {
  invariant(plan && plan.version === AFA_CORE_VERSION, 'unsupported AFA plan version');
  invariant(policy && Array.isArray(policy.allowedOperations), 'policy.allowedOperations is required');
  invariant(Array.isArray(policy.capabilities), 'policy.capabilities is required');
  invariant(policy.allowedOperations.includes(plan.operation), 'operation denied by policy');
  invariant(policy.capabilities.includes(plan.requiredCapability), 'capability denied by policy');
  const expected = plan.operation === 'encodePair' ? ['integer', 'integer']
    : plan.operation === 'decodePair' ? ['pair-byte'] : ['number', 'number'];
  invariant(plan.args.length === expected.length, 'invalid operation arity');
  plan.args.forEach((arg, i) => invariant(arg.type === expected[i], `argument ${i} must have type ${expected[i]}`));
  if (plan.operation === 'encodePair') plan.args.forEach((arg) => assertSign(arg.value));
  return Object.freeze({ ok: true, requestId: plan.requestId, operation: plan.operation,
    contextId: plan.context.id, source: plan.context.source });
}
export function executeVerified(plan, verification) {
  invariant(verification && verification.ok === true && verification.requestId === plan.requestId
    && verification.operation === plan.operation && verification.contextId === plan.context.id,
    'matching verification receipt is required');
  const result = OPERATIONS[plan.operation](...plan.args.map((arg) => arg.value));
  if (typeof result === 'number') invariant(Number.isFinite(result), 'operation produced non-finite result');
  return Object.freeze({ status: 'executed', requestId: plan.requestId, operation: plan.operation,
    contextId: plan.context.id, source: plan.context.source, result });
}
export function runAfaPlan(plan, policy) { return executeVerified(plan, verifyPlan(plan, policy)); }
