import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,readFile,rm,stat,writeFile} from 'node:fs/promises';
import {isAbsolute,join} from 'node:path';
import {tmpdir} from 'node:os';
import {ffmpegPath} from './media.js';
import {probeAudio} from './audio-transcode.js';
import {openStationFile} from './radio.js';
import {MAX_BYTES,radioPlaylistId} from './radio-playlist.js';

const execute=promisify(execFile), digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const maxTrackDuration=6*60*1000;
const margin=300, fade=150;
export const inTrackMaxBytes=8*1024*1024;
const fileLimit=64*1024, maxApprovals=128;
export const radioFileStamp=value=>[value.dev,value.ino,value.size,value.mtimeNs,value.ctimeNs].join(':');
const hex=/^[0-9a-f]{64}$/;

// Exact canonical file + station opt-in. A chorus/intro label alone is
// not evidence that the vocals are absent.
export function parseInTrackApprovals(input){
  if(!input||input.version!==1||!Array.isArray(input.approvals)||input.approvals.length>maxApprovals||
     Object.keys(input).some(k=>!['version','approvals'].includes(k)))throw Error('Invalid in-track approvals');
  const approved=new Map();
  for(const row of input.approvals){
    if(!row||Object.keys(row).length!==6||
       typeof row.stationId!=='string'||!radioPlaylistId.test(row.stationId)||
       typeof row.assetId!=='string'||!radioPlaylistId.test(row.assetId)||
       typeof row.sha256!=='string'||!hex.test(row.sha256)||row.reviewedNoVocals!==true||
       !Number.isSafeInteger(row.startMs)||!Number.isSafeInteger(row.endMs)||
       row.startMs<1000||row.endMs>30000||row.endMs-row.startMs<1500||
       row.endMs-row.startMs>20000)throw Error('Invalid in-track window');
    const id=row.stationId+':'+row.assetId;
    if(approved.has(id))throw Error('Duplicate in-track approval');
    approved.set(id,{sha256:row.sha256,startMs:row.startMs,endMs:row.endMs});
  }
  return approved;
}

export function fitInTrackCue(window,trackMs,clipMs){
  if(!window||!Number.isSafeInteger(trackMs)||!Number.isSafeInteger(clipMs)||
     trackMs>maxTrackDuration||clipMs<700||clipMs>12000||
     window.endMs+margin>=trackMs||clipMs+2*margin>window.endMs-window.startMs)return null;
  const startMs=window.startMs+margin;
  return {startMs,endMs:startMs+clipMs};
}

export async function renderInTrack({music,voice,cue,durationMs,signal}){
  const root=await mkdtemp(join(tmpdir(),'mirea-intrack-'));
  try{
    const song=join(root,'source.m4a'),mc=join(root,'cue.m4a'),out=join(root,'mixed.m4a');
    await writeFile(song,music,{mode:0o600,flag:'wx'});await writeFile(mc,voice,{mode:0o600,flag:'wx'});
    const start=(cue.startMs-fade)/1000,full=cue.startMs/1000,finish=cue.endMs/1000,end=(cue.endMs+fade)/1000;
    const ramp=(fade/1000).toFixed(3);
    const gain="if(lt(t,"+start+"),1,if(lt(t,"+full+"),1-0.70*(t-"+start+")/"+ramp+",if(lt(t,"+finish+"),0.30,if(lt(t,"+end+"),0.30+0.70*(t-"+finish+")/"+ramp+",1))))";
    await execute(ffmpegPath(),['-hide_banner','-nostdin','-loglevel','error',
      '-protocol_whitelist','file,pipe','-format_whitelist','mov','-i',song,
      '-protocol_whitelist','file,pipe','-format_whitelist','mov','-i',mc,
      '-filter_complex_threads','1','-filter_complex',"[0:a]volume='"+gain+"':eval=frame[music];[1:a]volume=0.65,adelay="+cue.startMs+":all=1[voice];[music][voice]amix=inputs=2:duration=first:normalize=0[mix]",
      '-map','[mix]','-map_metadata','-1','-t',(durationMs/1000).toFixed(3),'-c:a','aac','-b:a','128k','-ar','48000','-ac','2','-movflags','+faststart',out],
      {timeout:22000,signal,windowsHide:true,maxBuffer:128*1024});
    const {duration,audio}=await probeAudio(out), size=(await stat(out)).size;
    if(audio.codec_name!=='aac'||Math.abs(Math.round(duration*1000)-durationMs)>65||size<16||size>inTrackMaxBytes)return null;
    return await readFile(out);
  }finally{await rm(root,{recursive:true,force:true}).catch(()=>{});}
}

export async function loadInTrackMixer(configPath,uploads){
  if(typeof configPath!=='string'||!isAbsolute(configPath))throw Error('In-track approvals path must be absolute');
  const props=await stat(configPath);
  if(!props.isFile()||props.size>fileLimit)throw Error('Invalid in-track approvals file');
  const rules=parseInTrackApprovals(JSON.parse(await readFile(configPath,'utf8')));
  const mixer=async(station,track,clip,signal)=>{
    const window=rules.get(station.id+':'+track.id),cue=fitInTrackCue(window,track.durationMs,clip.durationMs);
    if(!cue||track.size>inTrackMaxBytes||signal?.aborted)return null;
    const opened=await openStationFile(uploads,track.id,MAX_BYTES,true);
    try{
      if(opened.size!==track.size)return null;
      const first=radioFileStamp(await opened.file.stat({bigint:true}));
      const bytes=await opened.file.readFile();
      if(bytes.length!==track.size||digest(bytes)!==window.sha256||radioFileStamp(await opened.file.stat({bigint:true}))!==first)return null;
      const mixed=await renderInTrack({music:bytes,voice:clip.bytes,cue,durationMs:track.durationMs,signal});
      if(!mixed||signal?.aborted||radioFileStamp(await opened.file.stat({bigint:true}))!==first)return null;
      return {bytes:mixed,sourceStamp:first,startMs:cue.startMs,endMs:cue.endMs,credit:clip.credit};
    }finally{await opened.file.close();}
  };
  // A radio cycle attempts at most one native mix, and won't spend that
  // work on unreviewed tracks just to discover they're missing.
  mixer.approved=(station,track,clip)=>Boolean(fitInTrackCue(rules.get(station.id+':'+track.id),track.durationMs,clip.durationMs));
  return mixer;
}
