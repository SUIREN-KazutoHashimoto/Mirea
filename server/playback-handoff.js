import { randomUUID } from 'node:crypto';
import { isTimedMime } from './audio-types.js';
import { httpError } from './security.js';

const uuid = { type:'string', pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' };
const maxMs = 31 * 86400000;
const ms = { type:'integer', minimum:0, maximum:maxMs };
const idList = { type:'array', items:uuid, maxItems:200, uniqueItems:true };
const object = (properties, required=Object.keys(properties)) => ({type:'object',additionalProperties:false,properties,required});
const liveMs=15000, offerMs=45000, receiptMs=30000, maxClients=16, maxAccounts=2000;
const conflict = () => httpError(409,'引き継ぎの状態が変わりました。元の端末からやり直してください。');
const missing = () => httpError(404,'引き継ぎが見つかりません。');

export function registerPlaybackHandoff(app,{db,authenticate,findItem,publicItem,options}) {
  const now=options.playbackHandoffNow??Date.now;
  const accounts=new Map();
  const privateShelf=db.prepare('SELECT private FROM shelves WHERE id=?');
  const session=db.prepare('SELECT 1 FROM sessions WHERE id=? AND user_id=? AND expires_at>?');
  // No private shelf tokens or playback tickets are copied to another browser.
  function playable(req,id) {
    const item=findItem(id,req.user.id);
    if(!isTimedMime(item.mime_type)||privateShelf.get(item.shelf_id)?.private)throw missing();
    return item;
  }
  function clean(user,group,time) {
    for(const [id,d] of group.devices)if(time-d.seen>liveMs)group.devices.delete(id);
    for(const [id,o] of group.offers)if(o.expiresAt<=time)group.offers.delete(id);
    if(!group.devices.size&&!group.offers.size)accounts.delete(user);
  }
  const timer=setInterval(()=>{const t=now(); for(const [user,group] of accounts)clean(user,group,t);},liveMs);
  timer.unref();app.addHook('onClose',async()=>{clearInterval(timer);accounts.clear();});
  function groupFor(req,create=false) {
    const user=req.user.id,t=now();let group=accounts.get(user);
    if(group)clean(user,group,t);
    group=accounts.get(user);
    if(!group&&create){
      if(accounts.size>=maxAccounts)throw httpError(503,'現在は端末を追加できません。');
      group={devices:new Map(),offers:new Map()};accounts.set(user,group);
    }
    if(!group)throw missing();
    return group;
  }
  function device(req,group,id,allowMissing=false) {
    const d=group.devices.get(id);
    if(!d&&allowMissing)return null;
    if(!d||d.sessionId!==req.session.id)throw missing();
    return d;
  }
  function active(group,id,user) {
    const d=group.devices.get(id);
    return d&&session.get(d.sessionId,user,now())?d:null;
  }
  const auth={onRequest:async req=>authenticate(req),bodyLimit:24000,
    config:{rateLimit:options.rateLimit===false?false:{hook:'preHandler',max:300,timeWindow:'1 minute',keyGenerator:req=>req.user.id}}};
  const schema=body=>({...auth,schema:{body}});
  const state=object({assetId:uuid,playId:uuid,positionMs:ms,durationMs:{...ms,minimum:1},rate:{type:'number',minimum:.25,maximum:2}});
  const named={clientId:uuid,offerId:uuid};

  app.post('/api/v1/playback-handoff/pulse',schema(object({clientId:uuid,name:{type:'string',minLength:1,maxLength:48},playing:{anyOf:[state,{type:'null'}]}})),req=>{
    const {clientId,name,playing}=req.body,group=groupFor(req,true),t=now();
    const existing=device(req,group,clientId,true);
    if(!existing&&group.devices.size>=maxClients)throw httpError(429,'接続中の端末が多すぎます。');
    let valid=playing;
    if(valid){
      try{playable(req,valid.assetId);if(valid.positionMs>=valid.durationMs)valid=null;}catch{valid=null;}
    }
    group.devices.set(clientId,{sessionId:req.session.id,name:name.trim().replace(/[\u0000-\u001f\u007f]/g,'')||'ブラウザ',playing:valid,seen:t});
    const devices=[...group.devices.entries()].filter(([id,d])=>id!==clientId&&!d.playing&&active(group,id,req.user.id)).map(([id,d])=>({id,name:d.name}));
    const receipts=[], offers=[];
    for(const o of group.offers.values()){
      if(o.from===clientId&&o.fromSession===req.session.id)receipts.push({id:o.id,status:o.status,playId:o.playId});
      if(o.to===clientId&&o.toSession===req.session.id&&o.status==='offered'&&active(group,o.from,req.user.id)?.playing?.playId===o.playId){
        offers.push({id:o.id,name:group.devices.get(o.from).name});
      }
    }
    return {devices,offers,receipts};
  });
  app.post('/api/v1/playback-handoff/send',schema(object({clientId:uuid,to:uuid,playId:uuid,queue:idList,continuous:{type:'boolean'},repeat:{enum:['off','one','series']}})),req=>{
    const {clientId,to,playId,queue,continuous,repeat}=req.body,group=groupFor(req),source=device(req,group,clientId),target=active(group,to,req.user.id);
    if(to===clientId||!target||target.playing||source.playing?.playId!==playId)throw conflict();
    if([...group.offers.values()].some(o=>['offered','claimed'].includes(o.status)&&[o.from,o.to].some(id=>[clientId,to].includes(id))))throw conflict();
    if(group.offers.size>=maxClients)throw conflict();
    const assetId=source.playing.assetId;
    if(!queue.includes(assetId))throw conflict();
    for(const id of queue)playable(req,id);
    const id=randomUUID();
    group.offers.set(id,{id,from:clientId,to,fromSession:req.session.id,toSession:target.sessionId,playId,assetId,queue,continuous,repeat,status:'offered',expiresAt:now()+offerMs});
    return {id};
  });
  function match(req,role) {
    const group=groupFor(req),{offerId,clientId}=req.body,o=group.offers.get(offerId);
    if(!o||o[role]!==clientId||o[role+'Session']!==req.session.id)throw missing();
    device(req,group,clientId);return {group,o};
  }
  app.post('/api/v1/playback-handoff/queue',schema(object({ids:idList})),req=>{
    const items=[];
    for(const id of req.body.ids){
      try{items.push(publicItem(playable(req,id)));}catch(error){if(error.statusCode!==404)throw error;}
    }
    return {items};
  });
  app.post('/api/v1/playback-handoff/claim',schema(object(named)),req=>{
    const {group,o}=match(req,'to');
    if(!['offered','claimed'].includes(o.status))throw conflict();
    const source=active(group,o.from,req.user.id);
    if(source?.playing?.playId!==o.playId||source.playing.assetId!==o.assetId||group.devices.get(o.to)?.playing)throw conflict();
    const items=o.queue.map(id=>publicItem(playable(req,id)));
    const snapshot=source.playing;
    const positionMs=Math.min(snapshot.durationMs-1,snapshot.positionMs+Math.max(0,Math.min(5000,now()-source.seen))*snapshot.rate);
    o.status='claimed';
    return {item:items.find(i=>i.id===o.assetId),queue:items,positionMs:Math.round(positionMs),rate:snapshot.rate,continuous:o.continuous,repeat:o.repeat};
  });
  app.post('/api/v1/playback-handoff/finish',schema(object({...named,started:{type:'boolean'}})),req=>{
    const {group,o}=match(req,'to');
    if(o.status==='completed'&&req.body.started)return {status:o.status};
    if(!['offered','claimed'].includes(o.status))throw conflict();
    if(req.body.started){
      if(o.status!=='claimed'||active(group,o.from,req.user.id)?.playing?.playId!==o.playId)throw conflict();
      for(const id of o.queue)playable(req,id);
      o.status='completed';
    }else o.status='declined';
    o.expiresAt=now()+receiptMs;
    return {status:o.status};
  });
}
