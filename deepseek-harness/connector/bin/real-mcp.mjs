#!/usr/bin/env node
import {createInterface} from 'node:readline';
import {readFile,writeFile,mkdir,rename,unlink} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join,dirname} from 'node:path';
import {createHash,randomBytes} from 'node:crypto';
const option=name=>{const n=process.argv.indexOf(name);return n>=0?process.argv[n+1]:undefined;};
if(process.argv.includes('--help')){console.log('coclon-mcp --url https://COCLON_HOST [--profession SLUG] [--trial-code CODE]\nSkill preview: --skills-dir PATH [--only NAME] [--skill-id ID] [--prefer local|cloud]. Confirm with --apply HASH.\nPublic twins: ten shared trial tasks, no browser sign-in. Existing paid grants remain scoped. real-mcp is an alias.');process.exit(0);}
const raw=option('--url')||process.env.REAL_API_BASE_URL;if(!raw){console.error('COCLON URL required');process.exit(1);}
const url=new URL(raw);if(url.username||url.password||url.search||url.hash||url.pathname!=='/'||url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname))){console.error('COCLON requires an HTTPS origin or loopback');process.exit(1);}
const origin=url.origin,configPath=process.env.REAL_CONNECTOR_CONFIG||join(homedir(),'.real','mcp',createHash('sha256').update(origin).digest('hex').slice(0,20)+'.json');
const trialPath=configPath+'.trial-init',client=String(option('--client')||'Agent').slice(0,54),preferred=option('--profession')||'',initialCode=option('--trial-code')||'';
const {version,tools,instructions}=JSON.parse(await readFile(new URL('../tools.json',import.meta.url),'utf8'));
async function read(path){try{return JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw Error('COCLON private configuration could not be read');}}
async function save(path,value){await mkdir(dirname(path),{recursive:true,mode:0o700});const temp=path+'.'+randomBytes(6).toString('hex')+'.next';await writeFile(temp,JSON.stringify(value),{mode:0o600,flag:'wx'});await rename(temp,path);}
const credentials=value=>{if(!value)return null;const {accountConnection,trialConnection,requestedMode,...rest}=value;return rest;};
async function http(path,body,token,deadline){
 const response=await fetch(origin+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token,Accept:'application/json, text/event-stream','MCP-Protocol-Version':'2025-11-25'}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(deadline??(token?150000:20000)),redirect:'error'});
 let value;try{value=await response.json();}catch{throw Error('COCLON service response unavailable; keep saved credentials and retry. Do not reinstall or authorize again.');}return {status:response.status,value};
}
async function establishTrial(config,code){
 const previous=config?.mode==='trial'?config:config?.trialConnection;
 let init=await read(trialPath);if(!init){init={clientToken:previous?.trialClientToken||randomBytes(32).toString('base64url')};await save(trialPath,init);}
 const {status,value}=await http('/trial/connect',{client_token:init.clientToken,create:true,...(code?{code}:{})});
 if(status!==200||!value.access_token)throw Error(status===402?'COCLON ten trial tasks are used up. Stop; ask whether to connect a paid account. Never fall back to paid credentials automatically.':status===429?'COCLON trial limit reached. Keep this trial identity and retry later; do not reset credentials.':'COCLON trial connection unavailable. Keep the current connection; do not silently use a paid grant.');
 const account=credentials(config?.mode==='trial'?config.accountConnection:config);
 await save(configPath,{baseUrl:origin,token:value.access_token,maxCost:5,mode:'trial',trialClientToken:init.clientToken,expiresAt:Date.now()+value.expires_in*1000,...(account?.token?{accountConnection:account}:{})});
 await unlink(trialPath);return connect({});
}
async function connect({replace=false,trial=false,account=false,skills=false,code=initialCode}={}){
 const storePath=skills?configPath+'.skills':configPath,requestPath=storePath+'.pending';
 let config=await read(storePath);if(config?.baseUrl&&config.baseUrl!==origin)throw Error('COCLON private configuration belongs to a different origin');
 if(skills){
  skillGrant=null;
  for(const candidate of [await read(configPath),config]){
   const list=await toolsFor(candidate);
   if(list?.some(isSkill)){
    skillGrant=candidate;
    return {status:'connected',reused:true,skillsAccess:'edit'};
   }
  }
  config=null;account=true;
 }
 if(account&&config)delete config.requestedMode;
 if(config?.requestedMode==='trial'&&!account)trial=true;
 const trialBackup=config?.mode==='trial'?credentials(config):config?.trialConnection;
 if(account&&config?.mode==='trial'){
  config=config.accountConnection?{...config.accountConnection,trialConnection:trialBackup}:null;
  // Retain the trial identity if account approval is still pending.
 }
 if(trial&&config?.mode!=='trial'){if(config?.token)await save(storePath,{...config,requestedMode:'trial'});return establishTrial(config,code);}
 if(config?.token&&!replace){
  const test=await http('/mcp',{jsonrpc:'2.0',id:'check',method:'tools/call',params:{name:'real_roles',arguments:{}}},config.token);
  if(test.status===200&&test.value.result&&!test.value.result.isError){if(account&&!skills)await save(storePath,config);return {status:'connected',...(test.value.result.structuredContent||{}),...(preferred?{preferredProfession:preferred}:{}),reused:true,instruction:config.mode==='trial'?'Trial connection reused. A successful task uses one shared trial. If remaining is zero, stop. Never switch to paid work without explicit user permission.':'Use this saved scoped connection. Do not reinstall or open authorization. A different twin hint does not expand access.'};}
  if(test.status!==401)throw Error('COCLON connection check failed; keep saved credentials and retry. Do not reinstall or authorize again.');
  if(config.mode==='trial')return establishTrial(config,'');
 }
 let pending=replace?null:await read(requestPath);
 if(!config?.token&&!pending&&!account&&!replace)return establishTrial(config,code);
 if(pending?.deadline>Date.now()){
  if(!pending.nextPollAt||pending.nextPollAt<=Date.now()){
   const {status,value}=await http('/connect/token',{grant_type:'urn:ietf:params:oauth:grant-type:device_code',device_code:pending.device_code});
   if(status>=500||status===429)throw Error('COCLON authorization check temporarily unavailable; reuse this pending request.');
   if(value.access_token){if(skills&&value.skills_access!=='edit')throw Error('COCLON skill authorization missing.');await save(storePath,{baseUrl:origin,token:value.access_token,maxCost:value.max_cost,clientName:client,mode:'account',expiresAt:Date.now()+value.expires_in*1000,...(trialBackup?{trialConnection:trialBackup}:{})});await unlink(requestPath);if(skills)skillGrant=await read(storePath);return {status:'connected',...(skills?{skillsAccess:'edit'}:{}),roles:value.roles,maxCost:value.max_cost,spendLimit:value.spend_limit,preferredProfession:preferred,reused:false,instruction:'Account connection saved privately. Reuse it. Do not start paid work during installation.'};}
   if(value.error!=='authorization_pending'){
    if(value.error==='access_denied'||value.error==='expired_token')await unlink(requestPath).catch(()=>{});
    throw Error('COCLON authorization expired or denied; request a fresh approval only when the user asks.');
   }
   pending.nextPollAt=Date.now()+Math.max(5,pending.interval||5)*1000;await save(requestPath,pending);
  }
 }else{
  const {status,value}=await http('/connect/device',{client_name:'MCP · '+client,...(skills?{purpose:'skills'}:{})});if(status!==200||!value.device_code)throw Error('COCLON authorization could not start');pending={...value,deadline:Date.now()+value.expires_in*1000};await save(requestPath,pending);
 }
 if(skills)return {status:'authorization_required',authorizationUrl:pending.verification_uri_complete,retryAfterSeconds:Math.max(5,pending.interval||5),instruction:'Show one approval link for private skills, then repeat real_connect with skills=true. Preserve the work connection.'};
 return {status:'authorization_required',authorizationUrl:pending.verification_uri_complete+(preferred?'&profession='+encodeURIComponent(preferred):''),userCode:pending.user_code,retryAfterSeconds:Math.max(5,pending.interval||5),instruction:'Show this single account authorization link once. Public trial does not need it. Do not open multiple windows or ask setup questions. Wait for approval, then call real_connect with account=true. Do not start paid work.'};
}
// The local package must never advertise private tools on a new or trial connection.
// Once connected the server is authoritative, including grants made after installation.
const workTools=tools.filter(t=>!/^real_(notes|projects|profile|twin|skills)_/.test(t.name));
const isSkill=t=>t.name.startsWith('real_skills_');
async function toolsFor(config){
 if(!config?.token||config.baseUrl!==origin||config.mode==='trial'||config.requestedMode==='trial')return null;
 const {status,value}=await http('/mcp',{jsonrpc:'2.0',id:'tools',method:'tools/list'},config.token,20000);
 if(status===401)return null;
 if(status!==200||!Array.isArray(value.result?.tools))throw Error('COCLON temporary connection failure. Keep the saved authorization.');
 return value.result.tools.filter(t=>typeof t?.name==='string'&&t.name.startsWith('real_')&&t.name!=='real_connect');
}
let skillGrant;
async function visibleTools(){
 const primary=await read(configPath),local=await read(configPath+'.skills');
 const list=await toolsFor(primary).catch(()=>null);
 const useMain=list?.some(isSkill);
 const extra=useMain?[]:(await toolsFor(local).catch(()=>null))?.filter(isSkill)||[];
 skillGrant=useMain?primary:extra.length?local:null;
 if(!list&&!extra.length)return workTools;
 const regular=list||(!primary?.token?[]:workTools.filter(t=>t.name!=='real_connect'));
 return [tools.find(t=>t.name==='real_connect'),...regular,...extra];
}
if(process.argv.includes('--skills-dir')){
 try{
  const dir=option('--skills-dir');
  if(!dir||dir.startsWith('--'))throw Error('COCLON specify a skill directory.');
  for(const name of ['--only','--skill-id','--prefer','--apply']){
   if(process.argv.includes(name)&&(!option(name)||option(name).startsWith('--')))throw Error('COCLON missing value for '+name);
  }
  const connection=await connect({skills:true});
  if(connection.status!=='connected')console.log(JSON.stringify(connection));
  else{
   if(!skillGrant)throw Error('COCLON cannot read skill permission. Retry the existing connection.');
   const call=async(name,args)=>{
    const {status,value}=await http('/mcp',{jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}},skillGrant.token);
    if(status!==200||!value.result?.structuredContent||value.result.isError)throw Error('COCLON '+(value.result?.content?.[0]?.text||'Skill service unavailable'));
    return value.result.structuredContent;
   };
   const {syncDirectory}=await import('./skill-sync.mjs');
   const result=await syncDirectory({call,dir,origin,statePath:configPath+'.sync',apply:option('--apply'),id:option('--skill-id'),prefer:option('--prefer'),only:option('--only')});
   console.log(JSON.stringify(result));
   if(result.errors?.length)process.exitCode=1;
  }
 }catch(e){console.error(e.message.startsWith('COCLON')?e.message:'COCLON 同步未完成，请检查文件夹或连接后重试。');process.exitCode=1;}
 // Let stdout flush even for large previews.
}
let initialized=false,changed=false;
async function rpc(input){
 if(input.jsonrpc!=='2.0'||typeof input.method!=='string')throw Error('Invalid JSON-RPC request');
 if(input.method==='initialize')return {protocolVersion:['2025-11-25','2025-06-18','2025-03-26'].includes(input.params?.protocolVersion)?input.params.protocolVersion:'2025-11-25',capabilities:{tools:{listChanged:true}},serverInfo:{name:'COCLON',version},instructions};
 if(input.method==='ping')return {};
 if(input.method==='tools/list')return {tools:(await visibleTools()).map(t=>t.name==='real_connect'?{...t,description:'Reuse COCLON. For private skills only, skills=true uses the library grant without replacing a work connection. New clients get ten public trial tasks without browser sign-in. trial=true explicitly selects trial and preserves an existing paid grant. account=true selects a paid/private/editing account; requires user approval only if no valid grant is saved. Do not switch a trial to paid automatically.',inputSchema:{type:'object',properties:{skills:{type:'boolean'},replace:{type:'boolean'},trial:{type:'boolean'},account:{type:'boolean'},code:{type:'string',pattern:'^[A-Za-z0-9_-]{43}$'}},additionalProperties:false}}:t)};
 if(input.method!=='tools/call')throw Error('Method not supported');
 try{
  if(input.params?.name==='real_connect'){
   const a=input.params.arguments||{};if(['replace','trial','account','skills'].some(k=>a[k]!==undefined&&typeof a[k]!=='boolean')||a.skills&&(a.trial||a.replace||a.account||a.code)||a.trial&&a.account||a.code!==undefined&&!/^[A-Za-z0-9_-]{43}$/.test(a.code))throw Error('COCLON connection arguments invalid');
   const result=await connect(a);changed=result.status==='connected'&&(!result.reused||a.trial||a.account||a.skills);if(!a.skills)skillGrant=null;return {content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result};
  }
  const skillTool=input.params?.name?.startsWith('real_skills_');
  if(skillTool&&!skillGrant)await visibleTools();
  const config=skillTool?skillGrant:await read(configPath);if(!config?.token||config.baseUrl!==origin)throw Error('COCLON connection required; call real_connect');
  if(config.requestedMode==='trial'&&config.mode!=='trial')throw Error('COCLON trial setup is incomplete. Paid fallback is blocked; retry trial or explicitly select account mode.');
  const {status,value}=await http('/mcp',input,config.token);if(status===401)throw Error('COCLON connection expired or revoked; call real_connect. Preserve the saved trial identity.');if(status!==200||!value.result)throw Error('COCLON request failed; preserve the request_key before retrying');return value.result;
 }catch(e){return {isError:true,content:[{type:'text',text:e.message.startsWith('COCLON')?e.message:'COCLON network connection failed. Keep saved credentials; retry with the same request_key. Do not reinstall or authorize again.'}]};}
}
if(!process.argv.includes('--skills-dir')){
let queue=Promise.resolve();
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){

 queue=queue.then(async()=>{let input;try{input=JSON.parse(line);
   if(input.method==='notifications/initialized')initialized=true;
   if(input.id===undefined)return;
   const result=Buffer.byteLength(line)>16*1024*1024+4096
    ?{isError:true,content:[{type:'text',text:'COCLON request too large. Use a layer ZIP up to 12 MB or split the input.'}]}
    :await rpc(input);process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:input.id,result})+'\n');
   if(initialized&&changed)process.stdout.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/tools/list_changed'})+'\n');
   changed=false;
  }catch{process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:input?.id??null,error:{code:-32600,message:'Invalid or unsupported COCLON MCP request'}})+'\n');}});
}
await queue;
}
