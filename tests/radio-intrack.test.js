import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash,randomUUID} from 'node:crypto';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createDynamicRadio} from '../server/radio-dynamic.js';
import {fitInTrackCue,loadInTrackMixer,parseInTrackApprovals} from '../server/radio-intrack.js';
import {ffmpegPath} from '../server/media.js';
import {probeAudio} from '../server/audio-transcode.js';

const exec=promisify(execFile),sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const stationId=randomUUID(),assetId=randomUUID();
const row={stationId,assetId,sha256:'a'.repeat(64),startMs:2200,endMs:5300,reviewedNoVocals:true};
const manifest=change=>({version:1,approvals:[{...row,...change}]});

test('review is explicit, range safety fails closed, and one approved window is station- and asset-scoped',()=>{
  const good=parseInTrackApprovals(manifest());
  assert.deepEqual(fitInTrackCue(good.get(stationId+':'+assetId),12000,2000),{startMs:2500,endMs:4500});
  assert.equal(fitInTrackCue(good.get(stationId+':'+assetId),12000,2700),null);
  assert.equal(fitInTrackCue(good.get(stationId+':'+assetId),5300,2000),null);
  assert.equal(fitInTrackCue(good.get(stationId+':'+assetId),600000,2000),null);
  for(const malformed of [manifest({reviewedNoVocals:false}),manifest({startMs:0}),manifest({sha256:'abcd'}),manifest({endMs:50}),manifest({assetId:'../escape'}),{version:1,approvals:[row,row]}])
    assert.throws(()=>parseInTrackApprovals(malformed));
  assert.equal(good.has(randomUUID()+':'+assetId),false);
});

test('rendered AAC keeps track duration, ducks only reviewed range, and rejects a changed source',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'mirea-intrack-test-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const execF=(args,options={})=>exec(ffmpegPath(),['-hide_banner','-nostdin','-loglevel','error',...args],{windowsHide:true,timeout:25000,...options});
  const source=join(dir,assetId),voice=join(dir,'voice.m4a');
  const tone=(frequency,seconds,path)=>execF(['-f','lavfi','-i','sine=frequency='+frequency+':sample_rate=48000','-t',String(seconds),'-c:a','aac','-f','mp4',path]);
  await tone(440,12,source);await tone(880,2,voice);
  const music=await readFile(source),voiceBytes=await readFile(voice),approval=join(dir,'approvals.json');
  await writeFile(approval,JSON.stringify(manifest({sha256:sha(music)})));
  const mixer=await loadInTrackMixer(approval,dir);
  const track={id:assetId,size:music.length,durationMs:12000},clip={bytes:voiceBytes,durationMs:2000,credit:'Synthetic tone'},station={id:stationId},sig=new AbortController().signal;
  assert.equal(mixer.approved(station,track,clip),true);
  assert.equal(await mixer({id:randomUUID()},track,clip,sig),null);
  assert.equal(await mixer(station,track,{...clip,durationMs:3000},sig),null);
  const mixed=await mixer(station,track,clip,sig);
  assert.ok(mixed);assert.equal(mixed.startMs,2500);assert.equal(mixed.endMs,4500);
  const output=join(dir,'mixed.m4a');await writeFile(output,mixed.bytes);
  const info=await probeAudio(output);assert.ok(Math.abs(info.duration-12)<0.065);assert.equal(info.audio.codec_name,'aac');
  const pcm=(await execF(['-i',output,'-f','f32le','-ac','1','-ar','8000','pipe:1'],{encoding:'buffer',maxBuffer:1024*1024})).stdout;
  function strength(seconds,hz){
    const first=Math.floor(seconds*8000),n=2400;let a=0,b=0;
    for(let i=0;i<n;i++){const x=pcm.readFloatLE((first+i)*4),w=2*Math.PI*hz*i/8000;a+=x*Math.cos(w);b+=x*Math.sin(w);}
    return Math.hypot(a,b)/n;
  }
  const original=strength(1,440);
  assert.ok(original>0.025);
  assert.ok(strength(3,440)/original>=0.23&&strength(3,440)/original<=0.39,'music is ducked in the review window');
  assert.ok(strength(3,880)>0.015,'MC is audible in the review window');
  assert.ok(strength(1,880)<0.002&&strength(6,880)<0.002,'voice stays inside its approved window');
  assert.ok(Math.abs(strength(6,440)/original-1)<0.12,'original music level returns');
  const altered=Buffer.from(music);altered[altered.length-15]^=1;
  await writeFile(source,altered);
  assert.equal(await mixer(station,track,clip,sig),null,'same-size changed source invalidates the approval');
});

