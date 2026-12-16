const {status,cliPrompt,valid}=require("./providers.cjs")
const options={style:["rush","siege","armored"],target:["HQ","Bot","Tower","Solar","Camp","Forge"],nest:["Core","North","South"]}
const schema={type:"object",additionalProperties:false,required:Object.keys(options),properties:Object.fromEntries(Object.entries(options).map(([key,values])=>[key,{type:"string",enum:values}]))}
let busy=false
async function plan(input,id="codex"){
 if(!valid(id))throw Error("Unknown opponent")
 if(busy)throw Error("Codex is busy")
 const stats={}
 for(const key of ["wave","HQ","Bot","Marine","Tower","Cannon","Solar","Camp","Forge","Mech","Rover","Drone","coreHP","northHP","southHP"]){
   if(!Number.isInteger(input?.[key])||input[key]<0||input[key]>100000)throw Error("Invalid game stats")
   stats[key]=input[key]
 }
 busy=true
 try{
  if(await status(id)!=="ready")throw Error("Sign in first")
  const prompt="You direct the alien side of a fictional MarsX RTS. Choose the next wave to defeat the player. Rush = many bugs, siege = ranged spitters, armored = fewer large beetles. Choose a living nest and an existing colony target. HQ and nest stats are remaining health; other counts are units. No tools. Return only the requested JSON. "+JSON.stringify(stats)
  const response=await cliPrompt(id,prompt,{schema,timeout:50000})
  if(response.limited||!response.text)throw Error(response.message||"Provider unavailable")
  const data=JSON.parse(response.text.trim().replace(/^```(?:json)?\s*|\s*```$/g,""))
  const result=data.structured_output||data
  if(!Object.entries(options).every(([k,values])=>values.includes(result[k])))throw Error("Bad response")
  return {style:result.style,nest:result.nest,target:result.target}
 }finally{
  busy=false
 }
}
module.exports={status,plan}
