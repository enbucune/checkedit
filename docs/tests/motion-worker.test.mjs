import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {newProject} from '../library.js';
// Exercise the same browser module's message contract in a Node worker thread.
const url=new URL('../motion-worker.js',import.meta.url).href;
const code=`import {parentPort} from 'node:worker_threads';globalThis.self={postMessage:m=>parentPort.postMessage(m)};await import(${JSON.stringify(url)});parentPort.on('message',data=>self.onmessage({data}));`;
const worker=new Worker(new URL('data:text/javascript,'+encodeURIComponent(code)),{type:'module'});
let p=newProject({duration:1,fps:10});p.characters=[{id:'A',position:[0,-.1,0]}];const call=(kind,options)=>new Promise((resolve,reject)=>{worker.once('message',resolve);worker.once('error',reject);worker.postMessage({kind,project:p,id:'A',a:0,b:1,options})});
try{let scan=await call('scan',{substeps:2}),fix=await call('avoid',{maxShift:.3,fade:0}),bad=await call('invalid',{});assert(scan.ok&&scan.result.samples===21);assert(fix.ok&&fix.result.changed>0);assert(!bad.ok);assert.equal(p.tracks.length,0);console.log(`PASS module worker message protocol, scan ${scan.result.samples} samples, repair ${fix.result.changed} frames, invalid task guard`)}finally{await worker.terminate()}
