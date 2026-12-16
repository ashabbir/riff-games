let scene,camera,renderer,canvas,bridge,terrain,ring,observer,frame,view
const meshes=new Map(),dummy=new THREE.Object3D()
const colors=['#47e3d2','#ff745b']
function batch(key,geometry,color){
 const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({color,roughness:.65,metalness:.24}),512)
 mesh.count=0;mesh.frustumCulled=false;meshes.set(key,mesh);scene.add(mesh)
}
function place(key,x,y,h,w,depth=w,height=w,angle=0){
 const mesh=meshes.get(key)
 dummy.position.set(x,h,y);dummy.scale.set(w,height,depth);dummy.rotation.y=angle
 dummy.updateMatrix()
 mesh.setMatrixAt(mesh.count++,dummy.matrix)
}
function mount(element,api){
 canvas=element;bridge=api
 renderer=new THREE.WebGLRenderer({canvas,antialias:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,2))
 scene=new THREE.Scene();scene.background=new THREE.Color('#0a111e')
 camera=new THREE.OrthographicCamera(-16,16,16,-16,.1,150)
 camera.position.set(15.5,48,42);camera.lookAt(15.5,0,15.5)
 const light=new THREE.DirectionalLight(0xffeed5,3)
 light.position.set(-12,28,9);scene.add(light,new THREE.HemisphereLight(0xcceaff,0x665584,1.8))
 const fog=new THREE.DataTexture(new Uint8Array(1024),32,32,THREE.RedFormat)
 fog.magFilter=THREE.LinearFilter
 terrain=new THREE.Mesh(new THREE.PlaneGeometry(32,32),new THREE.ShaderMaterial({
  uniforms:{vision:{value:fog}},
  vertexShader:'varying vec2 v;void main(){v=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;uniform sampler2D vision;
  void main(){
   vec2 p=v*32.;vec2 f=abs(fract(p)-.5);
   float line=smoothstep(.475,.5,max(f.x,f.y));
   float vis=texture2D(vision,v).r;
   float rock=.5+.24*sin(p.y*2.+sin(p.x*2.))+.18*cos(p.x*3.+p.y);
   vec3 c=mix(vec3(.063,.1,.16),vec3(.22,.31,.37)+rock*.07,vis);
   gl_FragColor=vec4(c+line*.045+vec3(.02,.14,.16)*vis*(1.-vis)*4.,1.);
  }`
 }))
 terrain.rotation.x=-Math.PI/2;terrain.position.set(15.5,0,15.5);scene.add(terrain)
 for(const i of [0,1]){
  batch('shell'+i,new THREE.BoxGeometry(),colors[i])
  batch('base'+i,new THREE.CylinderGeometry(.42,.55,1,6),colors[i])
 }
 batch('steel',new THREE.BoxGeometry(),0x273349)
 batch('minerals',new THREE.OctahedronGeometry(.6),0x59afff)
 batch('gas',new THREE.OctahedronGeometry(.6),0x99fa55)
 batch('beam',new THREE.BoxGeometry(),0xffcf64)
 ring=new THREE.Mesh(new THREE.RingGeometry(.55,.63,48),new THREE.MeshBasicMaterial({color:0xffdf78}))
 ring.rotation.x=-Math.PI/2;ring.visible=false;scene.add(ring)
 observer=new ResizeObserver(()=>{
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const half=Math.max(15,16.5*h/w)
  Object.assign(camera,{left:-half*w/h,right:half*w/h,top:half,bottom:-half})
  camera.updateProjectionMatrix();renderer.setSize(w,h,false);draw()
 })
 observer.observe(canvas)
 canvas.onpointerdown=e=>{
  const ray=new THREE.Raycaster()
  ray.setFromCamera({x:2*e.offsetX/canvas.clientWidth-1,y:1-2*e.offsetY/canvas.clientHeight},camera)
  const hit=ray.intersectObject(terrain)[0]
  if(!hit)return
  const coords=[Math.round(hit.point.x),Math.round(hit.point.z)]
  ring.visible=true;ring.position.set(coords[0],.04,coords[1])
  bridge.command({action:'command_squad',squad_id:'alpha',order:bridge.order(),target_coords:coords})
 }
}
function draw(){if(renderer)renderer.render(scene,camera)}
function onStateUpdate(v){
 view=v
 const fog=terrain.material.uniforms.vision.value
 fog.image.data.fill(0)
 for(const i of v.visible)fog.image.data[i]=255
 fog.needsUpdate=true
 for(const mesh of meshes.values())mesh.count=0
 for(const u of v.nodes)for(let j=-1;j<=1;j++)place(u.kind,u.x+j*.38,u.y+.15*Math.abs(j),.4,.63,.63,j?1:1.6)
 ;[v.friendly,v.enemies].forEach((group,i)=>{
  for(const {x,y,kind,build,hp,max} of group){
   const large=['hq','solar','barracks'].includes(kind),w=kind==='hq'?1.9:large?1.25:kind==='rover'?.87:.56
   const h=build?.21:w*.68
   place('base'+i,x,y,h*.38,w,w,h*.76)
   place('steel',x,y,h*.85,w*.69,w*.7,h*.36)
   place('shell'+i,x,y,h*1.12,w*.49,w*.46,h*.23)
   if(large)for(const d of [-1,1])place('steel',x+d*w*.41,y,h*.6,w*.16,w*.72,h*.86)
   if(hp<max)place('shell'+i,x,y-.2,h*1.55,w*hp/max,.06,.05)
  }
 })
 for(const [a,b] of v.shots){
  const x=a%32,y=a>>5,dx=b%32-x,dy=(b>>5)-y
  place('beam',x+dx/2,y+dy/2,.45,.08,Math.hypot(dx,dy),.08,Math.atan2(dx,dy))
 }
 for(const mesh of meshes.values())mesh.instanceMatrix.needsUpdate=true
 draw()
}
function unmount(){observer.disconnect();canvas.onpointerdown=null;renderer.dispose()}
