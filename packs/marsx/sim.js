// Built with the same game, arenas, order validation and duel engine as MarsX.
let level,duel,result,elapsed
function terrain(){}
function endDuel(winner){result=winner}
function init(seed,config={}){
 result=null;elapsed=0
 const map=seed%arenaNames.length
 level={name:arenaNames[map],map,duel:true,seed:7219+map*353,minutes:15,wave:9999}
 start(level)
 const first=(seed>>>8)%landingZones.length
 duel=duelGame([landingZones[first],landingZones[(first+4)%landingZones.length]])
}
function step(inputs,dt){
 const accepted=inputs.map(({player,command:c})=>{
  if(c.action==='surrender'){endDuel(1-player);return true}
  if(c.action==='wait_and_observe')return true
  if(!c.ids?.length)return false
  const before=units.length
  duel.command(c,player)
  return ['Move','Attack','Rally','Guard','Tech'].includes(c.action)||units.length>before
 })
 duel.tick(.05)
 elapsed++
 return accepted
}
function getPlayerView(player){
 const state=duel.snapshot(player)
 return {...state,level,tick:elapsed,minerals:state.ore,used:supply(),cap:cap(),
  enemies:state.units.filter(u=>u.enemy),winner:result}
}
function isGameOver(){return result}
