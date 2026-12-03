import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveAnime,CDN_URL} from '../anime-runtime.js';
import {CURVE_IDS} from '../anime-sample.js';
const fake={spring:o=>o,animate:(target)=>({duration:1000,seek(t){target.value=t/1000},cancel(){}})};
test('static site automatically samples all eight curves from pinned CDN loader (mock)',async()=>{let calls=0;const r=await resolveAnime({online:true,tables:{},load:async()=>{calls++;return fake}});assert.equal(calls,1);assert.match(CDN_URL,/animejs@5\.0\.0/);assert.match(r.source,/CDN/);for(const k of CURVE_IDS){const t=r.tables['anime:'+k];assert.equal(t.length,2049);assert.equal(t[0],0);assert.equal(t.at(-1),1)}});
test('failed CDN or timeout retains working offline fallback',async()=>{for(const load of [async()=>{throw Error('network')},()=>new Promise(()=>{})]){const r=await resolveAnime({online:true,tables:{},load,timeout:10});assert.match(r.source,/fallback/);assert.deepEqual(r.tables,{})}});
test('pre-baked tables bypass CDN and Node offline runs do not load network',async()=>{const tables=Object.fromEntries(CURVE_IDS.map(k=>['anime:'+k,[0,1]]));let calls=0;const load=()=>{calls++;return fake};const r=await resolveAnime({online:true,tables,source:'baked',load});assert.equal(r.source,'baked');await resolveAnime({online:false,tables:{},load});assert.equal(calls,0)});
