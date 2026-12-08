const requestTimeout=5000;
const feature='/playback-handoff/';
const wait=(ms)=>new Promise(resolve=>setTimeout(resolve,ms));

export function deviceLabel({platform='',ua=''}={}){
  if(/Quest|OculusBrowser/i.test(ua))return 'Quest Browser';
  if(/iPhone|iPod/i.test(ua))return 'iPhone ブラウザ';
  if(/iPad/i.test(ua)||platform==='MacIntel'&&/Mobile/i.test(ua))return 'iPad ブラウザ';
  if(/Android/i.test(ua))return 'Android ブラウザ';
  if(/Windows/i.test(ua))return 'Windows ブラウザ';
  if(/Mac/i.test(ua))return 'Mac ブラウザ';
  return 'ブラウザ';
}

export function handoffContext(items,currentId,queueId){
  const currentIndex=items.findIndex(item=>item.id===currentId);
  if(currentIndex<0)throw new Error('この作品は引き継ぎキューから外れています。');
  return {series:{id:queueId,title:'引き継いだ再生キュー'},currentIndex,
    items:items.map((item,i)=>({...item,series:{label:String(i+1)}}))};
}

// A play() request or loading metadata isn't proof of playback. Wait until
// the receiver's media clock has actually played from the requested position.
export function waitForHandoffPlayback(media,positionMs,{signal,timeoutMs=18500}={}){
  return new Promise((resolve,reject)=>{
    if(signal?.aborted)return reject(signal.reason);
    let since=null,settled=false;
    const t=setTimeout(()=>fail(new Error('受け側で再生を開始できませんでした。')),timeoutMs);
    const aborted=()=>fail(signal.reason);
    const errored=()=>fail(new Error('受け側で作品を再生できませんでした。'));
    const reset=()=>{since=null;};
    function dispose(){
      clearTimeout(t);signal?.removeEventListener('abort',aborted);
      media.removeEventListener('timeupdate',tick);media.removeEventListener('error',errored);
      media.removeEventListener('pause',reset);media.removeEventListener('seeking',reset);
    }
    function fail(error){if(settled)return;settled=true;dispose();reject(error);}
    function tick(){
      if(media.paused||media.ended||media.seeking||media.readyState<2)return;
      const current=media.currentTime*1000;
      if(!Number.isFinite(current)||current<Math.max(0,positionMs-450)||current>positionMs+4500){since=null;return;}
      if(since===null){since=current;return;}
      if(current-since>=90){settled=true;dispose();resolve();}
    }
    signal?.addEventListener('abort',aborted,{once:true});
    media.addEventListener('timeupdate',tick);media.addEventListener('error',errored);
    media.addEventListener('pause',reset);media.addEventListener('seeking',reset);
  });
}

