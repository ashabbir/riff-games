// Each side has its own economy, vision and HQ. Evaluate the shared unit logic
// from the owner's perspective, then restore that side's state.
function duelGame(starts){
  const sides=starts.map(({x,y})=>{
    const base=spawn("HQ",x,y);
    for(let j=-2;j<=1;j++)spawn("Bot",x+j,y+2);
    for(let j=-1;j<=1;j++)spawn("Marine",x+j,y-2);
    for(const u of units)if(u.owner===undefined)u.owner=base.id;
    return {hq:base,ore:260,gas:30,tech:false,shield:180,freeDefenses:2,kills:0,
      visible:new Set(),fog:new Set(),notice:level.name+" · Destroy the rival HQ",until:7};
  });
  for(const {x,y} of landingZones){
    for(let i=-1;i<=1;i++)spawn("Ore",x-4,y+i);
    spawn("Gas",x+4,y);
  }
  for(const [x,y] of [[46,48],[50,48],[48,46],[48,50]])spawn(y===48?"Gas":"Ore",x,y);
  function use(side){
    ({hq,ore,gas,shield,freeDefenses,kills,tech,visible,fog,notice,until}=side);
    for(const u of units)u.enemy=!u.resource&&u.owner!==hq.id;
  }
  function save(side){
    Object.assign(side,{ore,gas,shield,freeDefenses,kills,tech,visible,fog,notice,until});
  }
  function sight(){
    for(const s of sides){use(s);reveal();save(s)}
  }
  sight();
  function act(c,i){
    const s=sides[i];use(s);
    const count=units.length;
    command(c);
    for(const u of units.slice(count))u.owner=s.hq.id;
    save(s);
  }
  function step(d){
    time+=d;
    if(Math.floor(time*5)!==Math.floor((time-d)*5))sight();
    const walls=blocked();
    for(const s of sides){
      use(s);
      for(const u of units)if(u.owner===hq.id) updateUnit(u,d,walls);
      save(s);
    }
    for(const shot of shots){
      if((shot.age+=d)<shot.duration)continue;
      const attacker=sides.find(s=>s.hq.id===shot.source.owner);
      const defender=sides.find(s=>s!==attacker);
      use(defender);
      shot.source.enemy=true;
      for(const v of units){
        if(v.owner!==defender.hq.id||v.hp<=0)continue;
        if(v!==shot.t&&!(shot.splash&&dist(v,shot.t)<1.6))continue;
        const protection=v===hq?Math.min(shield,shot.damage):0;
        shield-=protection;
        v.hp-=shot.damage-protection;
        if(v.hp>0)react(v,shot.source);
        else {
          attacker.kills++;
          shot.source.enemy=false;
          credit(shot.source);
          shot.source.enemy=true;
        }
      }
      save(defender);
    }
    shots=shots.filter(s=>s.age<s.duration);
    units=units.filter(u=>u.hp>0);
    const health=sides.map(s=>Math.max(0,s.hq.hp)+s.shield);
    if(health.includes(0)||time>=level.minutes*60){
      const diff=health[0]-health[1]||sides[0].kills-sides[1].kills;
      endDuel(diff===0?-1:diff>0?0:1);
    }
  }
  function view(i){
    use(sides[i]);
    reveal();
    const state=snapshot();
    for(const u of state.units){
      if(u.enemy){u.target=null;u.path=[];u.queue=[];delete u.guard;delete u.rally;}
    }
    state.shots=state.shots.filter(s=>visible.has(idx(s))&&visible.has(idx(s.t)));
    return state;
  }
  return {command:act,tick:step,snapshot:view,scoreKills:i=>sides[i].kills}
}