test('planner commits a single in-track mix and keeps between-track fallback on unavailable mixing',async t=>{
  let now=0;
  const station={id:'s',epoch:0,name:'Synthetic station'};
  const tracks=['a','b','c','d'].map(id=>({id,title:id,size:100,shelfId:'shelf',durationMs:15000}));
  const plan={owner:'u',tracks},prefs={mc:'standard'};
  for(const ready of [false,true]){
    now=0;let tries=0;
    const mix=async(_station,_track,clip)=>{
      tries++;if(!ready)throw new Error('synthetic renderer failure');
      return {bytes:Buffer.from('mixed fixture'),sourceStamp:'fixture',credit:clip.credit};
    };
    mix.approved=(_station,track)=>track.id==='c';
    const radio=createDynamicRadio({now:()=>now,scheduler:false,scan:()=>[{station,plan,prefs}],
      render:async requests=>new Map(requests.map(req=>[req.id,{durationMs:1700,bytes:Buffer.from('synthetic mc'),credit:'Fixture'}])),
      mixInTrack:mix});
    try{
      await radio.pump();
      assert.equal(tries,1);
      assert.equal(radio.current(station,plan).audible,false,'playing cycle remains immutable');
      now=60001;
      const active=radio.current(station,plan);
      assert.equal(active.segments.find(seg=>seg.id==='c').durationMs,15000);
      assert.equal(Boolean(active.segments.find(seg=>seg.id==='c').inTrack),ready);
      assert.equal(active.segments.some(seg=>seg.id==='link-1'),!ready);
      assert.equal(active.segments.some(seg=>seg.id==='link-3'),true,'cross-cycle MC remains between songs');
      assert.equal(radio.current(station,{...plan,tracks:tracks.slice(0,2)}).audible,false,'edited program cannot expose stale mix');
    }finally{await radio.close();}
  }
});

