import {spawn} from "node:child_process";
import {createRequire} from "node:module";
import {setTimeout as delay} from "node:timers/promises";
import "./prepare.mjs";
const require=createRequire(import.meta.url);
const url=process.env.RIFF_SERVER||"http://127.0.0.1:"+ (process.env.PORT||4173);
async function available(){
 try{
  const r=await fetch(url+"/riff/packs",{signal:AbortSignal.timeout(1200)});
  return r.ok && Array.isArray(await r.json());
 }catch{return false}
}
let server;
if(!process.env.RIFF_SERVER && !await available()){
 server=spawn(process.execPath,["server.mjs"],{stdio:"inherit"});
 for(let i=0;i<50;i++){
   await delay(100);
   if(await available())break;
   if(server.exitCode!==null||i===49){server.kill();throw Error("Local Riff server failed to start")}
 }
}
console.log("Riff · "+url);
const game=spawn(require("electron"),["."],{stdio:"inherit"});
game.on("exit",code=>{
 server?.kill();
 process.exitCode=code??0;
});
