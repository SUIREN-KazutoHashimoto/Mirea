import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { vrLayerOptions } from '../web/src/quest-video.js';
const { chromium } = await import(process.env.MIREA_PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.MIREA_PLAYWRIGHT_MODULE).href : 'playwright');
const fixture = await readFile(process.env.MIREA_QUEST_FIXTURE);
const html = `<!doctype html><link rel="stylesheet" href="/src/style.css">
<link rel="stylesheet" href="/src/player-improvements.css"><main></main>
<script type="module">
import {mountVideoPlayer} from '/src/video-player.js';
window.player = mountVideoPlayer(document.querySelector('main'), {title:'Synthetic video'});
window.player.video.src='/fixture.mp4';
</script>`;
const server = createServer(async (req,res) => {
  try {
    if(req.url === '/') {res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html);return;}
    if(req.url === '/fixture.mp4'){res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':fixture.length}).end(fixture);return;}
    if(/^\/src\/[a-z0-9-]+\.(js|css)$/.test(req.url)){
      const body=await readFile(new URL('../web'+req.url,import.meta.url));
      res.writeHead(200,{'Content-Type':req.url.endsWith('.js')?'text/javascript':'text/css'}).end(body);return;
    }
    res.writeHead(404).end();
  } catch {res.writeHead(404).end();}
});
const modeInfo = [
  ['180-mono',Math.PI,'mono'],['180-sbs',Math.PI,'stereo-left-right'],
  ['180-tb',Math.PI,'stereo-top-bottom'],['360-mono',2*Math.PI,'mono'],
  ['360-sbs',2*Math.PI,'stereo-left-right'],['360-tb',2*Math.PI,'stereo-top-bottom']
];
for (const [mode,angle,layout] of modeInfo) {
  const value = vrLayerOptions(mode,'space');
  assert.equal(value.space,'space');assert.equal(value.layout,layout);
  assert.equal(value.centralHorizontalAngle,angle);
  assert.equal(value.upperVerticalAngle,Math.PI/2);assert.equal(value.lowerVerticalAngle,-Math.PI/2);
}
assert.throws(()=>vrLayerOptions('constructor',null),RangeError);
server.listen(0,'127.0.0.1');await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port;
let browser;
try {
  browser = await chromium.launch({headless:true,
    ...(process.env.MIREA_QA_CHROME ? {executablePath:process.env.MIREA_QA_CHROME} : {})});
  const desktop = await browser.newPage();
  await desktop.goto(url);
  await desktop.waitForFunction(()=>window.player?.video.videoWidth>0);
  assert.equal(await desktop.getByRole('button',{name:'VRで見る'}).count(),0);
  await desktop.locator('.player-play').click();
  await desktop.waitForFunction(()=>window.player.video.currentTime>0);
  await desktop.close();
  const page = await browser.newPage();
  await page.addInitScript(()=>{
    class XR extends EventTarget {
      async isSessionSupported(mode){return mode==='immersive-vr';}
      requestSession(mode,options){
        window.recorded = {mode,required:options.requiredFeatures,activation:navigator.userActivation.isActive};
        if(window.failStart) return Promise.reject(new Error('denied'));
        if(window.delayedStart) return new Promise(resolve=>window.finishStart=()=>resolve(window.newSession()));
        return Promise.resolve(window.newSession());
      }
    }
    window.newSession=()=>{
      const s=new EventTarget();
      s.requestReferenceSpace=async mode=>({mode});
      s.updateRenderState=value=>window.appliedLayers=value.layers;
      s.requestAnimationFrame=()=>1;
      s.end=async()=>{s.ended=true;s.dispatchEvent(new Event('end'));};
      return window.session=s;
    };
    Object.defineProperty(navigator,'xr',{value:new XR(),configurable:true});
    window.XRMediaBinding=class {
      createEquirectLayer(video,options){return {video,options};}
    };
  });
  await page.goto(url);
  const start = page.getByRole('button',{name:'VRで見る'});
  const selector = page.getByLabel('VR形式');
  await start.waitFor();
  assert.equal(await start.isDisabled(),true);
  for (const [mode,angle,layout] of modeInfo) {
    await selector.selectOption(mode);
    await start.click();
    await page.waitForFunction(()=>window.appliedLayers?.[0]);
    const layer=await page.evaluate(()=>({
      same:window.appliedLayers[0].video===window.player.video,
      url:window.player.video.currentSrc,
      recorded:window.recorded,
      angle:window.appliedLayers[0].options.centralHorizontalAngle,
      layout:window.appliedLayers[0].options.layout,
      space:window.appliedLayers[0].options.space.mode,
    }));
    assert.deepEqual(layer,{same:true,url:url+'/fixture.mp4',
      recorded:{mode:'immersive-vr',required:['layers'],activation:true},angle,layout,space:'local'});
    assert.equal(await start.isDisabled(),true);
    await page.waitForFunction(()=>!window.player.video.paused);
    await page.evaluate(()=>window.session.dispatchEvent(new Event('select')));
    await page.waitForFunction(()=>window.player.video.paused);
    await page.evaluate(async()=>{await window.session.end();window.appliedLayers=[];});
    assert.equal(await start.isDisabled(),false);
  }
  await page.evaluate(()=>window.failStart=true);
  await start.click();
  await page.getByText('VRを開始できません。通常の再生は引き続き使えます。').waitFor();
  await page.locator('.player-play').click();
  await page.waitForFunction(()=>!window.player.video.paused);
  await page.evaluate(()=>{window.failStart=false;window.delayedStart=true;});
  await start.click();
  await page.evaluate(()=>{window.player.dispose();window.finishStart();});
  await page.waitForFunction(()=>window.session?.ended===true);
  assert.equal(await start.count(),0);
  console.log('PASS: actual 2D video + six mocked XR layouts, same stream, activation, pause, exit, fallback, disposal race');
} finally {
  if(browser) await browser.close();
  server.close();
}