test('mixed broadcast audio is served to members only, same-size replacement falls back, and revocation closes the URL',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'mirea-intrack-api-'));
  const [{createApp},{default:Fastify},{openDatabase},{registerRadioStations},{httpError}]=await Promise.all([
    import('../server/app.js'),import('fastify'),import('../server/database.js'),import('../server/radio-stations.js'),import('../server/security.js')]);
  let setup,app,db;
  t.after(async()=>{await app?.close();await setup?.close();db?.close();await rm(dir,{recursive:true,force:true});});
  setup=await createApp({dataDir:dir,rateLimit:false,allowRegistration:true});
  const call=async(method,url,token,payload)=>{
    const r=await setup.inject({method,url:'/api/v1'+url,headers:token?{authorization:'Bearer '+token}:{},payload});
    assert.ok(r.statusCode>=200&&r.statusCode<300,r.body);
    return r.json();
  };
  const register=name=>call('POST','/auth/register',null,{email:name+'@example.test',name,password:'synthetic-fixture-password'});
  const owner=await register('owner'),viewer=await register('viewer'),outsider=await register('outsider');
  const {id:shelf}=await call('POST','/shelves',owner.token,{name:'Synthetic shelf'});
  await call('POST','/shelves/'+shelf+'/members',owner.token,{email:viewer.user.email,role:'viewer'});
  const identity=[owner,viewer,outsider],ids=[randomUUID(),randomUUID(),assetId,randomUUID()];
  const execF=(args)=>exec(ffmpegPath(),['-hide_banner','-nostdin','-loglevel','error',...args],{windowsHide:true,timeout:25000});
  const songFile=join(dir,'fixture.m4a'),voiceFile=join(dir,'voice.m4a');
  await execF(['-f','lavfi','-i','sine=frequency=430','-t','12','-c:a','aac',songFile]);
  await execF(['-f','lavfi','-i','sine=frequency=875','-t','1','-c:a','aac',voiceFile]);
  const song=await readFile(songFile),clip=await readFile(voiceFile),uploadDir=join(dir,'uploads');
  db=openDatabase(join(dir,'mirea.sqlite'));
  for(const [idx,id] of ids.entries()){
    db.prepare('INSERT INTO items(id,shelf_id,title,filename,mime_type,size,uploaded_by,created_at) VALUES(?,?,?,?,?,?,?,?)').run(id,shelf,'Fixture '+(idx+1),'fixture.m4a','audio/mp4',song.length,owner.user.id,Date.now());
    db.prepare('INSERT INTO audio_assets VALUES(?,?,0)').run(id,JSON.stringify({duration:12}));
    await writeFile(join(uploadDir,id),song);
  }
  let {playlist}=await call('POST','/playlists',owner.token,{title:'Synthetic queue'});
  await call('PUT','/playlists/'+playlist.id,owner.token,{title:playlist.title,revision:playlist.revision,assetIds:ids});
  db.prepare('INSERT INTO radio_stations(id,user_id,playlist_id,name,visibility,epoch) VALUES(?,?,?,?,?,?)').run(stationId,owner.user.id,playlist.id,'Synthetic station','public',1000);
  db.prepare('INSERT INTO radio_fm_profiles VALUES(?,?,?)').run(stationId,'standard','off');
  await setup.close();setup=null;
  const approval=join(dir,'approval.json');await writeFile(approval,JSON.stringify(manifest({sha256:sha(song)})));
  app=Fastify();let clock=1000;
  const {planner}=await registerRadioStations(app,{db,uploadDir,now:()=>clock,rateLimit:false,radioFm:true,dynamicEnabled:true,dynamicPoll:3600000,
    inTrackApprovals:approval,authenticate(req){
      const person=identity.find(user=>'Bearer '+user.token===req.headers.authorization);
      if(!person)throw httpError(401,'Sign in');req.user=person.user;
    },enabledUser:()=>true,dynamicRenderer:async requests=>new Map(requests.map(r=>[r.id,{bytes:clip,durationMs:1000,credit:'Test'}]))});
  await app.ready();await planner.pump();
  const get=(url,user)=>app.inject({url,headers:user?{authorization:'Bearer '+user.token}:{}});
  clock=1000+48000+24000+100;
  const now=await get('/api/v1/radio/stations/'+stationId+'/now',viewer);
  assert.equal(now.statusCode,200,now.body);assert.equal(now.json().title,'Fixture 3');
  assert.equal(now.json().durationMs,12000);
  const media=now.json().mediaUrl;
  const mixed=await get(media,viewer);
  assert.equal(mixed.statusCode,200,mixed.body.slice(0,100));assert.notEqual(sha(mixed.rawPayload),sha(song));
  assert.equal((await get(media,null)).statusCode,401);
  assert.equal((await get(media,outsider)).statusCode,404);
  const newSong=Buffer.from(song);newSong[newSong.length-20]^=1;
  await writeFile(join(uploadDir,assetId),newSong);
  const changed=await get(media,viewer);
  assert.equal(changed.statusCode,200);assert.equal(sha(changed.rawPayload),sha(newSong),'do not serve the cached mix for replaced content');
  db.prepare('DELETE FROM memberships WHERE shelf_id=? AND user_id=?').run(shelf,viewer.user.id);
  assert.equal((await get(media,viewer)).statusCode,404,'revoked viewer cannot use the former mixed URL');
});
