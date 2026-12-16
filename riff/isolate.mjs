import {compatibleFights} from './fight-compat.mjs'
import ivm from 'isolated-vm'
import {hash} from './pack.mjs'
export function createSimulation(pack,seed,config={}){
 const isolate=new ivm.Isolate({memoryLimit:64})
 try{
  const context=isolate.createContextSync()
  const run=code=>context.evalSync(code,{timeout:40})
  run('"use strict";globalThis.Date=undefined;Math.random=undefined;'+pack.sim+'\n;init('+seed+','+JSON.stringify(config)+')')
  return {
   step(inputs){
    context.global.setSync('batch',new ivm.ExternalCopy(inputs).copyInto())
    return JSON.parse(run('JSON.stringify(step(batch,'+1000/pack.meta.tickRate+'))'))
   },
   view(p){return JSON.parse(run('JSON.stringify(getPlayerView('+p+'))'))},
   winner(){return run('isGameOver()')},
   checksum(){return hash(run('typeof serialize==="function"?serialize():JSON.stringify([getPlayerView(0),getPlayerView(1)])'))},
   close(){isolate.dispose()}
  }
 }catch(e){isolate.dispose();throw e}
}
export function verify(pack,rep,until=rep.ticks,player=0){
 if((pack.hash!==rep.hash&&!compatibleFights(pack).includes(rep.hash))||!Number.isSafeInteger(rep.seed)||!Number.isInteger(until)||until<0||until>rep.ticks||until>100000||![0,1].includes(player))throw Error('Invalid replay')
 const sim=createSimulation(pack,rep.seed,rep.config)
 try{
  for(let i=1;i<=until;i++){
   sim.step(rep.inputs[i]||[])
   if(rep.checks[i]&&sim.checksum()!==rep.checks[i])throw Error('Desync at '+i)
  }
  return sim.view(player)
 }finally{sim.close()}
}
