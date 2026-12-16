// Orthographic projection matches the grid used by selection and pathfinding.
let world
import('./three.module.min.js').then(async T=>{
 const {RoundedBoxGeometry}=await import('./rounded.js')
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.setClearColor(0x140e1d)
 canvas.before(renderer.domElement)
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,180)
 const sun=new T.DirectionalLight(0xffdbaf,3.65)
 sun.position.set(-6,14,32)
 sun.target.position.set(22,0,22)
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-29,right:29,top:29,bottom:-29,near:1,far:75})
 sun.shadow.mapSize.set(2048,2048)
 sun.shadow.normalBias=.024
 scene.add(sun,sun.target,new T.HemisphereLight(0xbdcadf,0x9a553b,.88))
 const rim=new T.DirectionalLight(0x94b8dd,1.12)
 rim.position.set(6,3,-10);scene.add(rim)
 let mask=new T.DataTexture(new Uint8Array(N*N),N,N,T.RedFormat)
 mask.magFilter=mask.minFilter=T.LinearFilter
 // A persistent ground layer lets stains follow the dunes and fog.
 const stains=document.createElement("canvas")
 stains.width=stains.height=2048
 const blood=stains.getContext("2d"), footprints=new T.CanvasTexture(stains)
 footprints.flipY=false
 const fragments=[], remains=[]
 const sand=new T.MeshStandardMaterial({roughness:.98,flatShading:true})
 const groundTint=new T.Color(0xffffff),padCenter=new T.Vector2(22,22)
 sand.onBeforeCompile=shader=>{
 shader.uniforms.groundTint={value:groundTint}
 shader.uniforms.padCenter={value:padCenter}
 shader.uniforms.stains={value:footprints}
 shader.uniforms.vision={value:mask}
 shader.vertexShader='varying vec3 groundPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngroundPos=position;')
 shader.fragmentShader=`
 varying vec3 groundPos;
 uniform sampler2D vision;
 uniform vec3 groundTint;
 uniform vec2 padCenter;
 uniform sampler2D stains;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){
   vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
 }
 `+shader.fragmentShader.replace('#include <color_fragment>',`
 vec2 p=groundPos.xz;
 vec2 drift=p+noise(p*.72)*.5;
 float bed=noise(drift*.49)*.52+noise(drift*1.36)*.28+noise(p*4.)*.15+noise(p*13.)*.05;
 float veins=abs(noise(drift*3.6)-.5);
 float grit=noise(p*80.);
 float ridges=sin(29.*drift.x+8.*p.y+noise(p*5.)*2.);
 vec3 basalt=vec3(.064,.037,.032);
 vec3 oxide=vec3(.46,.147,.062);
 diffuseColor.rgb=mix(basalt,oxide,smoothstep(.2,.77,bed));
 diffuseColor.rgb*=.61+.56*grit+.3*noise(p*18.)+.10*ridges;
 diffuseColor.rgb*=mix(.54,1.,smoothstep(.0,.064,veins));
 diffuseColor.rgb=mix(diffuseColor.rgb,groundTint*bed,groundTint.r<.99?.64:0.);
 float pad=length(p-padCenter);
 if(${N}.0<50.)diffuseColor.rgb*=mix(.42,1.,smoothstep(.75,2.,pad));
 float stain=texture2D(stains,(p+.5)/${N}.0).a;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.127,.002,.005)*(.35+grit),stain);
 `).replace('#include <opaque_fragment>',`
 float visibility=texture2D(vision,(groundPos.xz+.5)/${N}.0).r;
 vec3 darkSide=vec3(.009,.005,.018)+outgoingLight*vec3(.065,.065,.15);
 outgoingLight=mix(darkSide,outgoingLight,smoothstep(.0,1.,visibility));
 #include <opaque_fragment>`)
 }
 sand.customProgramCacheKey=()=>String(N)
 const geo={box:new RoundedBoxGeometry(1,1,1,1,.14),armor:new T.IcosahedronGeometry(.5,1),limb:new T.CapsuleGeometry(.5,.78,3,9),round:new T.CylinderGeometry(.5,.5,1,20),point:new T.ConeGeometry(.5,1,12),rock:new T.DodecahedronGeometry(.5),orb:new T.SphereGeometry(.5,14,10),ring:new T.TorusGeometry(.5,.012,6,64)}
 const steel=0xb1ada1,ink=0x252728,red=0x9b4423,cyan=0x49c7eb,lime=0xa8bb54,violet=0xb83262
 const mats=new Map()
 const surface=new Uint8Array(256*256*4), grit=seeded(110)
 for(let j=0;j<surface.length;j+=4){
   const x=(j/4)%256,y=Math.floor(j/1024)
   const v=(x%64<2||y%128<2)?83:grit()<.025?98:186+grit()*69
   surface.set([v,v,v,255],j)
 }
 const wear=new T.DataTexture(surface,256,256)
 wear.magFilter=wear.minFilter=T.LinearFilter
 wear.generateMipmaps=true;wear.minFilter=T.LinearMipmapLinearFilter;wear.needsUpdate=true
 function material(color){
  if(!mats.has(color)){
   const neon=[cyan,lime,violet].includes(color)
   mats.set(color,new T.MeshStandardMaterial({color,map:neon?null:wear,bumpMap:neon?null:wear,bumpScale:.0025,roughness:color===steel?.42:color===0x631021?.19:.61,metalness:color===steel?.51:.14,emissive:neon?color:0,emissiveIntensity:neon?.56:0}))
  }
  return mats.get(color)
 }
 function part(group,shape,color,x,y,z,w,h,d=w){
  const m=new T.Mesh(geo[shape],material(color))
  m.position.set(x,y,z);m.scale.set(w,h,d)
  m.castShadow=shape!=='ring';m.receiveShadow=true;group.add(m)
  return m
 }
 const flareMaterial=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:'varying vec2 v;void main(){v=uv;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);center.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*center;}',
   fragmentShader:'varying vec2 v;uniform vec3 tint;void main(){float d=length(v-.5)*2.;gl_FragColor=vec4(tint,pow(max(0.,1.-d),3.)*.86);}',
   uniforms:{tint:{value:new T.Color(cyan)}}})
 const flares=new Map(),plane=new T.PlaneGeometry()
 function halo(g,color,y,size){
  if(!flares.has(color)){const m=flareMaterial.clone();m.uniforms.tint.value.set(color);flares.set(color,m)}
  const m=new T.Mesh(plane,flares.get(color));m.position.y=y;m.scale.setScalar(size);g.add(m)
 }
 // Each limb spans two joint positions. Reuse unit-length shapes for the rig.
 function limb(parent,color,start,end,r,tip=false){
  const a=new T.Vector3(...start),b=new T.Vector3(...end)
  const d=b.clone().sub(a),mid=a.add(b).multiplyScalar(.5)
  const mesh=part(parent,tip?'point':'limb',color,mid.x,mid.y,mid.z,r,d.length()/(tip?1:1.78),r)
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())
  return mesh
 }
 function rig(parent,x,y,z){
   const joint=new T.Group();joint.position.set(x,y,z);parent.add(joint);return joint
 }
 function cyborg(g,heavy){
   const carbon=0x191d21,alloy=heavy?0x777c72:0x87898a,suit=0x394245,skin=0xa36c52
   g.userData.stride=[]
   const chest=rig(g,0,.63,0)
   g.userData.chest=chest
   const p=(...args)=>part(chest,...args)
   p('armor',carbon,0,-.04,0,.34,.23,.24)
   p('orb',suit,0,.17,0,.37,.43,.24)
   for(let j=0;j<3;j++)p('armor',alloy,0,.045+j*.061,.095,.245+j*.021,.095,.105)
   p('armor',alloy,0,.288,.036,.47,.27,.29)
   p('armor',carbon,0,.322,.176,.154,.115,.051)
   p('orb',cyan,0,.32,.203,.069,.064,.021)
   p('round',carbon,0,.413,0,.17,.126)
   const head=rig(chest,0,.53,.045)
   part(head,'orb',skin,0,.003,.028,.236,.268,.23)
   part(head,'armor',alloy,0,.062,-.018,.286,.213,.282)
   part(head,'armor',carbon,0,.012,.102,.245,.092,.099)
   part(head,'orb',cyan,0,.012,.144,.196,.027,.021)
   part(head,'armor',ink,0,-.078,.092,.18,.117,.13)
   for(let j=-2;j<=2;j++)part(head,'round',steel,j*.026,-.08,.152,.011,.046)
   for(const side of [-1,1]){
    part(head,'orb',red,side*.133,0,-.018,.046,.128,.135)
    limb(head,carbon,[side*.132,-.03,.02],[side*.091,-.112,.096],.037)
    p('round',ink,side*.129,.23,-.154,.12,.39)
    p('round',steel,side*.129,.38,-.154,.133,.056)
    p('armor',side===1?red:alloy,side*.257,.299,0,.229,.218,.27)
    p('armor',steel,side*.266,.34,.018,.208,.166,.264)
    const elbow=[side*.312,.087,.046],hand=[side*.144,.175,.283]
    limb(chest,carbon,[side*.222,.31,0],elbow,.139)
    p('orb',ink,...elbow,.136,.14,.13)
    limb(chest,alloy,elbow,hand,.144)
    limb(chest,red,[side*.323,.12,.102],[side*.2,.199,.254],.041)
    p('armor',carbon,...hand,.117,.147,.138)
    const leg=rig(g,side*.102,.573,0)
    const knee=rig(leg,side*.047,-.246,.035)
    g.userData.stride.push({leg,knee,side})
    limb(leg,suit,[0,.03,0],[side*.047,-.248,.045],.167)
    part(leg,'armor',alloy,side*.045,-.12,.049,.157,.238,.143)
    part(knee,'orb',carbon,0,0,0,.167,.143,.144)
    part(knee,'armor',red,0,.01,.068,.132,.116,.083)
    limb(knee,carbon,[0,0,0],[side*.028,-.25,-.04],.124)
    limb(knee,alloy,[0,-.041,.055],[side*.028,-.225,.022],.108)
    part(knee,'armor',ink,side*.024,-.27,.018,.163,.113,.252)
   }
   g.scale.setScalar(heavy?1.36:1.01)
 }
 function crawler(g,k){
   const shell=0x211b26,ribs=0x54414a,bone=0xd5b790,raw=0x711122
   const head=rig(g,0,.448,.4)
   g.userData.jaws=rig(head,0,-.109,.117)
   part(head,'orb',shell,0,.105,-.04,.48,.422,.68).rotation.x=.32
   part(head,'orb',0x110709,0,-.062,.211,.355,.303,.14)
   part(g.userData.jaws,'orb',raw,0,-.042,.091,.34,.128,.28)
   for(let j=-3;j<=3;j++){
    const x=j*.043
    limb(head,bone,[x,.026,.266],[x*.84,-.095+Math.abs(j)*.011,.308],.043,true)
    limb(g.userData.jaws,bone,[x,-.039,.19],[x*.91,.056,.205],.033,true)
   }
   for(let j=0;j<6;j++){
    const z=.23-j*.15, y=.49-j*.031
    part(g,'orb',j%2?shell:ribs,0,y,z,.71-j*.052,.41-j*.024,.36).rotation.x=.36
    limb(g,bone,[0,y+.117,z],[0,y+.438-j*.033,z-.29],.105,true)
   }
   for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      part(head,'orb',0xff3814,s*(.085+j*.047),.103+j*.03,.267-j*.047,.059,.039,.042)
      limb(g,ribs,[s*.14,.57,.21-j*.17],[s*.36,.234,.33-j*.17],.096)
    }
    limb(head,bone,[s*.207,.052,.078],[s*.3,-.106,.344],.116,true)
    limb(head,bone,[s*.29,-.098,.33],[s*.108,-.205,.436],.062,true)
    for(let j=0;j<3;j++){
      const leg=rig(g,s*.237,.346,(1-j)*.253)
      leg.rotation.y=s*(j-1)*.69
      limb(leg,shell,[0,0,0],[s*.363,.285,0],.145)
      limb(leg,ribs,[s*.352,.29,0],[s*.554,-.13,.03],.107)
      limb(leg,bone,[s*.55,-.105,.03],[s*.49,-.36,.15],.075,true)
      g.userData.legs.push(leg)
    }
    if(k==='Tank'){
      limb(g,bone,[s*.31,.51,.27],[s*.552,.92,.81],.173,true)
      part(g,'armor',0x695044,s*.28,.602,.086,.47,.31,.65)
    }
   }
   if(k==='Spit')part(g,'orb',lime,0,.507,-.425,.429,.467,.485)
   g.userData.wound=part(g,'orb',raw,0,.64,.12,.41,.11,.32)
   g.userData.wound.visible=false
 }
 function model(u){
  const g=new T.Group(),k=u.k
  const p=(...args)=>part(g,...args)
  const band=(color,y,w,h)=>p('round',color,0,y,0,w,h)
  if(k==='HQ'){
   band(ink,.065,1.92,.13);band(steel,.14,1.7,.06);band(ink,.18,1.46,.03)
   for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=Math.sin(a),z=Math.cos(a)
    p('box',ink,x*.89,.17,z*.89,.39,.12,.27).rotation.y=a
    p('box',i%3===0?cyan:steel,x*.97,.24,z*.97,.19,.032,.056).rotation.y=a
   }
   const ship=new T.Group();g.add(ship);g.userData.ship=ship
   const hull=(col,y,w,h)=>part(ship,'round',col,0,y,0,w,h)
   hull(steel,1.27,.57,1.72);hull(ink,.4,.6,.18)
   for(let i=0;i<8;i++)hull(0x56534f,.53+i*.17,.576,.012)
   hull(red,.72,.58,.11);hull(ink,1.95,.58,.14);hull(cyan,1.96,.59,.035)
   part(ship,'point',steel,0,2.45,0,.57,.66)
   for(let j=0;j<4;j++){
    const a=new T.Group();ship.add(a);a.rotation.y=j*Math.PI/2
    part(a,'box',ink,.35,.54,0,.11,.73,.1).rotation.z=.34
    part(a,'box',steel,.34,.68,0,.14,.55,.07).rotation.z=.39
    part(a,'box',red,.43,.24,0,.21,.09,.18)
    part(a,'box',ink,.3,1.7,0,.06,.35,.14).rotation.z=.25
   }
   halo(ship,0xff751e,.15,.78)
  }else if(k==='Ore'||k==='Gas'){
   for(let i=0;i<9;i++)p('rock',0x473936,.36*Math.cos(i*2.4),.075,.36*Math.sin(i*2.4),.38,.26,.28)
   if(k==='Gas'){band(ink,.09,.94,.18);band(lime,.19,.71,.04)}
   for(let i=0;i<7;i++){
    const a=i*2.4,r=i?.3:0,h=i?.38+(i%3)*.16:.97
    p(k==='Ore'?'rock':'orb',k==='Ore'?(i%3?0x23627c:cyan):(i%3?0x586532:lime),Math.sin(a)*r,h*.45,Math.cos(a)*r,.23,h,.24).rotation.z=Math.sin(a)*-.4
   }
   halo(g,k==='Ore'?cyan:lime,.5,1.15)
  }else if(u.enemy&&!level.duel){
   const hive=!u.speed, shell=0x35232b, flesh=0x631021, bone=0xb39470
   g.userData.legs=[]
   p('orb',flesh,0,.31,0,.69,.47,1.09)
   if(hive){
    for(let j=0;j<11;j++){
     const a=new T.Group();g.add(a);a.rotation.y=j*Math.PI*2/11
     part(a,'orb',shell,.34,.3,0,.33,.65,.29).rotation.z=.38
     part(a,'point',bone,.42,.64,0,.135,.62+Math.sin(j*12)*.24).rotation.z=-.37
     part(a,'orb',flesh,.48,.09,0,.63,.14,.14)
    }
    p('orb',violet,0,.48,0,.47,.69,.48)
    halo(g,violet,.74,.85)
   }else{
    crawler(g,k)
   }
   g.scale.setScalar(({Core:2.4,Nest:1.68,Tank:1.4,Spit:1.01})[k]||.87)
  }else if(k==='Marine'||k==='Mech'){
   cyborg(g,k==='Mech')
  }else if(!u.speed){
   band(ink,.09,1.18,.18)
   p('box',steel,0,.36,0,.91,.43,.8)
   p('box',ink,0,.49,0,.96,.12,.86)
   p('box',cyan,0,.49,.44,.54,.05,.03)
   for(const side of [-1,1]){
    p('box',ink,side*.42,.27,0,.17,.42,.86)
    for(let j=-2;j<=2;j++)p('box',0x686864,side*.51,.29,j*.143,.076,.26,.072)
   }
   if(k==='Solar'){
    for(let j=-2;j<=2;j++)p('box',0x264bb1,j*.24,.69,0,.224,.055,1).rotation.x=.4
   }else if(k==='Cannon'){
    band(ink,.65,.84,.24);band(red,.75,.89,.09)
    const head=new T.Group();head.position.y=.91;g.add(head)
    part(head,'box',ink,0,0,0,.71,.38,.67)
    for(const side of [-1,1]){
     part(head,'box',red,side*.32,.08,0,.18,.37,.62)
     part(head,'box',steel,side*.16,0,.46,.19,.2,.7)
     part(head,'box',0xff8822,side*.16,0,.83,.2,.21,.08)
    }
    g.userData.head=head
   }else if(k==='Tower'){
    band(steel,.77,.38,.55);band(red,.91,.41,.1)
    const head=p('box',ink,0,1.11,0,.58,.34,.48)
    part(head,'box',steel,0,0,.83,.38,.42,1.48)
    part(head,'box',cyan,0,0,1.59,.42,.46,.12)
    g.userData.head=head
   }else{
    p('box',red,0,.61,0,.96,.12,.84)
    for(let j of [-1,1])p('round',ink,j*.26,.7,-.2,.21,k==='Forge'?.68:.17)
    p('box',ink,0,.23,.42,.46,.34,.09)
   }
  }else{
   const drone=k==='Drone',y=.245
   if(!drone)for(const side of [-1,1])for(const j of [-1,0,1])
     p('round',ink,side*.26,.13,j*.24,.24,.14).rotation.z=Math.PI/2
   p('armor',steel,0,y,0,.58,.337,.844)
   p('armor',red,0,y+.11,0,.233,.173,.72)
   p('orb',ink,0,y+.2,0,.35,.29,.34)
   p('orb',cyan,0,y+.2,.15,.24,.065,.075)
   if(!drone){

    for(const side of [-1,1]){
     p('box',ink,side*.21,y+.067,0,.106,.14,.63)
     p('box',0xcfc594,side*.147,y,.34,.079,.051,.036)
    }
    for(let i=-2;i<=2;i++)p('box',ink,i*.056,y+.147,-.244,.032,.042,.13)
   }
   if(u.damage)p('box',ink,.18,y+.1,.28,.1,.1,.48)
   if(drone)for(const j of [-1,1])p('box',steel,j*.36,.31,0,.49,.05,.21)
   g.scale.setScalar(({Mech:1.34,Rover:1.22,Marine:.76})[k]||.85)
  }
  g.userData.base=g.scale.y
  return g
 }
 let field,debris,width,height,models=new Map()
 // Spray and shell fragments are short-lived. Keep a bounded set of carcasses.
 function impact(u,dead){
   const size=(u.k==="Tank"?1.5:1)*(dead?1:.46)
   const scale=stains.width/N
   blood.save()
   blood.translate((u.x+.5)*scale,(u.y+.5)*scale)
   blood.scale(size*scale,size*scale)
   blood.rotate(Math.random()*Math.PI*2)
   blood.fillStyle="rgba(110,0,0,.88)"
   for(let j=0;j<68;j++){
     const a=Math.random()*Math.PI*2,r=Math.random()**2*1.04
     const d=.012+Math.random()**2*.19*(1-r)
     blood.beginPath()
     blood.ellipse(Math.cos(a)*r*1.24,Math.sin(a)*r,d*1.64,d*.87,a,0,Math.PI*2)
     blood.fill()
   }
   blood.restore();footprints.needsUpdate=true
   for(let j=0;j<(dead?15:5);j++){
     const d=(.04+Math.random()*.115)*size
     const bit=part(scene,'rock',dead&&j%4===0?0x392a29:0x901427,u.x,.29,u.y,d,d*1.6,d)
     bit.castShadow=false
     fragments.push({bit,start:time,x:u.x,z:u.y,vx:Math.random()*4-2,vz:Math.random()*4-2,vy:Math.random()*3.7})
   }
   while(fragments.length>150)scene.remove(fragments.shift().bit)
 }
 function aftermath(){
   for(let i=fragments.length-1;i>=0;i--){
     const {bit,start,x,z,vx,vz,vy}=fragments[i],age=time-start
     const h=.29+vy*age-5*age*age
     if(h<0){scene.remove(bit);fragments.splice(i,1);continue}
     bit.position.set(x+vx*age,h,z+vz*age);bit.rotation.set(age*10,age*12,0)
   }
   for(const m of remains)m.visible=visible.has(m.userData.cell)
 }
 function reset(seed){
  padCenter.set(hq?.x??22,hq?.y??22)
  groundTint.set(({harvest:0xd79541,hold:0x91432b,hunt:0x79657c,tech:0x83c1da,assault:0xb62a14})[level.scenario]??0xffffff)
  blood.clearRect(0,0,stains.width,stains.height);footprints.needsUpdate=true
  for(const f of fragments)scene.remove(f.bit)
  for(const m of remains)scene.remove(m)
  remains.length=fragments.length=0
  if(field){scene.remove(field,debris);field.geometry.dispose();debris.dispose()}
  for(const m of models.values())scene.remove(m)
  models.clear()
  const rand=seeded(seed)
  if(mask.image.width!==N){
   mask.dispose()
   mask=new T.DataTexture(new Uint8Array(N*N),N,N,T.RedFormat)
   mask.magFilter=mask.minFilter=T.LinearFilter
   sand.needsUpdate=true
  }
  const mesh=new T.PlaneGeometry(N+16,N+16,240,240)
  const mid=(N-1)/2
  mesh.rotateX(-Math.PI/2);mesh.translate(mid,0,mid)
  const v=mesh.attributes.position
  for(let i=0;i<v.count;i++){
   const x=v.getX(i),z=v.getZ(i),edge=Math.max(Math.abs(x-mid),Math.abs(z-mid))
   v.setY(i,-.042+rand()*.038+Math.max(0,edge-N/2+.1)*(.25+rand()*.75))
  }
  mesh.computeVertexNormals()
  field=new T.Mesh(mesh,sand);field.receiveShadow=true;scene.add(field)
  const matrix=new T.Object3D()
  debris=new T.InstancedMesh(geo.rock,material(0x672e26),3200)
  for(let i=0;i<3200;i++){
   const x=rand()*N,z=rand()*N,r=rand()**4*.19+.035
   matrix.position.set(x,0,z);matrix.scale.set(r*1.4,r,r);matrix.rotation.set(rand(),rand(),rand());matrix.updateMatrix()
   debris.setMatrixAt(i,matrix.matrix)
  }
  scene.add(debris)
  for(const i of rocks){
   const {x,y}=point(i),g=new T.Group();g.position.set(x,0,y)
   part(g,'round',0x461b1a,0,0,0,1,.045)
   for(let j=0;j<10;j++)part(g,'rock',0x903b22,.44*Math.cos(j*.628),.04,.44*Math.sin(j*.628),.37,rand()*.38+.15)
   models.set(i,g);scene.add(g)
  }
 }
 const hostileRing=new T.MeshBasicMaterial({color:0xff3018})
 const ring=new T.MeshBasicMaterial({color:lime})
 const portraits=new Map(),portraitScene=new T.Scene()
 const portraitCam=new T.OrthographicCamera(-.42,.42,.46,-.46,.02,10)
 const keyLight=new T.DirectionalLight(0xffe6c4,3.6)
 keyLight.position.set(-2,3,3)
 const blueLight=new T.DirectionalLight(0x70dfff,4)
 blueLight.position.set(1,1,-1)
 portraitScene.add(keyLight,blueLight,new T.HemisphereLight(0xc8d8ea,0x644437,1.6))
 portraitScene.background=new T.Color(0x12212c)
 function portrait(){
  const u=selection[0]
  if(!u)return
  if(!portraits.has(u.k))portraits.set(u.k,model(u))
  const figure=portraits.get(u.k)
  const humanoid=!!figure.userData.stride
  const center=humanoid?1.016:u.k==='HQ'?1.33:u.speed?.294:.54
  portraitScene.add(figure)
  figure.rotation.y=.35+.13*Math.sin(time*1.4)
  portraitCam.zoom=humanoid?1.22/figure.userData.base:u.k==='HQ'?.31:u.speed?.96:.55
  portraitCam.position.set(0,center*figure.userData.base+.16,2.8)
  portraitCam.lookAt(0,center*figure.userData.base,0)
  portraitCam.updateProjectionMatrix()
  renderer.setScissorTest(true)
  renderer.setViewport(166,27,98,106)
  renderer.setScissor(166,27,98,106)
  renderer.render(portraitScene,portraitCam)
  renderer.setScissorTest(false)
  renderer.setViewport(0,0,W,H)
  portraitScene.remove(figure)
 }
 let lastRender={}
 function render(){
  if(width!==W||height!==H){width=W;height=H;renderer.setSize(W,H,false)}
  const scale=X*Math.SQRT2
  Object.assign(camera,{left:-W/2/scale,right:W/2/scale,top:(H-110)/2/scale,bottom:-(H+110)/2/scale})
  camera.position.set(cam.x+30,Math.sqrt(600),cam.y+30)
  camera.lookAt(cam.x,0,cam.y);camera.updateProjectionMatrix()
  sun.position.set(cam.x-28,14,cam.y+10)
  sun.target.position.set(cam.x,0,cam.y)
  const pixels=mask.image.data
  pixels.fill(0);for(const i of fog)pixels[i]=85;for(const i of visible)pixels[i]=255;mask.needsUpdate=true
  aftermath()
  for(const [u,m] of models){
   if(typeof u==='number'){m.visible=visible.has(u);continue}
   if(!units.includes(u)){
    models.delete(u)
    if(!level.duel&&u.enemy&&u.hp<=0&&visible.has(idx(u))){
     impact(u,true)
     m.scale.y*=.29;m.rotation.y+=1.3;m.userData.cell=idx(u)
     m.userData.highlight.visible=false
     if(m.userData.wound)m.userData.wound.visible=true
     remains.push(m)
     if(remains.length>10)scene.remove(remains.shift())
    }else scene.remove(m)
   }
   else m.visible=visible.has(idx(u))
  }
  for(const u of units){
   if(!visible.has(idx(u)))continue
   if(!models.has(u)){
    const g=model(u);scene.add(g);models.set(u,g)
    const highlight=new T.Mesh(geo.ring,ring)
    highlight.rotation.x=Math.PI/2;highlight.position.y=.05
    highlight.scale.setScalar(u===hq?2.1:1.18);g.add(highlight);g.userData.highlight=highlight
   }
   const g=models.get(u),data=g.userData
   if(u.enemy&&!level.duel){
    if(data.hp>u.hp)impact(u,false)
    data.hp=u.hp
    if(data.wound)data.wound.visible=u.hp<u.max*.72
    data.legs.forEach((leg,i)=>leg.rotation.z=(u.path.length?.34:.055)*Math.sin(time*16+i*Math.PI))
   }
   if(data.jaws)data.jaws.rotation.x=.33+.26*Math.sin(8*time+u.id)
   if(data.stride){
    const walking=u.path.length>0
    const cycle=time*u.speed*6+u.id
    for(const {leg,knee,side} of data.stride){
      const phase=cycle+(side===1?0:Math.PI)
      leg.rotation.x=walking?.47*Math.sin(phase)-.14:side*.16
      knee.rotation.x=walking?.68*Math.max(0,Math.cos(phase)):.1
    }
    data.chest.position.y=.63+(walking?.033*Math.abs(Math.sin(cycle)):.009*Math.sin(time*3))
    data.chest.rotation.y=walking?.13*Math.sin(cycle):.08
   }
   if(level.duel&&u.enemy) data.highlight.material=hostileRing
   data.highlight.visible=selection.includes(u)||(level.duel&&u.enemy)
   g.position.set(u.x,u.k==='Drone'?.56+.08*Math.sin(time*4):0,u.y)
   g.scale.y=data.base*(.13+.87*u.progress)*(u.enemy?1+.06*Math.sin(time*5):1)
   if(data.ship)data.ship.position.y=Math.max(0,2-time)**2
   const target=u.path[0]||u.target
   if(target&&u.speed)g.rotation.y=Math.atan2(target.x-u.x,target.y-u.y)
   else if(data.stride)g.rotation.y=.44
   if(data.head)data.head.rotation.y=u.aim??time*.42
  }
  renderer.render(scene,camera)
  lastRender={...renderer.info.render}
  portrait()
 }
 function pick(x,y){
  const ray=new T.Raycaster()
  ray.setFromCamera({x:x/W*2-1,y:1-y/H*2},camera)
  const objects=[]
  for(const [u,g] of models) if(typeof u!=='number'&&g.visible){g.userData.unit=u;objects.push(g)}
  const hit=ray.intersectObjects(objects,true).find(h=>h.object.geometry!==plane&&h.object.geometry!==geo.ring)
  if(!hit)return
  let obj=hit.object
  while(obj&&!obj.userData.unit)obj=obj.parent
  return obj?.userData.unit
 }
 world={reset,render,pick,stats:()=>({...lastRender,remains:remains.length})}
 window.engineReady=true
}).catch(console.error)
