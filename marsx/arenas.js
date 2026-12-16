// Shared deterministic terrain. The server alone chooses which landing zones are occupied.
const arenaNames=["Caldera","Split Ridge","Dust Islands","Twin Moons","Red Delta",
  "The Narrows","Iron Crown","Shard Field","Fault Lines","Olympus Gate","Three Bridges","Twin Craters","Broken Spine"];
const landingZones=[[12,12],[48,10],[83,12],[85,48],[83,83],[48,85],[12,83],[10,48]].map(([x,y])=>({x,y}));
function arenaTerrain(index){
  const obstacles=new Set(),rand=seeded(7219+index*353);
  const relief=[
    (x,y,r)=>Math.abs(r-21)<2 && Math.min(Math.abs(x),Math.abs(y))>5,
    (x,y)=>Math.abs(x-6*Math.sin(y*.15))<2 && Math.abs(y)>5 && Math.abs(y)<35,
    (x,y)=>Math.hypot(Math.abs(x)-18,Math.abs(y)-18)<6,
    (x,y)=>Math.abs(Math.hypot(Math.abs(x)-18,y)-12)<2&&Math.abs(y)>4,
    (x,y)=>Math.abs(Math.abs(x)-Math.abs(y*.72))<1.6&&Math.abs(y)>7&&Math.abs(y)<28,
    (x,y)=>Math.abs(x)<16&&Math.abs(y)>5&&Math.abs(y)<12,
    (x,y,r)=>Math.abs(r-28)<2&&Math.abs(Math.sin(Math.atan2(y,x)*5))>.48,
    (x,y)=>Math.abs((x+48)%16-8)<2&&Math.abs((y+x*.5+80)%20-10)<5,
    (x,y)=>Math.abs(Math.abs(x+y*.38)-12)<1.7&&Math.abs(y)>6&&Math.abs(y)<30,
    (x,y)=>Math.abs(Math.max(Math.abs(x),Math.abs(y))-24)<2&&Math.min(Math.abs(x),Math.abs(y))>6,
    (x,y)=>Math.abs(x)<3&&Math.abs(y)>4&&Math.abs(Math.abs(y)-26)>3,
    (x,y)=>Math.abs(Math.hypot(Math.abs(x)-21,y)-14)<1.6&&Math.abs(x)>10&&Math.abs(y)>4,
    (x,y)=>Math.abs(x+y)<3&&Math.abs(x)>5&&Math.abs(Math.abs(x)-24)>4
  ][index];
  for(let x=1;x<95;x++)for(let y=1;y<95;y++){
    const dx=x-47.5,dy=y-47.5;
    if(relief(dx,dy,Math.hypot(dx,dy)))obstacles.add(y*96+x);
  }
  for(let j=0;j<105;j++){
    const x=1+Math.floor(rand()*93), y=1+Math.floor(rand()*93);
    for(const d of [0,1,96,97])obstacles.add(y*96+x+d);
  }
  for(const i of obstacles){
    const x=i%96,y=Math.floor(i/96);
    if(landingZones.some(p=>Math.hypot(x-p.x,y-p.y)<10)||
       Math.hypot(x-48,y-48)<5)obstacles.delete(i);
  }
  return obstacles;
}
