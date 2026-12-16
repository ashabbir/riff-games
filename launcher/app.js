const $=id=>document.getElementById(id)
const notice=text=>$('notice').textContent=text
const api=async path=>{
 const res=await fetch(runtime.origin+'/riff/'+path)
 if(!res.ok)throw Error('Server returned '+res.status)
 return res.json()
}
const live=runtime.origin.replace(/^http/,'ws')+'/riff/live'
const models={Human:'',Scripted:'',OpenAI:'gpt-4o',Gemini:'gemini-2.5-flash',Anthropic:'claude-sonnet-4-5',Ollama:'llama3.2','LM Studio':'local-model','External WS':''}
const isCloud=p=>['OpenAI','Gemini','Anthropic'].includes(p)
let tactical=false,pack,catalog=[],worker,port,session=0,players=[],agents=[],views=[],selected=0,phase='',turn=0,room='',seekJob
const historyKey='riff-replays:'+runtime.origin
const records=()=>JSON.parse(localStorage.getItem(historyKey)||'[]')
function button(title,fn){
 const b=document.createElement('button');b.textContent=title;b.onclick=fn;return b
}
function item(parent,text,...buttons){
 const el=document.createElement('div');el.className='item';el.append(text,...buttons);$(parent).append(el)
}
function page(id,nav='library'){
 $('secret').value=''
 if(!$('playing').hidden){$('playing').hidden=true;window.riff.home()}
 for(const key of ['home','details','list','match','aiPage'])$(key).hidden=key!==id
 for(const key of ['library','installed','online','records','aiNav'])$(key).classList.toggle('active',nav===key)
}
function stop(){
 sound.stop()
 tactical=false;session++;worker?.terminate();seekJob?.terminate();worker=seekJob=null
 port?.postMessage({close:true});port?.close();port=null
 for(const [p,a] of agents.entries()){
  a?.channel?.close()
  if(a?.provider==='External WS')window.riff.agent(p,null)
 }
 agents=[];views=[];players=[];phase=''
 $('viewport').replaceChildren();notice('')
}
let preferences={profiles:[],seats:['Human','Scripted'],interval:5,accounts:[]}
function slot(i){
 const el=document.createElement('div'),label=document.createElement('label'),select=document.createElement('select')
 el.className='slot';label.textContent='●  Seat '+(i+1)
 label.append(select);el.append(label);$('slots').append(el)
 select.onchange=async()=>{
  preferences.seats[i]=select.value
  if(window.riff.profiles)await window.riff.profiles({op:'seat',i,value:select.value})
 }
 return {el,select,read:()=>preferences.profiles.find(a=>a.provider===select.value)||{provider:select.value}}
}
const slots=[slot(0),slot(1)]
$('mode').onchange=()=>slots[1].el.hidden=$('mode').value!=='local'
$('interval').oninput=()=>$('seconds').value=$('interval').value+'s'
$('interval').onchange=()=>window.riff.profiles({op:'interval',value:+$('interval').value})
function showSettings(){
 $('profiles').replaceChildren()
 for(const {provider,model} of preferences.profiles){
  item('profiles',provider+' · '+model,button('Edit',()=>{
   $('provider').value=provider;editProfile()
  }),button('Remove',async()=>{
   if(!confirm('Remove '+provider+' and its saved key from this Mac?'))return
   await changeProfile({op:'remove',provider})
  }))
 }
 if(!preferences.profiles.length)$('profiles').textContent='No arena profiles yet.'
 slots.forEach(({select},i)=>{
  select.replaceChildren(new Option('Human','Human'),new Option('Scripted','Scripted'))
  for(const a of preferences.profiles)select.add(new Option(a.provider+' · '+a.model,a.provider))
  select.add(new Option('External WS','External WS'))
  select.value=preferences.seats[i]
  if(select.selectedIndex<0)select.selectedIndex=i
 })
 $('interval').value=preferences.interval;$('interval').oninput()
 $('cliAccounts').replaceChildren()
 for(const [id,name] of [['codex','ChatGPT / Codex'],['gemini','Google / Gemini']]){
  const enabled=preferences.accounts.includes(id)
  item('cliAccounts',name,button(enabled?'Disable':'Connect & enable',async()=>{
   try{
    if(!enabled){
     let status=await window.opponent.status(id)
     if(status==='login')status=await window.opponent.login(id)
     if(status!=='ready')return notice(status==='missing'?'Install the '+name+' CLI first.':'Could not connect · '+status)
    }
    await changeProfile({op:'account',id,enabled:!enabled})
   }catch(e){notice(e.message)}
  }))
 }
 editProfile()
}
function editProfile(){
 const p=$('provider').value,a=preferences.profiles.find(a=>a.provider===p)
 $('secretLabel').hidden=!isCloud(p);$('secret').value=''
 $('model').value=a?.model||models[p];$('strategy').value=a?.persona||''
 $('profileStatus').textContent=''
}
for(const p of Object.keys(models))if(models[p])$('provider').add(new Option(p,p))
$('provider').onchange=editProfile
async function changeProfile(options){
 preferences=await window.riff.profiles(options)
 showSettings()
}
$('saveProfile').onclick=async()=>{
 const provider=$('provider').value
 $('saveProfile').disabled=true
 try{
  await changeProfile({op:'save',provider,model:$('model').value.trim(),key:$('secret').value.trim(),persona:$('strategy').value.trim()})
  $('profileStatus').textContent=provider+' saved. Select it in either seat.'
 }catch(e){$('profileStatus').textContent=e.message}
 finally{$('secret').value='';$('saveProfile').disabled=false}
}
$('aiNav').onclick=$('manageAI').onclick=()=>{stop();page('aiPage','aiNav');showSettings()}
showSettings()
if(window.riff?.profiles)changeProfile({op:'list'}).catch(e=>notice(e.message))
let downloaded=new Set(),installedOnly=false
const pending=new Set()
async function loadGame(){
 const data=await window.riff.load(pack.hash)
 Object.assign(pack,data)
 $('start').disabled=false
}
async function install(game){
 if(pending.has(game.hash))return
 pending.add(game.hash);notice('');library()
 try{
  await window.riff.download(game.hash)
  if(game.hash===pack.hash)await loadGame()
  downloaded.add(game.hash)
 }catch(e){notice(e.message)}
 finally{pending.delete(game.hash);library()}
}
$('download').onclick=()=>install(catalog.find(g=>g.playable&&g.id!=='core.billionaire-wars'))
$('legacy').onclick=async()=>{
 try{
  await window.riff.legacy(catalog.find(g=>g.id==='core.marsx'&&g.playable).hash)
  $('playing').hidden=false
 }catch(e){notice(e.message)}
}
$('closeGame').onclick=()=>window.riff.home()
$('brand').onclick=()=>mainMenu()
window.riff?.onHome?.(()=>{$('playing').hidden=true;mainMenu()})
$('arena').onclick=()=>choose(catalog.find(g=>g.playable&&g.id!=='core.billionaire-wars'))
$('fightOpen').onclick=async()=>{
 const game=catalog.find(g=>g.playable&&g.id==='core.billionaire-wars')
 if(!downloaded.has(game.hash))await install(game)
 if(downloaded.has(game.hash))await choose(game)
}
const originalHint=$('hint').textContent
$('format').onchange=formatFight
$('mode').addEventListener('change',()=>{if(fighting())formatFight()})
async function choose(game,open=true){
 if(!game)return
 pack={meta:game,hash:game.hash}
 $('start').disabled=true
 const fight=fighting()
 $('map').length=1
 ;(game.maps||[]).forEach((name,i)=>$('map').add(new Option(name,i)))
 $('mapLabel').hidden=!game.maps?.length
 $('matchTitle').textContent=game.name
 $('marsGuide').hidden=fight
 $('fightGuide').hidden=$('fightOptions').hidden=!fight
 $('match').classList.toggle('fighting',fight)
 $('hint').textContent=fight?'A D W move · J K L attacks · S X guard · U I O special / EX / break · F finish':originalHint
 if(fight){
  for(const p of [0,1]){
   const field=$('fighter'+p)
   if(!field.length){game.fighters.forEach((name,i)=>field.add(new Option(name,i)));field.selectedIndex=p}
  }
  formatFight()
 }
 if(open)page('details')
 if(downloaded.has(game.hash))await loadGame()
}
function library(){
 filterArcade()
 const term=$('search').value.trim().toLowerCase(),filter=$('filter').value
 $('welcome').hidden=installedOnly||!!term||filter!=='All games'
 $('libraryTitle').textContent=installedOnly?'Installed games':'Browse games'
 $('packs').replaceChildren()
 $('wars').hidden=$('cover').hidden=true
 for(const game of catalog){
  const cached=downloaded.has(game.hash),busy=pending.has(game.hash)
  if(installedOnly&&!cached)continue
  if(![game.name,game.id,...game.tags].join(' ').toLowerCase().includes(term))continue
  if(!['All games',...game.tags,game.playable?'AI-ready':'',game.clock==='turn_locked'?'Turn-based':'',game.renderer==='2d_canvas'?'2D':'3D'].includes(filter))continue
  if(game.playable&&game.id==='core.billionaire-wars'){
   $('wars').hidden=false
   $('fightOpen').disabled=busy
   $('fightOpen').textContent=cached?'Set up fight':busy?'Downloading…':'↓   Download'
  }else if(game.playable){
   $('cover').hidden=false
   $('edition').textContent='RIFF ORIGINAL   /   V'+game.version+(cached?'    ·    INSTALLED ✓':'')
   $('download').hidden=cached
   $('download').disabled=busy
   $('download').textContent=busy?'Downloading…':'↓   Download'
   $('legacy').hidden=!cached||game.id!=='core.marsx'
   $('arena').hidden=!cached
  }else{
   const download=button(cached?'Downloaded ✓':busy?'Downloading…':'Download ↓',()=>install(game))
   download.disabled=busy||cached
   item('packs',game.name+' · v'+game.version+' · '+game.creator+' · Download only',download)
  }
 }
 $('empty').hidden=!$('arcade').hidden||!$('wars').hidden||!$('cover').hidden||!!$('packs').children.length
 $('empty').textContent=installedOnly&&!downloaded.size?'Download a game from Games to see it here.':'No games match your search.'
}
function mainMenu(installed=false){
 stop();installedOnly=installed
 $('search').value='';$('filter').selectedIndex=0
 page('home',installed?'installed':'library');library()
}
$('search').oninput=$('filter').onchange=library
$('library').onclick=$('leave').onclick=()=>mainMenu()
$('installed').onclick=()=>mainMenu(true)
for(const b of document.querySelectorAll('.back'))b.onclick=()=>mainMenu()
$('online').onclick=()=>{
 stop();page('list','online');$('heading').textContent='Live rooms';$('join').hidden=false
 $('rows').textContent='Finding public rooms…'
 const s=new WebSocket(live)
 s.onopen=()=>s.send(JSON.stringify({op:'catalog'}))
 s.onmessage=e=>{
  const list=JSON.parse(e.data).rooms;s.close()
  $('rows').textContent=list.length?'':'No open rooms. Create a public room in the library.'
  for(const {hash,id,open} of list){
   const game=catalog.find(g=>g.playable&&g.hash===hash)
   if(!game)continue
   const enter=async op=>{await choose(game,false);await start(op,id)}
   item('rows',game.name+' · '+id,...(open?[button('Join',()=>enter('join'))]:[]),button('Watch',()=>enter('watch')))
  }
 }
}
$('records').onclick=()=>{
 stop();page('list','records');$('heading').textContent='Match replays';$('join').hidden=true
 $('rows').textContent=records().length?'':'Completed matches will appear here.'
 for(const {id,date,result} of records())item('rows',date+' · '+result,button('Review',()=>review(id)),button('Save .riffrep',async()=>{
  const a=document.createElement('a');a.download=id+'.riffrep'
  a.href=URL.createObjectURL(new Blob([JSON.stringify(await readReplay(id))]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }))
}
$('start').onclick=()=>start('create')
$('enter').onclick=()=>start('join',$('code').value.trim())
$('watch').onclick=()=>start('watch',$('code').value.trim())
$('invite').onclick=async()=>{try{await navigator.clipboard.writeText(room);notice('Invite copied')}catch{notice(room)}}
function frame(observeOnly,receive){
 const f=document.createElement('iframe')
 f.sandbox='allow-scripts';f.hidden=observeOnly
 f.srcdoc=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'none'; script-src 'nonce-riffFrame' blob:; style-src 'unsafe-inline'; img-src blob: data:"><style>html,body,canvas{display:block;width:100%;height:100%;margin:0;background:#0a111e;overflow:hidden}</style><canvas></canvas><script nonce="riffFrame">${runtime.frame}<\/script>`
 const channel=new MessageChannel()
 channel.port1.onmessage=({data})=>receive(data)
 f.onload=()=>f.contentWindow.postMessage({geometry:runtime.geometry,core:runtime.core,three:runtime.three,renderer:pack.renderer,adapter:pack.adapter,observeOnly},'*',[channel.port2])
 $('viewport').append(f)
 return channel.port1
}
function setup(){
 page('match');$('scrub').hidden=true;$('invite').hidden=true
 $('perspective').replaceChildren();$('clock').textContent='Connecting'
 for(const id of ['observation','summary','actions','telemetry','economy'])$(id).textContent=''
 port=frame(false,msg=>{
  if(msg.error)notice(msg.error)
  if(msg.command)human(msg.command)
  if(msg.menu)mainMenu()
 })
}
function configure(p,options){
 const a=agents[p]={...options,history:[],due:0,paused:false,busy:false,latency:'',actions:'',text:'',summary:''}
 a.channel=frame(true,msg=>{
  if(msg.error)return notice(msg.error)
  if(typeof msg.text!=='string')return
  a.observing=false
  if(a.queued){
   const observe=a.queued;a.queued=null
   a.observing=true;a.channel.postMessage({observe,player:p})
  }
  a.text=msg.text.slice(0,32000)
  decide(p,a)
  if(p===selected)inspect()
 })
 $('perspective').add(new Option('Seat '+(p+1)+' · '+a.provider,p))
}
async function start(op,id){
 if(!pack)return notice('Server unavailable')
 if(!pack.renderer){await install(pack);if(!pack.renderer)return}
 stop()
 const online=$('mode').value!=='local'
 const configs=op==='watch'?[]:slots.slice(0,online||op==='join'?1:2).map(s=>s.read())
 if(!fighting()&&configs.length===2&&configs.every(a=>a.provider==='Human'))return notice('Select an online room for two humans.')
 try{
  // Only the launcher settings screen handles credentials.
  setup()
  tactical=fighting()&&op==='create'&&!online&&$('fightClock').selectedIndex===1
  if(tactical&&configs.some(a=>a.provider==='Human')){page('details');return notice('Choose two AI seats for 30-frame turns.')}
  const local=!tactical&&fighting()&&op==='create'&&!online&&pack.hash===runtime.fightHash&&configs.every(a=>['Human','Scripted'].includes(a.provider))
  const request={op,id,hash:pack.hash,online,config:fighting()?{...fightOptions(),tactical}:undefined,map:$('map').value===''?undefined:Number($('map').value),listed:$('mode').value==='public'}
  const current=session
  let resume
  function connect(){
   worker?.terminate()
   worker=new Worker(local?'fight-worker.js':'worker.js')
   worker.onmessage=({data:m})=>{
    if(m.closed&&!resume&&phase!=='GAME_OVER')notice('Connection closed')
    if(m.closed&&resume&&phase!=='GAME_OVER'){
     phase='PAUSED';notice('Reconnecting…')
     setTimeout(()=>{if(session===current)connect()},1500)
    }
    if(m.id){
     room=m.id;resume=m.resume
     if(!$('perspective').options.length){
      players=m.players
      const seats=players.length?players:[0]
      seats.forEach((p,i)=>configure(p,configs[i]||{provider:'Spectator'}))
      selected=seats.find(p=>agents[p].provider==='Human')??seats[0]
      if(seats.some(p=>agents[p].provider==='Human')){
       for(const option of Array.from($('perspective').options))if(+option.value!==selected)option.remove()
      }
      $('perspective').value=selected
      $('invite').hidden=op!=='create'||(!online&&(local||!fighting()))
     }
     worker.postMessage({op:'ready'})
    }
    if(m.state){
     phase=m.state;$('clock').textContent=phase
     if(phase==='CONNECTING')notice('Waiting for second seat · '+room)
     if(phase==='PLAYING'){notice('');sound.start(fighting()?4:3)}
     else sound.stop()
    }
    if(m.turn!=null)turn=m.turn
    if(m.view)update(m.player,m.view)
    if(m.rejected&&!fighting())notice('Seat '+(m.player+1)+' · '+m.rejected+' unavailable. Check resources, supply and production.')
    if(m.error)notice(m.error)
    if(m.replay){
     sound.finish(m.winner===selected)
     if(m.localReplay){
      try{localStorage.setItem('riff-local-'+m.replay,JSON.stringify(m.localReplay))}
      catch{notice('Local replay storage full');return}
     }
     if(fighting()&&views[0]?.ladder&&m.winner===0)localStorage.setItem('riff-wars-cleared','1')
     for(const old of records().slice(49))localStorage.removeItem('riff-local-'+old.id)
     const result=pack.meta.name+' · '+(m.winner===-1?'Draw':'Seat '+(m.winner+1)+' wins')
     notice(result+' · Replay saved')
     localStorage.setItem(historyKey,JSON.stringify([{id:m.replay,date:new Date().toLocaleString(),result},...records()].slice(0,50)))
    }
   }
   worker.postMessage({connect:live,request:resume?{op:'join',id:room,resume,hash:pack.hash}:request})
  }
  connect()
 }catch(e){notice(e.message)}
}
function update(p,v){
 if(p===selected&&phase==='PLAYING')sound.match(v)
 views[p]=v
 const a=agents[p]
 if(!a)return
 if(a.observing)a.queued=v
 else{a.observing=true;a.channel.postMessage({observe:v,player:p})}
 if(p!==selected)return
 port.postMessage({view:v})
 $('clock').textContent=phase+' · '+Math.floor(v.tick/pack.meta.tickRate)+'s'
 $('economy').textContent=fighting()?(v.ladder?'Ladder '+(v.bout+1)+'/4':'Versus')+' · '+pack.meta.maps[v.stage]:v.minerals+' ore  /  '+v.gas+' gas  /  '+v.used+' of '+v.cap+' supply'
}
function inspect(){
 const a=agents[selected]
 $('pause').hidden=['Human','Spectator'].includes(a.provider)
 $('pause').textContent=a.paused?'Resume':'Override'
 $('observation').textContent=a.sent||a.text
 $('summary').textContent=a.memory||'Awaiting orders'
 $('actions').textContent=a.actions
 $('telemetry').textContent=a.latency
 $('hint').hidden=!(a.provider==='Human'||a.paused)
}
$('perspective').onchange=()=>{
 selected=Number($('perspective').value);inspect()
 if(views[selected])update(selected,views[selected])
}

$('pause').onclick=()=>{
 const a=agents[selected];a.paused=!a.paused;a.generation=(a.generation||0)+1
 a.sent='';inspect()
}
function dispatch(p,commands){
 if(!players.includes(p)||phase!=='PLAYING')return
 if(p===selected&&commands.length&&(agents[p].provider==='Human'||agents[p].paused))sound.note(350,fighting()?110:580,.13,'triangle')
 worker.postMessage({player:p,commands,tick:views[p]?.tick})
 agents[p].actions=JSON.stringify(commands,null,1)
 if(p===selected)inspect()
}
function human(c){
 const a=agents[selected]
 if(a&&(a.provider==='Human'||a.paused))dispatch(selected,[c])
}
function scripted(v){
 const mine=v.units.filter(u=>!u.enemy)
 const h=mine.find(u=>u.k==='HQ'),ore=mine.find(u=>u.k==='Ore')
 if(!h)return []
 const batch=[],bots=mine.filter(u=>u.k==='Bot'),army=mine.filter(u=>u.k==='Marine')
 const workers=bots.filter(u=>!u.mine&&!u.queue.length)
 if(workers.length&&ore)batch.push({action:'Move',ids:workers.map(u=>u.id),target:ore.id,x:ore.x,y:ore.y})
 const camp=mine.find(u=>u.k==='Camp')
 const builder=bots.find(u=>!u.queue.length)
 const site=(action,offset)=>({action,ids:[builder.id],x:h.x+offset,y:h.y+(Math.floor(v.time)%7)-3})
 if(!camp&&builder&&v.ore>=110)batch.push(site('Camp',2))
 else if(v.used>=v.cap&&builder&&v.ore>=60&&!mine.some(u=>u.k==='Solar'&&u.progress<1))batch.push(site('Solar',3))
 else if(camp?.progress===1&&v.ore>=45&&v.used<v.cap)batch.push({action:'Marine',ids:[camp.id]})
 if(army.length>=6&&Math.floor(v.time)%4===0){
  const target=v.enemies.find(u=>u.k==='HQ')||v.enemies[0]
  batch.push({action:target?'Attack':'Move',ids:army.map(u=>u.id),target:target?.id,x:Math.round(target?.x??96-h.x),y:Math.round(target?.y??96-h.y)})
 }
 return batch
}
async function decide(p,a){
 const now=Date.now(),v=views[p],generation=a.generation
 if(tactical&&(v.tick%30!==0||a.committed===v.tick||!['Fight','Finish Him!'].includes(v.phase)))return
 if(!players.includes(p)||phase!=='PLAYING'||a.provider==='Human'||a.paused||a.busy||now<a.due||pack.meta.clock==='turn_locked'&&turn!==p)return
 const interval=Number($('interval').value)*1000
 a.busy=true;a.sent=a.text;a.memory=a.history.join('\n')
 a.due=now+(a.provider==='Scripted'?(fighting()?fightDelay(v):1000):interval)
 try{
  let commands
  if(a.provider==='Scripted')commands=fighting()?fightBot(v):scripted(v)
  else{
   const prompt=[pack.rules,a.persona,'Reply only with a JSON object {"commands":[...]}. Each command matches '+JSON.stringify(pack.schema),'Recent strategy',a.memory,'Observation',a.sent].join('\n')
   if(a.provider==='External WS'){
    const result=await window.riff.agent(p,{prompt})
    a.latency=result.url;commands=result.commands
   }else{
    const result=await window.riff.ai({provider:a.provider,model:a.model,prompt,interval})
    if(result.wait){a.due=Date.now()+result.wait+100;return}
    if(result.limited)throw Error('Rate limited · paused for at least 60s')
    a.latency=(Date.now()-now)+' ms · '+result.tokens+' tokens'
    commands=JSON.parse(result.text).commands
   }
  }
  if(agents[p]!==a||a.paused||a.generation!==generation||phase!=='PLAYING')return
  if(!Array.isArray(commands)||commands.length>16||commands.some(c=>!c||typeof c.action!=='string'))throw Error('Invalid AI commands')
  const wait=commands.find(c=>c.action==='wait_and_observe')
  if(wait)a.due=Math.max(a.due,Date.now()+Math.min(30,Number(wait.seconds)||0)*1000)
  if(tactical&&Array.isArray(commands)&&!commands.length)commands=[{action:'defend',guard:'stand_block'}]
  if(fighting()&&commands.length){
   const c=commands[0]
   if(!pack.schema.oneOf.some(rule=>Object.keys(c).length===rule.required.length&&rule.required.every(k=>rule.properties[k].enum?.includes(c[k])||rule.properties[k].const===c[k]&&c[k]!==undefined)))throw Error('Invalid fighting move')
   commands=[c]
  }
  if(commands.length){a.committed=v.tick;dispatch(p,commands)}
  a.history.push(fighting()?v.round+' · '+commands.map(c=>c.action).join(', '):Math.floor(v.tick/20)+'s · '+v.minerals+'m '+v.gas+'g · '+v.enemies.length+' threats · '+(commands.map(c=>c.unit_type||c.structure_type||c.order||c.action).join(', ')||v.order))
  if(a.history.length>5)a.history.shift()
 }catch(e){a.paused=true;a.latency=e.message}
 finally{a.busy=false;if(agents[p]===a&&p===selected)inspect()}
}
async function readReplay(id){
 const local=localStorage.getItem('riff-local-'+id)
 return local?JSON.parse(local):api('replay/'+id)
}
// No fresh snapshots arrive while both models are thinking at a stopped clock.
setInterval(()=>{
 if(tactical&&phase==='PLAYING')agents.forEach((a,p)=>{
  if(a?.text&&views[p]&&!a.observing)decide(p,a)
 })
},100)
async function review(id){
 stop()
 if(!pack)return notice('Server unavailable')
 const rep=await readReplay(id)
 const target=runtime.olderFights.includes(rep.hash)?runtime.fightHash:rep.hash
 const game=catalog.find(g=>g.playable&&g.hash===target)
 if(!game)return notice('Replay needs another pack version')
 if(target!==pack.hash)await choose(game,false)
 if(!pack.renderer){await install(pack);if(!pack.renderer)return}
 setup();phase='REPLAY';selected=0;configure(0,{provider:'Spectator'})
 const scrub=$('scrub');scrub.hidden=false;scrub.max=rep.ticks;scrub.value=0
 scrub.onchange=()=>{
  seekJob?.terminate();const local=!!localStorage.getItem('riff-local-'+id)&&target===runtime.fightHash
  seekJob=new Worker(local?'fight-worker.js':'worker.js')
  seekJob.onmessage=({data})=>{if(data.view)update(0,data.view);if(data.error)notice(data.error)}
  seekJob.postMessage(local?{seek:rep,tick:Number(scrub.value)}:{connect:live,request:{op:'seek',hash:pack.hash,replay:id,tick:Number(scrub.value)}})
 }
 scrub.onchange()
}
async function boot(){
 try{
  ;[pack,catalog]=await Promise.all([api('active'),api('packs')])
  $('status').textContent=runtime.dev?'●  Workbench':'●  Server online'
  downloaded=new Set(await window.riff.installed())
  $('gameName').textContent=pack.meta.name
  try{await choose(catalog.find(g=>g.hash===pack.hash),false)}catch{downloaded.delete(pack.hash);notice('Please download the game again.')}
  if(pack.meta.id==='core.marsx')$('art').src=runtime.origin+'/images/marsx-cover.jpg'
  library()
 }catch{$('status').textContent='Server offline';setTimeout(boot,3000)}
}
boot()
if(runtime.dev)setInterval(async()=>{
 try{
  const active=await api('active')
  if(pack&&!catalog.some(g=>g.hash===active.hash))location.reload()
 }catch{/* Server restarts on a validated change. */}
},1200)
