# AFA Core Reference Kernel 0.1

**Status:** IMPLEMENTED as an experimental JavaScript reference kernel; unit tests passed locally. **Not production-ready.**

## Purpose

This reference kernel makes the four-part AFA framework executable at a small, inspectable scale. It is deliberately deterministic and pure: it performs no file, network, device or machine I/O; it evaluates no user-supplied code; and it cannot actuate equipment.

## Framework mapping

| Framework | Implemented surface | Contract |
|---|---|---|
| Symbols | `assertSign`, `encodePair`, `decodePair`, complement functions | 16 signs; ordered pair packed into one byte |
| Social Reality | `createValue`, `createContext` | Typed values with explicit context ID, source, domain, optional time and units |
| Communication and Control | `createPlan`, `verifyPlan` | Typed operation plan and allow-list/capability policy check |
| Social Action | `executeVerified`, `runAfaPlan` | Executes only a small fixed set of pure operations and returns a traceable receipt |

## Current operation set

- `add(number, number)`
- `multiply(number, number)`
- `encodePair(integer, integer)`
- `decodePair(pair-byte)`

A sign is an integer from 0 through 15. Pair encoding is `(left << 4) | right`. Sign complement is XOR with `0x0f`; pair-byte complement is XOR with `0xff`. Complement is an algebraic operation in this reference and does not assign cultural meaning to a sign.

## Example

```js
import { createValue, createContext, createPlan, runAfaPlan } from './afa-core.mjs';
const context = createContext({ id: 'demo-1', source: 'local-demo', domain: 'pure-computation' });
const plan = createPlan({
  requestId: 'request-1', operation: 'add',
  args: [createValue('number', 2), createValue('number', 3)],
  context, requiredCapability: 'compute:pure'
});
const result = runAfaPlan(plan, {
  allowedOperations: ['add'], capabilities: ['compute:pure']
});
// result.result === 5
```

## Security and correctness limits

The policy object is an in-process demonstration, not an authenticated capability system. A caller able to construct or modify runtime objects can bypass this toy boundary; the verification receipt is not cryptographically signed. Context provenance is descriptive and is not independently authenticated. There is no sandbox, memory isolation, parser, compiler, bytecode verifier, persistent audit log, concurrency model, FFI, or hardware control. Do not use this kernel to authorize sensitive operations or control machinery.

## Verification

Run:

```sh
node research/afa-core/reference/afa-core.test.mjs
```

The tests exhaustively cover 256 ordered pairs, complement involution, invalid sign rejection, typed values, context validation, allowed operations, capability denial and receipt matching. They do not establish performance advantage or production security.

## Next engineering gates

1. Freeze a formal grammar, type rules and canonical UCR schema.
2. Specify semantics and conformance vectors independently of JavaScript.
3. Implement the interpreter and bytecode verifier in the chosen AFA implementation language.
4. Replace demonstration policy arrays with authenticated, revocable capabilities and a real isolation boundary.
5. Add independent implementations in Rust and C and cross-language property tests.
6. Add reproducible benchmarks against conventional baselines.
7. Integrate with AFA HUB OS only through a versioned API after security review.

This artifact is a reference implementation milestone, not completion of the full AFA language or ecosystem.
