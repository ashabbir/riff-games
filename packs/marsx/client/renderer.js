const title={name:'MarsX'},rival=null,paused=false
const coop={active:true,duel:true,code:'',members:[0,1]}
const soundtrack={play(){},announce(){}}
let level,bridge,latest
function pause(){bridge.menu()}
function sendOrder(action,p,t){
 const group=defenses.includes(action)&&!selection.length&&hq?[hq]:selection
 if(!group.length)return
 bridge.command({action,ids:group.map(u=>u.id),x:p?.x,y:p?.y,target:t?.id})
 ghost=null
}
function issue(k,p){
 if(!k)return
 if(p||k==='Tech'||specs[k]?.[2])sendOrder(k,p)
 else buy(k)
}
function mount(element,api){
 bridge=api
 element.style.zIndex='1'
 element.style.position='absolute'
 element.style.inset='0'
 element.style.background='transparent'
}
function onStateUpdate(v){
 latest=v
 if(!window.engineReady)return
 const reset=!running||level.seed!==v.level.seed||v.time<time
 if(reset){level=v.level;start(level)}
 receiveState(v)
 if(reset&&hq){cam={x:hq.x,y:hq.y};selection=[hq]}
}
function unmount(){running=false;latest=null}
