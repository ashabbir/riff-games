// Layer the same waveform motif as the launcher mark.
const wave=document.querySelector('#wave')
const brush=wave.getContext('2d')
new ResizeObserver(()=>{
 if(!wave.clientWidth)return
 const w=wave.width=wave.clientWidth*devicePixelRatio,h=wave.height=wave.clientHeight*devicePixelRatio
 brush.lineWidth=devicePixelRatio
 for(let i=0;i<60;i++){
  const t=i/60
  brush.strokeStyle='hsla('+(270+108*t)+',100%,68%,'+(.25+.5*t)+')'
  brush.beginPath()
  for(let x=0;x<=w;x+=2){
   const u=x/w
   const y=h*(.48+.19*t+.27*Math.cos(u*7+t*3)+.14*Math.sin(u*14-t*4))
   brush.lineTo(x,y)
  }
  brush.stroke()
 }
}).observe(wave)
