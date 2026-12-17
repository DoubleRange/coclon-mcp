// The optional CLI runs on the owner's machine. Planning sends no local files,
// paths or hashes. The only local state is a baseline of file fingerprints.
import {createHash,randomUUID} from 'node:crypto';
import {lstat,readFile,writeFile,mkdir,readdir,rename,unlink,realpath} from 'node:fs/promises';
import {join,basename,resolve,dirname} from 'node:path';
import {excludedSkillPath,containsSecret} from './skill-policy.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
const fail=message=>{throw Error('COCLON '+message);};
const safeStat=async path=>{try{return await lstat(path);}catch(e){if(e.code==='ENOENT')return null;throw e;}};
const key=s=>s.normalize('NFC').toLowerCase();
const MB=1024*1024;
async function checkDir(dir){
 const info=await safeStat(dir);
 if(!info||info.isSymbolicLink()||!info.isDirectory())fail('请选择真实技能目录，不跟随链接');
 return realpath(dir);
}
async function inspect(root){
 const items=new Map(),skipped=[],seen=new Set();
 let size=0,count=0;
 async function walk(folder){
  if(folder.split('/').length>32)fail('目录层级过深');
  for(const file of (await readdir(join(root,folder),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
   if(++count>3072)fail('目录过大，请单独选择技能');
   const path=folder?folder+'/'+file.name:file.name;
   if(seen.has(key(path)))fail('大小写或文件名冲突');
   seen.add(key(path));
   if(excludedSkillPath(path)||file.isSymbolicLink()){skipped.push(path);continue;}
   if(file.isDirectory()){
    if(await safeStat(join(root,path,'SKILL.md')))fail('嵌套技能请分别同步');
    await walk(path);continue;
   }
   const info=await lstat(join(root,path));
   if(!info.isFile()||info.nlink!==1){skipped.push(path);continue;}
   if(info.size>2*MB||(size+=info.size)>12*MB)fail('单文件上限 2 MB，单项技能上限 12 MB');
   const bytes=await readFile(join(root,path));
   if(containsSecret(bytes)){skipped.push(path);continue;}
   items.set(path,hash(bytes));
  }
 }
 await walk('');
 return {items,skipped};
}
async function baseline(file){
 try{return JSON.parse(await readFile(file,'utf8'));}
 catch(e){if(e.code==='ENOENT')return {};fail('本地同步记录无法读取，已停下');}
}
async function store(file,data){
 await mkdir(dirname(file),{recursive:true,mode:0o700});
 const temp=file+'.'+randomUUID();
 await writeFile(temp,JSON.stringify(data),{flag:'wx',mode:0o600});
 await rename(temp,file);
}
async function destination(dir,path,create=false){
 if(excludedSkillPath(path)||await checkDir(dir)!==dir)fail('目标路径不可用');
 let current=dir;
 for(const name of path.split('/').slice(0,-1)){
  current=join(current,name);
  if(!await safeStat(current)){
   if(!create)return null;
   await mkdir(current,{mode:0o700});
  }
  if(await checkDir(current)!==current)fail('不写入链接目录');
 }
 const target=join(dir,path),stat=await safeStat(target);
 if(stat&&(!stat.isFile()||stat.nlink!==1))fail('目标文件不是独立的常规文件');
 return {target,stat};
}
async function verifyLocal(dir,path,expected,create=false){
 const dest=await destination(dir,path,create);
 const bytes=dest?.stat?await readFile(dest.target):null;
 if((bytes&&hash(bytes))!==(expected||null))fail('本地文件已变化，请重新比较');
 return {...dest,bytes};
}
async function install(dir,path,bytes,expected){
 const {target,stat}=await verifyLocal(dir,path,expected,true);
 if(!stat){await writeFile(target,bytes,{flag:'wx',mode:0o600});return;}
 const tmp=target+'.'+randomUUID();
 await writeFile(tmp,bytes,{flag:'wx',mode:stat.mode&0o777});
 try{await verifyLocal(dir,path,expected);await rename(tmp,target);}
 catch(err){await unlink(tmp).catch(()=>{});throw err;}
}
function decisions(local,remote,base,prefer,skipped){
 const result=[],names=new Set();
 for(const path of [...new Set([...local.keys(),...remote.keys()])].sort()){
  const here=local.get(path),there=remote.get(path),old=base.get(path);
  if(names.has(key(path))||excludedSkillPath(path)||skipped.some(x=>path===x||path.startsWith(x+'/')))fail('有不安全或冲突的文件，已停止这项同步');
  names.add(key(path));
  if(here===there)continue;
  let action='conflict';
  if(!here||!there){
   // A missing file after an earlier sync is a possible deletion. Never propagate one.
   if(!old)action=here?'upload':'download';
   else if(prefer===(here?'local':'cloud'))action=here?'upload':'download';
  }else if(old===here)action='download';
  else if(old===there)action='upload';
  else if(prefer)action=prefer==='local'?'upload':'download';
  result.push({path,action});
 }
 return result;
}
async function planOne({root,dir,all,library,statePath,id,prefer,call,origin}){
 const location=await checkDir(join(root,dir));
 const snapshot=join(statePath,hash(JSON.stringify([origin,library,location]))+'.json');
 const last=await baseline(snapshot),{items:local,skipped}=await inspect(location);
 if(!local.has('SKILL.md')&&(!id||local.size||skipped.length))fail('缺少可用的 SKILL.md，或下载目标不是空目录');
 let target=id||last.id;
 if(target&&!all.some(a=>a.id===target))fail('原技能已归档或不可用，请检查编号');
 if(!target){
  // Only recognize simple YAML names. The server always parses the entire document.
  const entry=(await verifyLocal(location,'SKILL.md',local.get('SKILL.md'))).bytes.toString('utf8');
  const header=entry.replace(/^\uFEFF/,'').match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/)?.[1];
  const declared=header?.match(/^name:[ \t]*["']?([\p{L}\p{N}_.-]+)["']?[ \t]*\r?$/mu)?.[1];
  const matches=all.filter(a=>key(a.name)===key(declared||basename(location)));
  if(matches.length>1)fail('同名技能不止一个，请指定 --skill-id');
  target=matches[0]?.id;
 }
 const listing=target&&all.find(a=>a.id===target);
 const cached=listing&&last.id===target&&last.revision&&last.revision===listing.revision;
 const cloud=cached?listing:target?await call('real_skills_read',{id:target}):null;
 const remote=new Map(cached?last.files:[]),sizes=new Map();
 for(const f of cached?[]:cloud?.files||[]){
  if(f.kind!=='file'||!f.path||!/^[0-9a-f]{64}$/.test(f.sha256)||remote.has(f.path))fail('暂不支持这个文件结构');
  remote.set(f.path,f.sha256);sizes.set(f.path,f.bytes);
 }
 if(cloud&&!remote.has('SKILL.md'))fail('云端缺少 SKILL.md');
 const old=new Map(last.id===target?last.files||[]:[]);
 const changes=decisions(local,remote,old,prefer,skipped);
 if(changes.some(c=>c.action==='conflict'))fail('两边的版本不同，请先比较再选择保留哪一版 · '+changes.filter(c=>c.action==='conflict').map(c=>c.path).join('、'));
 const review={folder:basename(location),id:target||null,revision:cloud?.revision||null,linkedDrafts:cloud?.linked_drafts||0,changes,skipped};
 const fingerprint=hash(JSON.stringify([location,review,[...local],[...remote]]));
 async function apply(){
  const files=[],received=[];
  let total=0,paths=[],size=0;
  async function download(){
   if(!paths.length)return;
   const batch=await call('real_skills_read',{id:target,revision:cloud.revision,paths});
   if(batch.files?.length!==paths.length)fail('未完整下载，请重试');
   for(const [i,data] of batch.files.entries()){
    const path=paths[i],bytes=Buffer.from(data.base64,'base64');
    if(data.path!==path||hash(bytes)!==remote.get(path)||containsSecret(bytes))fail('下载内容不符合预览');
    received.push({path,bytes});
   }
   paths=[];size=0;
  }
  for(const {path,action} of changes){
   const {bytes}=await verifyLocal(location,path,local.get(path));
   if(action==='upload'){
    if(!bytes||containsSecret(bytes)||(total+=bytes.length)>4*MB)fail('文件过大或可能包含凭据');
    files.push({path,base64:bytes.toString('base64')});
   }else{
    const n=sizes.get(path)??2*MB;
    if(paths.length>=128||size+n>2*MB)await download();
    paths.push(path);size+=n;
   }
  }
  await download();
  if(files.length){
   const request={files,...(target?{id:target,revision:cloud.revision}:{})};
   const preview=await call('real_skills_sync',request);
   if(preview.status!=='preview')fail(preview.message||'技能已变化，请重新预览');
   const result=await call('real_skills_sync',{...request,confirm:preview.confirm});
   if(result.status!=='saved')fail(result.message||'保存失败');
   target=result.id;review.revision=result.revision;
  }
  for(const {path,bytes} of received){
   await install(location,path,bytes,local.get(path));
   local.set(path,remote.get(path));
  }
  await store(snapshot,{id:target,revision:review.revision,files:[...local]});
  return {...review,id:target,workspace:origin+'/studio/skills/'+encodeURIComponent(target)};
 }
 return {review,fingerprint,apply};
}

export async function syncDirectory({call,dir,origin,statePath,apply,id,prefer,only}){
 if(id&&only)fail('按编号同步时请直接指定单个技能目录');
 if(prefer&&!['local','cloud'].includes(prefer))fail('请选择 local 或 cloud');
 const root=await checkDir(resolve(dir));
 const single=await safeStat(join(root,'SKILL.md'));
 const all=[],errors=[],plans=[];
 let next=0,library;
 do{
  const r=await call('real_skills_list',{offset:next,limit:100});
  if(library&&library!==r.library)fail('账号有变化，请重新预览');
  library=r.library;all.push(...r.skills);next=r.next;
 }while(next!==null);
 let dirs=[];
 if(single||id)dirs=[''];
 else for(const d of await readdir(root,{withFileTypes:true})){
  if(d.isDirectory()&&!excludedSkillPath(d.name)&&(!only||d.name===only)&&await safeStat(join(root,d.name,'SKILL.md')))dirs.push(d.name);
 }
 if(!dirs.length||only&&single&&only!==basename(root))fail('没有找到匹配的技能目录');
 if(dirs.length>64)fail('请用 --only 指定要同步的技能');
 if(prefer&&dirs.length>1)fail('解决冲突时请只选择一个技能');
 for(const folder of dirs.sort()){
  try{
   const plan=await planOne({root,dir:folder,call,origin,library,all,statePath,id,prefer});
   plans.push(plan);
  }catch(e){errors.push({folder:folder||basename(root),message:e.message.startsWith('COCLON')?e.message:'无法读取技能，请检查目录'});}
 }
 const confirm=hash(JSON.stringify([origin,library,plans.map(p=>p.fingerprint),errors]));
 if(!apply)return {status:'preview',confirm,skills:plans.map(p=>p.review),errors};
 if(apply!==confirm)fail('文件或云端版本在预览后有变化，请重新预览');
 const skills=[];
 for(const plan of plans){
  try{skills.push(await plan.apply());}
  catch(e){errors.push({folder:plan.review.folder,message:e.message.startsWith('COCLON')?e.message:'同步未完成，请重新比较'});}
 }
 return {status:errors.length?'incomplete':'synced',skills,errors};
}
