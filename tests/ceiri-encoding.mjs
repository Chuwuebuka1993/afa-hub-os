import assert from 'node:assert/strict';

const SIGN_COUNT = 16;
const MAX_SIGN = SIGN_COUNT - 1;

function assertSign(value) {
  assert.ok(Number.isInteger(value), 'sign must be an integer');
  assert.ok(value >= 0 && value <= MAX_SIGN, 'sign must be in [0, 15]');
}

function encodePair(left, right) {
  assertSign(left);
  assertSign(right);
  return (left << 4) | right;
}

function decodePair(byte) {
  assert.ok(Number.isInteger(byte), 'encoded pair must be an integer');
  assert.ok(byte >= 0 && byte <= 0xff, 'encoded pair must be in [0, 255]');
  return { left: byte >>> 4, right: byte & 0x0f };
}

// Exhaustively prove the 16-sign / 256-ordered-pair representation.
const encoded = new Set();
for (let left = 0; left < SIGN_COUNT; left += 1) {
  for (let right = 0; right < SIGN_COUNT; right += 1) {
    const byte = encodePair(left, right);
    const decoded = decodePair(byte);
    assert.deepEqual(decoded, { left, right });
    encoded.add(byte);
  }
}
assert.equal(encoded.size, 256, 'all ordered pairs must map bijectively to one byte');
assert.equal(Math.min(...encoded), 0x00);
assert.equal(Math.max(...encoded), 0xff);

// Boundary and invalid-input checks.
assert.equal(encodePair(0, 0), 0x00);
assert.equal(encodePair(0, 15), 0x0f);
assert.equal(encodePair(15, 0), 0xf0);
assert.equal(encodePair(15, 15), 0xff);
for (const bad of [-1, 16, 1.5, NaN, Infinity, '1', null]) {
  assert.throws(() => encodePair(bad, 0));
  assert.throws(() => encodePair(0, bad));
}
for (const bad of [-1, 256, 1.5, NaN, Infinity, '1', null]) {
  assert.throws(() => decodePair(bad));
}

console.log('AFA-CEIRI encoding conformance passed: 16 signs, 256 unique ordered pairs, exhaustive round-trip and invalid-input rejection.');
