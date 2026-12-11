import test from 'node:test';import assert from 'node:assert/strict';
import {LEVELS,parse,count} from '../web/levels.js';import {run,relative} from '../web/engine.js';
for(const l of LEVELS)test(`level ${l.id} (${l.concept}) reference solution reaches the beacon`,()=>{assert.equal(run(l.solution,parse(l)).result,'goal');});
test('buggy debug levels do NOT solve the level',()=>{for(const l of LEVELS.filter(x=>x.start))assert.notEqual(run(l.start,parse(l)).result,'goal');});
test('infinite loops are stopped',()=>{const w=parse(LEVELS[0]);assert.equal(run([{t:'WHILE',body:[{t:'L'}]}],w).result,'toolong');});
test('relative() gives ahead/right',()=>{assert.deepEqual(relative({x:0,y:0},1,{x:3,y:2}),{f:3,r:2});});
