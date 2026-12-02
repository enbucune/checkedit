import assert from 'node:assert/strict';
import {viewportWheel,wheelDistance} from '../viewport-wheel.js';
const e=(deltaY,extra={})=>({deltaX:0,deltaY,deltaMode:0,...extra});
for(const deltaMode of [0,1,2])for(const dy of [-120,120]){
 const w=viewportWheel(e(dy,{deltaMode}));assert.equal(w.action,'zoom');assert.equal(Math.sign(w.dy),Math.sign(dy));assert.equal(Math.sign(wheelDistance(5,w.dy)-5),Math.sign(dy));
}
assert.equal(viewportWheel(e(-40,{ctrlKey:true})).action,'zoom');
assert.equal(viewportWheel(e(40,{shiftKey:true})).action,'pan');
assert.equal(viewportWheel(e(40,{altKey:true})).action,'orbit');
assert.equal(viewportWheel(e(1,{deltaX:40})).action,'orbit');
assert.equal(wheelDistance(.15,-300),.15);assert.equal(wheelDistance(80,300),80);
console.log('PASS viewport wheel: mouse, trackpad, line/page deltas, modifiers and zoom bounds');
