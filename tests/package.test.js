import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {packageServer} from '../scripts/package-server.mjs';
import {verifyServerArchive} from '../scripts/verify-server-archive.mjs';

test('server release package records its exact commit and includes only the fixed safe allowlist',async t=>{
  const folder=await mkdtemp(join(tmpdir(),'mirea-package-')),source=join(folder,'source'),output=join(folder,'output');
  t.after(()=>rm(folder,{recursive:true,force:true}));await mkdir(source);
  for(const path of ['server','dist','docs','scripts','patches','third-party','data','node_modules','.local']){await mkdir(join(source,path));await writeFile(join(source,path,'test.txt'),path);}
  for(const path of ['pnpm-lock.yaml','pnpm-workspace.yaml','.npmrc','.env.example','LICENSE','README.md','RELEASE.md','.env'])await writeFile(join(source,path),path);
  for(const name of ['third-party-notices.json','third-party-notices.txt','third-party-notices.html'])await writeFile(join(source,'dist',name),'synthetic third-party notices');
  await mkdir(join(source,'ai','bin'),{recursive:true});await writeFile(join(source,'ai','bin','private-model.gguf'),'DO NOT SHIP');
  for(const file of ['music.py','neighborhood.py','chorus_refinement.py','collect-notices.py','music-requirements.txt','runtime-versions.json','executor.c','README.md'])await writeFile(join(source,'ai',file),'synthetic AI code');
  await writeFile(join(source,'package.json'),JSON.stringify({name:'mirea',version:'0.1.0-beta'}));
  const commit='a'.repeat(40),result=await packageServer({projectRoot:source,outputDirectory:output,commit});
  assert.equal(result.sha256,createHash('sha256').update(await readFile(result.archive)).digest('hex'));
  assert.equal((await verifyServerArchive(result.archive,'mirea-0.1.0beta-server')).safe,true,'actual package is accepted by the update agent verifier');
  const listing=execFileSync(process.platform==='win32'?join(process.env.SystemRoot,'System32','tar.exe'):'tar',['-tzf',result.archive],{encoding:'utf8',windowsHide:true});
  assert.match(listing,/release-manifest.json/);assert.match(listing,/dist\/test.txt/);assert.match(listing,/patches\/test.txt/);assert.match(listing,/third-party\/test.txt/);
  assert.doesNotMatch(listing,/\/(?:data|node_modules|\.local|bin)\//);assert.match(listing,/ai\/music.py/);assert.match(listing,/ai\/chorus_refinement\.py/);assert.doesNotMatch(listing,/private-model/);assert.doesNotMatch(listing,/\/\.env\r?\n/);
  await assert.rejects(packageServer({projectRoot:source,outputDirectory:output,commit}),/already exists/);
  await assert.rejects(packageServer({projectRoot:source,outputDirectory:output,commit:'main'}),/full release commit/);
  await rm(join(source,'dist','third-party-notices.json'));await assert.rejects(packageServer({projectRoot:source,outputDirectory:join(folder,'incomplete'),commit}),/Build third-party notices/);
});
