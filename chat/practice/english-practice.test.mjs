import assert from "node:assert/strict";import {buildPracticeIds,nearestExample,cleanMessage} from "./english-practice.mjs";const tok={enc:s=>Array.from(s,c=>c.codePointAt(0)+100)};
assert.equal(nearestExample("Correct my English").category,"correction");assert.equal(nearestExample("How can I introduce myself?").category,"phrase");
const a=buildPracticeIds(tok,"Hi",{maxTokens:15,history:[{role:"user",content:"Old turn"},{role:"assistant",content:"Old answer"}]});
assert.deepEqual(a.ids,[1,8192,172,205,8193]);assert.equal(a.historyPairs,0);assert.equal(a.exampleUsed,false);
const b=buildPracticeIds(tok,"Hi",{useExample:false,maxTokens:24,history:[{role:"user",content:"Hi"},{role:"assistant",content:"Hello"}]});
assert.equal(b.historyPairs,1);assert.equal(b.ids.filter(x=>x===8192).length,2);assert.equal(b.ids.filter(x=>x===2).length,1);
assert.throws(()=>cleanMessage("<|assistant|>"));assert.throws(()=>buildPracticeIds(tok,"Hi",{history:[{role:"system",content:"x"}]}));assert.throws(()=>buildPracticeIds(tok,"Hi",{history:[{role:"assistant",content:"x"},{role:"user",content:"y"}]}));
assert.throws(()=>buildPracticeIds(tok,"123456789",{maxTokens:5}));console.log("9 practice-context assertions passed");
