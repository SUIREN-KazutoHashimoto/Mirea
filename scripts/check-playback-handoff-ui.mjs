import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {chromium} from 'playwright';
import {createServer,mergeConfig} from 'vite';
import {createApp} from '../server/app.js';
import {ffmpegPath} from '../server/media.js';
import base from '../vite.config.js';

// Entirely isolated web UI with real synthetic media and two distinct sessions.
const dataDir=await mkdtemp(join(tmpdir(),'mirea-handoff-ui-'));
let app,vite,browser;
try{
  app=await createApp({dataDir,allowRegistration:true,rateLimit:false,analyticsEnabled:false});
  const post=(path,payload,token)=>app.inject({method:'POST',url:'/api/v1'+path,payload,headers:token?{authorization:'Bearer '+token}:{}});
  const credentials={email:'handoff@example.invalid',password:'synthetic-handoff-password'};
  const a=(await post('/auth/register',{...credentials,name:'Handoff QA'})).json();
  const b=(await post('/auth/login',credentials)).json();
  const shelf=(await post('/shelves',{name:'Synthetic library'},a.token)).json().id;
  const video=join(dataDir,'fixture.webm');
  await promisify(execFile)(ffmpegPath(),['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=teal:s=160x90:r=8','-f','lavfi','-i','sine=frequency=440:sample_rate=48000','-t','55','-c:v','libvpx','-c:a','libopus',video]);
  const bytes=await readFile(video),ids=[randomUUID(),randomUUID()],db=new DatabaseSync(join(dataDir,'mirea.sqlite'));
  try{
    for(let i=0;i<ids.length;i++){
      const id=ids[i];await writeFile(join(dataDir,'uploads',id),bytes);
      db.prepare("INSERT INTO items VALUES(?,?,?,'fixture.webm','video/webm',?,?,?,1,1)").run(id,shelf,'Synthetic video '+(i+1),bytes.length,a.user.id,Date.now());
    }
  }finally{db.close();}
  const playlist=(await post('/playlists',{title:'Synthetic queue'},a.token)).json().playlist;
  const set=await app.inject({method:'PUT',url:'/api/v1/playlists/'+playlist.id,headers:{authorization:'Bearer '+a.token},payload:{title:playlist.title,revision:playlist.revision,assetIds:ids}});
  assert.equal(set.statusCode,200,set.body);
  await app.listen({host:'127.0.0.1',port:0});
  vite=await createServer(mergeConfig(base,{configFile:false,cacheDir:join(dataDir,'vite'),
    server:{watch:null,hmr:false,host:'127.0.0.1',port:0,proxy:{'/api':'http://127.0.0.1:'+app.server.address().port}}}));
  await vite.listen();const origin='http://127.0.0.1:'+vite.httpServer.address().port;
  const override=process.env.MIREA_SYNTHETIC_BROWSER_MODULE;
  const runner=override?(await import(override)).default:null;
  browser=await chromium.launch(runner?{headless:true,executablePath:await runner.executablePath(),args:runner.args.filter(arg=>arg!=='--single-process')}:
    {headless:true,chromiumSandbox:true,...(process.env.MIREA_UI_BROWSER?{executablePath:process.env.MIREA_UI_BROWSER}:{})});
  const errors=[];
  async function newDevice(session,userAgent){
    const ctx=await browser.newContext({userAgent,serviceWorkers:'block'});
    await ctx.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
    await ctx.addInitScript(session=>sessionStorage.setItem('mirea.session:web',JSON.stringify({origin:'',remember:false,session})),session);
    const page=await ctx.newPage();page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(18000);
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    await page.locator('.card-open[data-open="'+ids[0]+'"]').waitFor();
    return page;
  }
  const sender=await newDevice(a,'Mozilla/5.0 (Windows NT 10.0) Chrome/140.0.0.0');
  const receiver=await newDevice(b,'Mozilla/5.0 (Linux; Android 15) Chrome/140.0.0.0');
  await sender.locator('#nav-playlists').click();
  await sender.getByText('Synthetic queue',{exact:true}).first().click();
  await sender.locator('.card-open[data-open="'+ids[0]+'"]').click();
  await sender.waitForFunction(()=>{const v=document.querySelector('.viewer-screen video');return v&&!v.paused&&v.readyState>=2;});
  await sender.locator('.viewer-screen video').evaluate(v=>{v.currentTime=12;});
  await sender.waitForFunction(()=>{const v=document.querySelector('.viewer-screen video');return !v.seeking&&v.currentTime>=12&&!v.paused;});
  const forward=async()=>{
    await sender.getByRole('button',{name:'再生先を切り替え'}).click();
    await sender.getByRole('button',{name:'Android ブラウザ',exact:true}).click();
    await receiver.getByRole('button',{name:'この端末で再生',exact:true}).waitFor();
  };
  await forward();
  await receiver.getByRole('button',{name:'受け取らない',exact:true}).click();
  await sender.getByText('引き継ぎできませんでした。元の端末ではそのまま再生できます。',{exact:true}).waitFor();
  assert.equal(await sender.locator('.viewer-screen video').evaluate(v=>v.paused),false);
  await forward();
  const blockedTicket=origin+'/api/v1/items/'+ids[0]+'/playback-ticket';
  await receiver.route(blockedTicket,route=>route.fulfill({status:403,contentType:'application/json',body:'{"error":"Synthetic ticket denial"}'}));
  await receiver.getByRole('button',{name:'この端末で再生',exact:true}).click();
  await sender.getByText('引き継ぎできませんでした。元の端末ではそのまま再生できます。',{exact:true}).waitFor();
  assert.equal(await sender.locator('.viewer-screen video').evaluate(v=>v.paused),false);
  await receiver.unroute(blockedTicket);
  await receiver.evaluate(()=>document.querySelector('.viewer-screen')?.close());
  await forward();
  assert.equal(await sender.locator('.viewer-screen video').evaluate(v=>v.paused),false);
  const acceptBaseline=await sender.locator('.viewer-screen video').evaluate(v=>v.currentTime);
  await receiver.getByRole('button',{name:'この端末で再生',exact:true}).click();
  await receiver.waitForFunction(()=>document.querySelector('.viewer-screen video')?.readyState>=2);
  const media=receiver.locator('.viewer-screen video');
  if(await media.evaluate(v=>v.paused))await receiver.locator('.player-play').click();
  await receiver.getByText('再生を引き継ぎました。',{exact:true}).waitFor();
  await sender.waitForFunction(()=>document.querySelector('.viewer-screen video')?.paused);
  assert.equal(await media.evaluate(v=>v.paused),false);
  assert.ok(Math.abs((await media.evaluate(v=>v.currentTime))-acceptBaseline)<5,'receiving position tracks the playing source, not saved-zero');
  await receiver.locator('.series-reader-nav select').locator('option').nth(1).waitFor({state:'attached'});
  assert.deepEqual(await receiver.locator('.series-reader-nav select option').evaluateAll(opts=>opts.map(o=>o.value)),ids);
  assert.deepEqual(errors,[],errors.join('\n'));
  console.log('PASS isolated full UI: two sessions, declines and denied media preserve source, success preserves position/queue and stops source only after receiver plays');
}finally{await browser?.close();await vite?.close();await app?.close();await rm(dataDir,{recursive:true,force:true});}
