const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
const source=fs.readFileSync('www/js/pages/reference.js','utf8');
function fixture(){
 const start=source.indexOf('  getReferenceProgressQueueStorageKey('),end=source.indexOf('  clearReferenceLessonCompletionTimer()',start);
 const storage=new Map(),timers=[];let respond;const user={id:12,token:'synthetic'};
 const context={window:{user,navigator:{onLine:true},doPost:()=>new Promise(r=>{respond=r;})},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},REFERENCE_PROGRESS_QUEUE_STORAGE_PREFIX:'queue',setTimeout:(fn,delay)=>{timers.push({fn,delay});return timers.length;},clearTimeout(){},console};
 vm.runInNewContext('this.Subject=class {'+source.slice(start,end)+'}',context);
 const subject=new context.Subject();subject.getReferenceTestsStorageUserKey=u=>String(u.id);subject.isConnected=true;
 return {subject,context,timers,respond:r=>respond(r),queue:()=>JSON.parse(JSON.stringify(subject.readReferenceProgressQueue(user)))};
}
test('acknowledgement preserves new lessons and improved scores queued in flight',async()=>{
 const h=fixture();h.subject.enqueueReferenceLessonSync('a');h.subject.enqueueReferenceTestSync('x',40);
 const p=h.subject.flushReferenceProgressQueue();h.subject.enqueueReferenceLessonSync('b');h.subject.enqueueReferenceTestSync('x',80);h.subject.enqueueReferenceTestSync('y',0);
 h.respond({ok:true,data:{error:''}});await p;
 assert.deepEqual(h.queue(),{lessons:['b'],tests:{x:80,y:0}});assert.equal(h.timers.at(-1).delay,1000);
});
test('503 and malformed 200 retain durable progress and schedule bounded retries',async()=>{
 for(const reply of [{ok:false,status:503},{ok:true,data:'upstream error'},{ok:true,data:{}}]){
  const h=fixture();h.subject.enqueueReferenceLessonSync('a');const p=h.subject.flushReferenceProgressQueue();h.respond(reply);await p;
  assert.deepEqual(h.queue(),{lessons:['a'],tests:{}});assert.equal(h.timers.at(-1).delay,5000);
 }
});
test('first zero score is queued; confirmed progress clears only its owner queue',async()=>{
 const h=fixture();h.subject.enqueueReferenceTestSync('x',0);assert.deepEqual(h.queue().tests,{x:0});
 const p=h.subject.flushReferenceProgressQueue();h.context.window.user={id:13,token:'other'};h.respond({ok:true,data:{error:''}});await p;
 assert.deepEqual(h.queue(),{lessons:[],tests:{}});assert.equal(h.timers.length,0);
});
test('authentication rejection keeps progress without automatic retry loops',async()=>{const h=fixture();h.subject.enqueueReferenceLessonSync('a');const p=h.subject.flushReferenceProgressQueue();h.respond({ok:false,status:401});await p;assert.deepEqual(h.queue(),{lessons:['a'],tests:{}});assert.equal(h.timers.length,0);});
