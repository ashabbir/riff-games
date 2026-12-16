const {execFile}=require("node:child_process")
const {promisify}=require("node:util")
const fs=require("node:fs")
const os=require("node:os")
const path=require("node:path")
const home=os.homedir()
const env={HOME:home,PATH:[path.join(home,".local/bin"),"/opt/homebrew/bin","/usr/local/bin","/usr/bin","/bin"].join(":"),LANG:"en_US.UTF-8"}
const names={codex:"Codex",gemini:"Gemini"}
function valid(id){return typeof id==="string"&&Object.hasOwn(names,id)}
function binary(id){
 if(!valid(id))return
 const name=id==="codex"?"codex":"agy"
 return env.PATH.split(":").map(dir=>path.join(dir,name)).find(p=>fs.existsSync(p))
}
async function run(id,args,cwd,timeout){
 const file=binary(id)
 if(!file)throw Error("Provider unavailable")
 const task=promisify(execFile)(file,args,{cwd,env,timeout,maxBuffer:1024*1024})
 task.child.stdin.on("error",()=>{})
 task.child.stdin.end()
 return task
}
async function status(id){
 if(!binary(id))return "missing"
 try{
   const args=id==="gemini"?["login","--status"]:["login","status"]
   const {stdout,stderr}=await run(id,args,os.tmpdir(),10000)
   if(id==="gemini"||/logged in using chatgpt/i.test(stdout+" "+stderr))return "ready"
 }catch(e){if(e.killed)return "failed"}
 return "login"
}
let signingIn=false
async function login(id){
 if(!binary(id))return "missing"
 if(signingIn)return "busy"
 signingIn=true
 try{
   await run(id,["login"],os.tmpdir(),180000)
   return await status(id)
 }catch{return "failed"}
 finally{signingIn=false}
}
const exhausted=new Map()
let cachedModels={at:0,ids:[]}
function isQuotaError(text){
 return /RESOURCE_EXHAUSTED|quota|usage limit|rate.?limit|429/i.test(text||"")
}
function cleanError(err){
 const raw=String(err?.stderr||err?.stdout||err?.message||"CLI request failed")
 const line=raw.split("\n").map(s=>s.trim()).filter(Boolean).find(s=>/^(ERROR:|error:|AGY_ERROR:)/i.test(s))
  ||raw.split("\n").map(s=>s.trim()).filter(Boolean).pop()||"CLI request failed"
 return line.replace(/^AGY_ERROR:\s*/,"").slice(0,220)
}
async function geminiModels(cwd){
 if(Date.now()-cachedModels.at<300000&&cachedModels.ids.length)return cachedModels.ids
 const {stdout}=await run("gemini",["models"],cwd,12000)
 const all=stdout.split("\n").map(line=>line.trim().split(/\s/)[0])
  .filter(v=>/^(gemini|claude)-[a-z0-9-]+$/.test(v)&&!v.includes("orchestrator"))
 const low=all.filter(id=>id.endsWith("-low"))
 const rest=all.filter(id=>!id.endsWith("-low"))
 // Prefer fast/low models first; put carbon/flash ahead when available for quick game turns.
 low.sort((a,b)=>(b.includes("carbon")||b.includes("flash")?1:0)-(a.includes("carbon")||a.includes("flash")?1:0))
 const ids=[...low,...rest]
 if(!ids.length)throw Error("No Gemini model available")
 cachedModels={at:Date.now(),ids}
 return ids
}
async function geminiModel(cwd){
 const ids=await geminiModels(cwd)
 const now=Date.now()
 return ids.find(id=>(exhausted.get(id)||0)<=now)||ids[0]
}
async function cliPrompt(id,prompt,options={}){
 if(!valid(id))throw Error("Unknown CLI provider")
 if(!binary(id))throw Error("Install the "+(id==="codex"?"Codex":"Antigravity")+" CLI first")
 const timeout=Math.max(15000,Math.min(60000,Number(options.timeout)||35000))
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"riff-cli-"))
 try{
  if(id==="gemini"){
   const requested=options.model&&options.model!=="auto"?[options.model]:await geminiModels(dir)
   const now=Date.now()
   const candidates=requested.filter(m=>(exhausted.get(m)||0)<=now)
   const list=candidates.length?candidates:requested.slice(0,2)
   let lastErr
   for(const model of list){
    const args=["--model",model,"--sandbox","--disable-slash-commands","--print-timeout",Math.max(10,Math.floor(timeout/1000)-5)+"s"]
    if(options.schema)args.push("--json-schema",JSON.stringify(options.schema))
    args.push("--print",prompt)
    try{
     const {stdout}=await run("gemini",args,dir,timeout)
     const text=stdout.trim()
     if(!text)throw Error("Empty response from "+model)
     return {text,model,tokens:0}
    }catch(e){
     const detail=cleanError(e)
     lastErr=Error(detail)
     if(isQuotaError(String(e.stderr||"")+String(e.stdout||"")+detail)){
      exhausted.set(model,Date.now()+600000)
      continue
     }
     throw lastErr
    }
   }
   return {limited:true,message:lastErr?.message||"Gemini CLI quota reached"}
  }
  const args=["exec","--ephemeral","--skip-git-repo-check","--ignore-user-config","--sandbox","read-only","--disable","shell_tool"]
  if(options.model&&options.model!=="auto")args.push("-m",options.model)
  if(options.schema){
   fs.writeFileSync(path.join(dir,"schema.json"),JSON.stringify(options.schema))
   args.push("--output-schema","schema.json")
  }
  const outFile=path.join(dir,"choice.txt")
  args.push("-o",outFile,prompt)
  try{
   const {stdout}=await run("codex",args,dir,timeout)
   const text=(fs.existsSync(outFile)?fs.readFileSync(outFile,"utf8"):stdout).trim()
   if(!text)throw Error("Empty response from Codex")
   return {text,model:options.model||"codex",tokens:0}
  }catch(e){
   const detail=cleanError(e)
   if(isQuotaError(String(e.stderr||"")+String(e.stdout||"")+detail))return {limited:true,message:detail}
   throw Error(detail)
  }
 }finally{
  fs.rmSync(dir,{recursive:true,force:true})
 }
}
module.exports={status,login,run,valid,names,geminiModel,geminiModels,cliPrompt,isQuotaError,cleanError}
