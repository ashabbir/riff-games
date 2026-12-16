import {parentPort,workerData} from 'node:worker_threads'
import {createSimulation,verify} from './isolate.mjs'
const {pack,seed,replay,until,player}=workerData
const send=data=>parentPort.postMessage(data)
if(replay){
 send(verify(pack,replay,until,player))
}else{
 const sim=createSimulation(pack,seed,workerData.config)
 let tick=0
 const views=()=>[sim.view(0),sim.view(1)]
 send({views:views(),tick})
 parentPort.on('message',inputs=>{
  const accepted=sim.step(inputs),winner=sim.winner()
  ++tick
  send({tick,accepted,views:views(),winner,checksum:tick%100===0||winner!=null?sim.checksum():null})
 })
}
