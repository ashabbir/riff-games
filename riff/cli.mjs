#!/usr/bin/env node
import {readFileSync,writeFileSync,watch} from 'node:fs'
import {resolve} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {bundle,inspect} from './pack.mjs'
const [command,folder='packs/marsx',output]=process.argv.slice(2)
const bytes=folder.endsWith('.riffpack')?readFileSync(folder):bundle(folder)
const pack=inspect(bytes)
const name=pack.meta.id+'@'+pack.meta.version
console.log(name,pack.hash)
if(command==='pack')writeFileSync(output||name+'.riffpack',bytes)
else if(command==='publish'){
 const token=process.env.RIFF_TOKEN
 if(!token)throw Error('Set RIFF_TOKEN from the login response')
 const url=new URL('/riff/packs',process.env.RIFF_SERVER||'http://127.0.0.1:4173')
 if(url.protocol!=='https:'&&url.hostname!=='127.0.0.1')throw Error('Use HTTPS for publishing')
 const response=await fetch(url,{method:'POST',redirect:'error',headers:{authorization:token},body:bytes})
 const result=await response.json()
 if(!response.ok||result.hash!==pack.hash)throw Error(result.error||'Hash mismatch')
 console.log('Published',name)
}else if(command==='dev'){
 const env={...process.env,RIFF_DEV:resolve(folder),DB:':memory:',PORT:process.env.PORT||'4187',HOST:'127.0.0.1'}
 delete env.RIFF_SERVER
 const launch=()=>spawn(process.execPath,['server.mjs'],{env,stdio:'inherit'})
 let server=launch(),timer
 async function reload(){
  try{inspect(bundle(folder))}catch(e){console.error(e.message);return}
  if(server.exitCode===null&&!server.killed){server.kill();await once(server,'exit')}
  server=launch()
 }
 const watcher=watch(folder,{recursive:true},()=>{clearTimeout(timer);timer=setTimeout(reload,250)})
 const app=spawn(process.execPath,['start.mjs'],{env:{...env,RIFF_SERVER:'http://127.0.0.1:'+env.PORT},stdio:'inherit'})
 app.once('exit',()=>{clearTimeout(timer);watcher.close();server.kill()})
}else if(command!=='validate')throw Error('Expected validate, pack, publish or dev')
