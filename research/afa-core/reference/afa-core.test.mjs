import assert from 'node:assert/strict';
import { assertSign, encodePair, decodePair, complementSign, complementPair, createValue, createContext, createPlan, verifyPlan, executeVerified, runAfaPlan } from './afa-core.mjs';
const seen = new Set();
for (let left=0; left<16; left++) for (let right=0; right<16; right++) {
  const byte=encodePair(left,right); assert.deepEqual(decodePair(byte),{left,right});
  assert.equal(complementPair(complementPair(byte)),byte); seen.add(byte);
}
assert.equal(seen.size,256);
for(let sign=0;sign<16;sign++) assert.equal(complementSign(complementSign(sign)),sign);
for(const bad of [-1,16,1.2,NaN,Infinity,'3',null]) assert.throws(()=>assertSign(bad));
assert.equal(createValue('integer',12).value,12); assert.throws(()=>createValue('integer',1.5));
assert.throws(()=>createValue('number',Infinity));
const context=createContext({id:'ctx-001',source:'test-fixture',domain:'pure-computation'});
assert.equal(context.source,'test-fixture'); assert.throws(()=>createContext({id:'',source:'fixture',domain:'test'}));
const policy={allowedOperations:['add','encodePair','decodePair'],capabilities:['compute:pure']};
const add=createPlan({requestId:'req-1',operation:'add',args:[createValue('number',2.5),createValue('number',4)],context,requiredCapability:'compute:pure'});
assert.equal(runAfaPlan(add,policy).result,6.5);
const pair=createPlan({requestId:'req-2',operation:'encodePair',args:[createValue('integer',10),createValue('integer',3)],context,requiredCapability:'compute:pure'});
assert.equal(runAfaPlan(pair,policy).result,0xa3);
const decode=createPlan({requestId:'req-3',operation:'decodePair',args:[createValue('pair-byte',0xa3)],context,requiredCapability:'compute:pure'});
assert.deepEqual(runAfaPlan(decode,policy).result,{left:10,right:3});
assert.throws(()=>runAfaPlan(add,{...policy,allowedOperations:[]}),/denied/);
assert.throws(()=>runAfaPlan(add,{...policy,capabilities:[]}),/denied/);
const receipt=verifyPlan(add,policy); assert.throws(()=>executeVerified(add,{...receipt,requestId:'wrong'}),/matching verification/);
assert.throws(()=>createPlan({requestId:'bad',operation:'eval',args:[],context,requiredCapability:'compute:pure'}));
console.log('AFA Core reference tests passed: 256 pairs, complement involution, typed values, contextual provenance, policy denial and verified pure execution.');
