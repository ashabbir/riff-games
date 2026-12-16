const backdrop = document.querySelector("canvas");
function paint(){
  const w=backdrop.width=innerWidth, h=backdrop.height=innerHeight;
  const ctx=backdrop.getContext("2d");
  const gradient=ctx.createLinearGradient(0,0,w,h);
  gradient.addColorStop(0,"#11101c");
  gradient.addColorStop(.62,"#251a44");
  gradient.addColorStop(1,"#552544");
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,w,h);
  for(let i=0;i<86;i++){
    const t=i/85;
    ctx.beginPath();
    for(let x=0;x<=w+5;x+=5){
      const f=x/w;
      const y=h*(.45+.38*t+.18*Math.sin(f*8+t*3)+.12*Math.cos(f*6-t*4));
      ctx.lineTo(x,y);
    }
    ctx.strokeStyle='hsla('+(259+t*121)+',95%,70%,.52)';
    ctx.stroke();
  }
}
paint();
addEventListener('resize',paint);
