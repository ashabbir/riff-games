// MCP stdio sidecar. Set RIFF_AGENT to the capability shown in the inspector.
import {createInterface} from 'node:readline'
import WebSocket from 'ws'
const url=process.env.RIFF_AGENT
if(!/^ws:\/\/127\.0\.0\.1:\d+\/[a-f0-9]{48}$/.test(url))throw Error('Expected a loopback RIFF_AGENT URL')
const socket=new WebSocket(url)
let observation
socket.on('message',raw=>observation=JSON.parse(raw))
socket.on('error',()=>console.error('Agent connection failed'))
socket.on('close',()=>process.exit(0))
const tools=[
 {name:'observe',description:'Read latest filtered observation and command contract',inputSchema:{type:'object',properties:{}}},
 {name:'act',description:'Queue a batch for this seat',inputSchema:{type:'object',properties:{commands:{type:'array',minItems:1,maxItems:16,items:{type:'object'}}},required:['commands']}}
]
for await(const line of createInterface({input:process.stdin})){
 let id=null
 try{
  const request=JSON.parse(line);id=request.id
  if(id===undefined)continue
  const {method,params}=request
  let result
  if(method==='initialize')result={protocolVersion:'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'riff',version:'1.0.0'}}
  else if(method==='tools/list')result={tools}
  else if(method==='ping')result={}
  else if(method==='tools/call'){
   let text
   if(params.name==='observe')text=observation?.prompt||'Waiting for the next observation'
   else if(params.name==='act'){
    const {commands}=params.arguments
    if(!Array.isArray(commands)||!commands.length||commands.length>16||!observation)throw Error('Invalid batch or seat unavailable')
    socket.send(JSON.stringify({commands}))
    text='Submitted for validation'
   }else throw Error('Unknown tool')
   result={content:[{type:'text',text}]}
  }else throw Error('Unknown method')
  console.log(JSON.stringify({jsonrpc:'2.0',id,result}))
 }catch(e){console.log(JSON.stringify({jsonrpc:'2.0',id,error:{code:-32602,message:e.message}}))}
}