export function createPlaybackHandoff({api,dialog,toast,open,captureContext,eligible,name=()=>deviceLabel({platform:navigator.platform,ua:navigator.userAgent})}){
  const clientId=crypto.randomUUID();
  let source=null,receive=null,reply=null,region=null,lastTimer,pendingPulse,disposed=false;
  let sent=null;
  const call=(route,body,timeout=requestTimeout)=>api(feature+route,{method:'POST',body:{clientId,...body},diagnostics:false,signal:AbortSignal.timeout(timeout)});
  function snapshot(){
    if(!source?.current())return null;
    const {media,item,playId}=source;
    if(media.paused||media.ended||media.seeking||media.readyState<2||!Number.isFinite(media.duration)||!Number.isFinite(media.currentTime))return null;
    const durationMs=Math.min(2678400000,Math.round(media.duration*1000)),positionMs=Math.max(0,Math.round(media.currentTime*1000));
    if(durationMs<1||positionMs>=durationMs)return null;
    return {assetId:item.id,playId,positionMs,durationMs,rate:Math.max(.25,Math.min(2,media.playbackRate||1))};
  }
  function draw(){
    if(!region?.isConnected)return;
    // Initial design advertises foreground web clients only; the app
    // cannot wake an unopened browser or claim an Android native session.
    const offer=reply?.offers?.[0];
    if(region.dataset.offer!==String(offer?.id??'')||region.hidden===Boolean(offer)){
      region.hidden=!offer;
      region.dataset.offer=offer?.id??'';
      region.querySelector('p').textContent=offer?offer.name+' から再生の引き継ぎが届いています。':'';
    }
    for(const action of region.querySelectorAll('button'))action.disabled=Boolean(receive);
  }
  async function pulse(){
    if(disposed||!eligible())return null;
    if(pendingPulse)return pendingPulse;
    pendingPulse=(async()=>{
      try{
        const fresh=await call('pulse',{name:name(),playing:snapshot()});
        if(disposed||!eligible())return null;
        reply=fresh;
        if(sent){
          const receipt=fresh.receipts.find(r=>r.id===sent.id);
          if(receipt?.status==='completed'){
            if(source===sent.source&&source.current()&&source.playId===receipt.playId&&!source.media.paused){
              source.media.pause();
              toast('別の端末に再生を引き継ぎました。');
            }
            sent=null;
          }else if(receipt?.status==='declined'||Date.now()>sent.until){
            toast('引き継ぎできませんでした。元の端末ではそのまま再生できます。');
            sent=null;
          }
        }
        draw();return fresh;
      }catch{return null;}
      finally{pendingPulse=null;}
    })();
    return pendingPulse;
  }
  async function pickDevice(state){
    if(source!==state||!snapshot()){toast('再生を開始してから端末を選んでください。');return;}
    const node=dialog('再生先の端末','<div class="modal-body"><p role="status">接続中の端末を探しています…</p><div class="handoff-device-list"></div><button class="button secondary" type="button">再読み込み</button></div>');
    const status=node.querySelector('p'),list=node.querySelector('.handoff-device-list');
    const update=async()=>{
      if(!node.open)return;
      const fresh=await pulse();
      if(!node.open)return;
      list.replaceChildren();
      status.textContent=!fresh?'サーバーに接続できません。':fresh.devices.length?'同じアカウントでMireaを開いている端末を選んでください。':'ほかの端末でMireaを開き、再生を止めてから再読み込みしてください。';
      for(const [index,d] of (fresh?.devices??[]).entries()){
        const button=document.createElement('button');
        button.type='button';button.className='button secondary';
        button.textContent=d.name+(fresh.devices.filter(other=>other.name===d.name).length>1?' '+(index+1):'');
        button.onclick=async()=>{
          if(!node.open||source!==state||!snapshot())return;
          for(const b of list.querySelectorAll('button'))b.disabled=true;
          try{
            const queue=await state.queue();
            if(source!==state||!snapshot()||!node.open)throw new Error('再生中の作品が変わりました。');
            await pulse();
            if(disposed||!eligible()||source!==state||!snapshot()||!node.open)throw new Error('再生中の作品が変わりました。');
            const {id}=await call('send',{to:d.id,playId:state.playId,...queue});
            if(disposed)return;
            sent={id,source:state,until:Date.now()+47000};
            node.close();
            toast('受け側で「この端末で再生」を押してください。');
          }catch(error){if(!node.open)return;status.textContent=error.message;for(const b of list.querySelectorAll('button'))b.disabled=false;}
        };
        list.append(button);
      }
    };
    node.querySelector('.modal-body > button').onclick=update;
    await update();
  }
  async function answer(started){
    const offer=reply?.offers?.[0];
    if(!offer||receive||!eligible())return;
    const abort=new AbortController();receive=abort;draw();
    let media=null,notifyStarted=false;
    try{
      if(!started){await call('finish',{offerId:offer.id,started:false});return;}
      if(snapshot())throw new Error('この端末の再生を止めてから引き継いでください。');
      const payload=await call('claim',{offerId:offer.id});
      if(!eligible()||snapshot())throw new Error('端末の再生状態が変わりました。');
      media=await open(payload,offer.id,abort.signal);
      if(!media)throw new Error('この端末で作品を開けませんでした。');
      const played=waitForHandoffPlayback(media,payload.positionMs,{signal:abort.signal});
      // If browser policy blocks autoplay, the now-visible player still
      // accepts a second, explicit Play tap while this receipt is pending.
      media.play().catch(()=>toast('プレーヤーの再生ボタンを押すと引き継げます。'));
      await played;
      if(!eligible()||source?.media!==media||media.paused)throw new Error('受け側の再生を確認できませんでした。');
      notifyStarted=true;
      for(let i=0;i<3;i++){
        try{await call('finish',{offerId:offer.id,started:true});toast('再生を引き継ぎました。');break;}
        catch(error){if(error.status||i===2)throw error;await wait(500);}
      }
    }catch(error){
      // A definitive refusal means the source will keep playing. A lost
      // response is ambiguous: keep the now-playing receiver, not both stopped.
      if(media&&(!notifyStarted||[404,409].includes(error.status)))media.pause();
      if(!disposed&&eligible()){
        if(!notifyStarted)await call('finish',{offerId:offer.id,started:false}).catch(()=>{});
        toast(notifyStarted&&!error.status?'再生中ですが、元の端末の停止を確認できませんでした。':(error.message||'再生を引き継げませんでした。'));
      }
    }finally{receive=null;if(!disposed){reply=null;draw();void pulse();}}
  }
  function mount(container){
    region?.remove();
    region=document.createElement('section');region.className='handoff-incoming offline-notice';region.hidden=true;
    region.innerHTML='<p role="status"></p><button class="button primary" type="button">この端末で再生</button> <button class="button secondary" type="button">受け取らない</button>';
    const [accept,decline]=region.querySelectorAll('button');accept.onclick=()=>answer(true);decline.onclick=()=>answer(false);
    container.prepend(region);draw();void pulse();
  }
  function bind({media,item,tools,current,queue=captureContext}){
    if(disposed||!eligible())return ()=>{};
    const state={media,item,current,queue,playId:crypto.randomUUID()};
    source=state;
    const button=document.createElement('button');button.type='button';button.className='button secondary playback-handoff-button';button.textContent='再生先を切り替え';
    button.onclick=()=>pickDevice(state);
    const refresh=()=>{button.disabled=!snapshot()||Boolean(receive);void pulse();};
    const events=['playing','pause','ended','seeked','ratechange'];
    for(const event of events)media.addEventListener(event,refresh);
    const seek=()=>{state.playId=crypto.randomUUID();button.disabled=true;};
    const pause=()=>{state.playId=crypto.randomUUID();};
    media.addEventListener('pause',pause);
    media.addEventListener('seeking',seek);
    tools.append(button);refresh();
    return ()=>{
      if(source===state)source=null;
      button.remove();for(const event of events)media.removeEventListener(event,refresh);
      media.removeEventListener('seeking',seek);media.removeEventListener('pause',pause);void pulse();
    };
  }
  lastTimer=setInterval(()=>{if(!document.hidden||snapshot())void pulse();},3500);
  const visible=()=>{if(!document.hidden)void pulse();};
  document.addEventListener('visibilitychange',visible);
  return {mount,bind,dispose(){disposed=true;receive?.abort();clearInterval(lastTimer);region?.remove();source=null;document.removeEventListener('visibilitychange',visible);}};
}
