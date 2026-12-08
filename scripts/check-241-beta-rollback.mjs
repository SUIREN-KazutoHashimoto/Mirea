import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {randomUUID,createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {createApp as createNew} from '../server/app.js';
import {openRecoveryStore,readManifest,restoreRecoveryPoint} from '../server/recovery-store.js';
import {makePdf} from '../tests/fixtures.js';
import {setTimeout as wait} from 'node:timers/promises';

const oldRoot=resolve(process.argv[2]??'../mirea-rollback-2.4.1');
assert.equal(JSON.parse(await readFile(join(oldRoot,'package.json'))).version,'2.4.1-beta');
const {createApp:createOld}=await import(pathToFileURL(join(oldRoot,'server/app.js')));
const clock=Date.now,temp=await mkdtemp(join(tmpdir(),'mirea-241-rollback-'));
const asset=randomUUID(),mime='application/pdf',mediaBytes=makePdf(3);
const sha=b=>createHash('sha256').update(b).digest('hex');
const route=(app,method,path,user,payload)=>app.inject({method,url:'/api'+path,headers:user?{authorization:'Bearer '+user.token}:{},payload});
let before,after,back,synDb;
try{
  const results=[];
  for(const separate of [false,true]){
    const root=join(temp,separate?'separate':'combined');
    const dataDir=join(root,'data'), mediaDir=separate?join(root,'media'):dataDir, recoveryDirectory=join(root,'points');
    for(const dir of new Set([dataDir,mediaDir,recoveryDirectory]))await mkdir(dir,{recursive:true});
    const admins=[];
    const opts={dataDir,mediaDir,recoveryDirectory,serverAdminUserIds:admins,rateLimit:false,allowRegistration:true,recoveryTickMs:80};
    before=await createOld(opts);
    const account=await route(before,'POST','/v1/auth/register',null,{name:'Synthetic reader',email:'reader@example.test',password:'fixture-secret-not-used-outside-tests'});
    assert.equal(account.statusCode,201);const user=account.json();
    admins.push(user.user.id);
    const shelf=(await route(before,'POST','/v1/shelves',user,{name:'Synthetic shelf'})).json().id;
    synDb=new DatabaseSync(join(dataDir,'mirea.sqlite'));
    synDb.prepare('INSERT INTO items(id,shelf_id,title,filename,mime_type,size,uploaded_by,created_at,page_count) VALUES(?,?,?,?,?,?,?,?,?)').run(asset,shelf,'Synthetic book','fixture.pdf',mime,mediaBytes.length,user.user.id,clock(),3);
    synDb.close();synDb=null;
    await writeFile(join(mediaDir,'uploads',asset),mediaBytes);
    const saved=await route(before,'PUT','/v1/items/'+asset+'/progress',user,{revision:0,updateId:randomUUID(),page:2});
    assert.equal(saved.statusCode,200,saved.body);
    await before.close();before=null;
    const key=await readFile(join(dataDir,'keys','download-master.key'));
    const storageId=JSON.parse(await readFile(join(dataDir,'storage-layout.json'),'utf8')).id;
    const store=await openRecoveryStore({dataDir,mediaDir,directory:recoveryDirectory,storageId});
    synDb=new DatabaseSync(join(dataDir,'mirea.sqlite'),{readOnly:true});
    const full=await store.capture({db:synDb,scope:'full',reason:'manual',version:'2.4.1-beta',reserveMiB:0});
    synDb.close();synDb=null;
    await store.verify(full.id);
    after=await createNew(opts);
    assert.equal((await route(after,'GET','/health')).json().version,'3.0.0-beta');
    assert.equal((await route(after,'GET','/v1/items/'+asset+'/progress',user)).json().progress.page,2);
    assert.equal(sha(await readFile(join(mediaDir,'uploads',asset))),sha(mediaBytes));
    assert.deepEqual(await readFile(join(dataDir,'keys','download-master.key')),key);
    const points=await store.list();
    assert.ok(points.some(p=>p.reason==='pre-upgrade'&&p.previousVersion==='2.4.1-beta'),'pre-upgrade checkpoint has old version');
    // Advance only the clock in this isolated process; the normal scheduling
    // code must write a verified fresh automatic recovery point.
    Date.now=()=>clock()+360000;
    let scheduled;
    for(let n=0;n<80&&!scheduled;n++){
      // Use a fresh reader. The rehearsal-owned store has a separate 30s
      // listing cache, so it cannot observe the running server's write promptly.
      const reader=await openRecoveryStore({dataDir,mediaDir,directory:recoveryDirectory,storageId});
      scheduled=(await reader.list()).find(p=>p.reason==='scheduled');
      if(!scheduled)await wait(100);
    }
    const scheduleStatus=JSON.parse(await readFile(join(recoveryDirectory,'status.json'),'utf8').catch(error=>{if(error.code==='ENOENT')return '{}';throw error;}));
    assert.ok(scheduled,'scheduled backup completed rather than flattening growth by pausing: '+(scheduleStatus.lastError?.code??'no failure recorded'));
    const manifest=await readManifest(recoveryDirectory,scheduled.id);
    assert.equal(manifest.scope,'database');
    assert.ok(!manifest.files.some(f=>f.name.startsWith('media/uploads/')||f.name.startsWith('data/uploads/')));
    await store.verify(scheduled.id);
    assert.ok(scheduled.bytes<=16*1024**3,'logical automatic budget');
    Date.now=clock;
    await after.close();after=null;
    await assert.rejects(createOld(opts),{code:'RECOVERY_DOWNGRADE_BLOCKED'});
    const dest=join(root,'restored');
    await restoreRecoveryPoint({directory:recoveryDirectory,id:full.id,destination:dest});
    const oldData=join(dest,'data'),oldMedia=separate?join(dest,'media'):oldData;
    back=await createOld({...opts,dataDir:oldData,mediaDir:oldMedia,recoveryDirectory:undefined});
    assert.equal((await route(back,'GET','/health')).json().version,'2.4.1-beta');
    assert.equal((await route(back,'GET','/v1/items/'+asset+'/progress',user)).json().progress.page,2);
    assert.equal(sha(await readFile(join(oldMedia,'uploads',asset))),sha(mediaBytes));
    assert.deepEqual(await readFile(join(oldData,'keys','download-master.key')),key);
    await back.close();back=null;
    results.push({layout:separate?'separate':'combined',scheduledBytes:scheduled.bytes,verified:true});
  }
  console.log(JSON.stringify({old:'2.4.1-beta exact source checkout only',candidate:'3.0.0-beta',results},null,2));
}finally{Date.now=clock;synDb?.close();await back?.close();await after?.close();await before?.close();await rm(temp,{recursive:true,force:true});}
