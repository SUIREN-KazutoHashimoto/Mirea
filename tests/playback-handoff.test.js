import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createApp} from '../server/app.js';
import {deviceLabel,handoffContext,waitForHandoffPlayback} from '../web/src/playback-handoff.js';

async function setup(t){
  const dataDir=await mkdtemp(join(tmpdir(),'mirea-handoff-'));let clock=Date.now();
  const app=await createApp({dataDir,rateLimit:false,allowRegistration:true,playbackHandoffNow:()=>clock});
  const db=new DatabaseSync(join(dataDir,'mirea.sqlite'));
  t.after(async()=>{db.close();await app.close();await rm(dataDir,{force:true,recursive:true});});
  const post=(path,token,payload)=>app.inject({method:'POST',url:'/api/v1'+path,headers:token?{authorization:'Bearer '+token}:{},payload});
  const password='fixture-synthetic-long-password';
  const register=async name=>(await post('/auth/register',null,{email:name+'@example.test',password,name})).json();
  const source=await register('First');
  const target=(await post('/auth/login',null,{email:source.user.email,password})).json();
  const other=await register('Other');
  const shelf=(await post('/shelves',source.token,{name:'Audio fixture'})).json().id;
  const hidden=(await post('/shelves',source.token,{name:'Private fixture'})).json().id;
  db.prepare('UPDATE shelves SET private=1 WHERE id=?').run(hidden);
  const asset=(mime,shelfId=shelf)=>{
    const id=randomUUID();db.prepare('INSERT INTO items(id,shelf_id,title,filename,mime_type,size,uploaded_by,created_at,page_count) VALUES(?,?,?,?,?,1,?,?,1)').run(id,shelfId,'Synthetic','fixture',mime,source.user.id,Date.now());return id;};
  const first=asset('audio/mp4'),second=asset('video/mp4'),privateItem=asset('audio/mp4',hidden),book=asset('application/pdf');
  const a=randomUUID(),b=randomUUID(),o=randomUUID(),playId=randomUUID();
  const playing={assetId:first,playId,positionMs:12000,durationMs:60000,rate:1};
  const call=(route,actor,body)=>post('/playback-handoff/'+route,actor?.token,body);
  const pulse=(actor,clientId,current=null)=>call('pulse',actor,{clientId,name:'Test Browser',playing:current});
  const send=(queue=[first,second])=>call('send',source,{clientId:a,to:b,playId,queue,continuous:true,repeat:'off'});
  return {app,db,source,target,other,first,second,privateItem,book,a,b,o,playId,playing,call,pulse,send,advance:ms=>{clock+=ms;}};
}

test('same-account only, exact ordered queue, fresher position and an idempotent receiver receipt',async t=>{
  const c=await setup(t),{source,target,other,a,b,o}=c;
  assert.equal((await c.pulse(null,a)).statusCode,401);
  await c.pulse(target,b);await c.pulse(other,o);
  const from=await c.pulse(source,a,c.playing);
  assert.equal(from.statusCode,200,from.body);
  assert.deepEqual(from.json().devices.map(d=>d.id),[b]);
  assert.deepEqual((await c.pulse(other,o)).json().devices,[]);
  assert.equal((await c.pulse(other,a)).statusCode,200,'IDs are independent across accounts');
  assert.equal((await c.pulse(target,a)).statusCode,404,'same account cannot impersonate a different session/ID');
  const sent=await c.send();assert.equal(sent.statusCode,200,sent.body);
  const {id:offerId}=sent.json(),body={clientId:b,offerId};
  assert.equal((await c.call('finish',target,{...body,started:true})).statusCode,409);
  assert.equal((await c.call('claim',other,{clientId:o,offerId})).statusCode,404);
  assert.deepEqual((await c.pulse(target,b)).json().offers.map(v=>v.id),[offerId]);
  assert.equal((await c.call('claim',source,body)).statusCode,404);
  c.advance(1500);
  const claim=await c.call('claim',target,body);assert.equal(claim.statusCode,200,claim.body);
  assert.equal(claim.json().item.id,c.first);
  assert.deepEqual(claim.json().queue.map(x=>x.id),[c.first,c.second]);
  assert.equal(claim.json().positionMs,13500);
  assert.equal((await c.pulse(source,a,c.playing)).json().receipts[0].status,'claimed');
  for(let i=0;i<2;i++)assert.deepEqual((await c.call('finish',target,{...body,started:true})).json(),{status:'completed'});
  assert.equal((await c.pulse(source,a,c.playing)).json().receipts[0].status,'completed');
  assert.equal((await c.call('claim',target,body)).statusCode,409);
});

test('authorized playable items only, and a rejected, changed, or expired handoff does not complete',async t=>{
  const c=await setup(t),{source,target,a,b}=c;
  await c.pulse(target,b);await c.pulse(source,a,c.playing);
  for(const invalid of [c.book,c.privateItem,randomUUID()])assert.equal((await c.send([c.first,invalid])).statusCode,404);
  const queued=await c.call('queue',target,{ids:[c.second,c.privateItem,c.first]});
  assert.deepEqual(queued.json().items.map(x=>x.id),[c.second,c.first]);
  let {id:offerId}=(await c.send()).json();
  let body={clientId:b,offerId};
  assert.equal((await c.call('claim',target,body)).statusCode,200);
  assert.deepEqual((await c.call('finish',target,{...body,started:false})).json(),{status:'declined'});
  assert.equal((await c.pulse(source,a,c.playing)).json().receipts[0].status,'declined');
  assert.equal((await c.call('finish',target,{...body,started:true})).statusCode,409);

  ({id:offerId}=(await c.send()).json());body={clientId:b,offerId};
  assert.equal((await c.call('claim',target,body)).statusCode,200);
  await c.pulse(source,a,{...c.playing,playId:randomUUID()});
  assert.equal((await c.call('finish',target,{...body,started:true})).statusCode,409);
  c.advance(46000);
  assert.equal((await c.call('claim',target,body)).statusCode,404);
});

test('loading and wrongly positioned media cannot signal played; cancel cleans up',async()=>{
  class Media extends EventTarget{
    paused=false;ended=false;seeking=false;readyState=3;currentTime=0;
    tick(time){this.currentTime=time;this.dispatchEvent(new Event('timeupdate'));}
  }
  const media=new Media();
  let accepted=false;
  const playing=waitForHandoffPlayback(media,20000).then(()=>{accepted=true;});
  media.tick(.2);media.tick(.5);
  await new Promise(setImmediate);assert.equal(accepted,false);
  media.tick(20.1);media.seeking=true;media.tick(20.3);
  await new Promise(setImmediate);assert.equal(accepted,false);
  media.seeking=false;media.tick(20.5);await playing;assert.equal(accepted,true);
  const abort=new AbortController(),cancelled=waitForHandoffPlayback(media,30000,{signal:abort.signal});
  abort.abort();await assert.rejects(cancelled,{name:'AbortError'});
  assert.equal(deviceLabel({ua:'Android OculusBrowser'}),'Quest Browser');
  assert.equal(handoffContext([{id:'a'},{id:'b'}],'b','synthetic').currentIndex,1);
  assert.throws(()=>handoffContext([{id:'a'}],'b','synthetic'));
});
