// Original score. Schedule against the audio clock so frame rate doesn't affect tempo.
const soundtrack = (() => {
  const mix = { music: 60, ambience: 48, effects: 72, voices: 85 };
  for (const name of Object.keys(mix)) {
    const stored = localStorage.getItem("volume:" + name);
    if (stored !== null) mix[name] = Number(stored);
  }
  let muted = localStorage.getItem("riff-muted") === "yes";
  let ctx, master, noise, echo, meter, next, step = 0, dangerUntil = 0;
  const buses = {}, last = {};
  let drive;
  function apply() {
    if (!ctx) return;
    for (const [name, amount] of Object.entries(mix))
      buses[name].gain.setTargetAtTime(amount/100, ctx.currentTime, .03);
    master.gain.setTargetAtTime(muted || document.hidden ? 0 : .78, ctx.currentTime, .02);
  }
  function init() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume().catch(()=>{});
      return;
    }
    if (!window.AudioContext) return;
    ctx = new AudioContext();
    master = ctx.createGain();
    meter = ctx.createAnalyser();
    meter.fftSize = 2048;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -13;
    limiter.ratio.value = 6;
    master.connect(limiter).connect(meter).connect(ctx.destination);
    for (const name in mix) {
      buses[name] = ctx.createGain();
      buses[name].connect(master);
    }
    // Parallel saturation and cabinet roll-off for the industrial rhythm section.
    drive=ctx.createWaveShaper();
    drive.curve=Float32Array.from({length:2049},(_,i)=>Math.tanh(8*(i/1024-1)));
    drive.oversample="2x";
    const cabinet=ctx.createBiquadFilter(), trim=ctx.createGain();
    cabinet.frequency.value=2100;trim.gain.value=.31;
    drive.connect(cabinet).connect(trim).connect(buses.music);
    echo = ctx.createDelay();
    echo.delayTime.value = 3*60/170/4;
    const feedback = ctx.createGain();
    feedback.gain.value = .29;
    const low = ctx.createBiquadFilter();
    low.frequency.value = 1750;
    echo.connect(low).connect(feedback).connect(echo);
    feedback.connect(buses.music);
    noise = ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
    apply();
    next = ctx.currentTime+.035;
    schedule();
    setInterval(schedule,80);
  }
  function voice(bus, type, at, from, to, length, gain, attack=.012, pan=0, wet=false) {
    const envelope=ctx.createGain(), stereo=ctx.createStereoPanner();
    stereo.pan.value=pan;
    envelope.gain.setValueAtTime(0,at);
    envelope.gain.linearRampToValueAtTime(gain,at+attack);
    envelope.gain.exponentialRampToValueAtTime(.0001,at+length);
    envelope.connect(stereo).connect(bus==="drive"?drive:buses[bus]);
    if(wet)stereo.connect(echo);
    let source,freq;
    if(type==="noise"){
      source=ctx.createBufferSource();
      source.buffer=noise;source.loop=true;
      const filter=ctx.createBiquadFilter();
      filter.type="bandpass";filter.Q.value=1.3;
      source.connect(filter).connect(envelope);
      freq=filter.frequency;
    } else {
      source=ctx.createOscillator();
      source.type=type;
      source.connect(envelope);
      freq=source.frequency;
    }
    freq.setValueAtTime(from,at);
    freq.exponentialRampToValueAtTime(to,at+length);
    source.start(at);source.stop(at+length+.01);
  }
  const hz = n=>440*2**((n-69)/12);
  const beat=60/170;
  const roots=[28,28,29,31,28,28,35,29];
  const patterns=["x..xx.x.x..x..x.","xx.x..x.xx.x..xx","x.x.x..x.x..xx.x","x..x..xxx.x.x.xx"];
  function schedule(){
    if(ctx.state!=="running")return;
    if(next<ctx.currentTime)next=ctx.currentTime+.02;
    while(next<ctx.currentTime+.25){
      const at=next, i=step%16, bar=Math.floor(step/16), root=roots[bar%8];
      const active=running&&!paused, fighting=active&&at<dangerUntil;
      const tone=(bus,type,a,b,d,g,attack=.003,pan=0,wet=false)=>
        voice(bus,type,at,a,b,d,g,attack,pan,wet);
      if(step%64===0){
        tone("ambience","noise",220,660,7,.14,2.3,.42);
        tone("ambience","noise",485,105,7,.19,1.6,-.54);
        tone("ambience","sine",51,48,7,.067,1.5);
      }
      if(i===0){
        for(const interval of [12,19,24,27]){
          const f=hz(root+interval);
          tone("music","triangle",f,f*.994,2.4,.047,.32,interval%2?.5:-.5,true);
        }
        if(bar%4===0)tone("music","noise",9000,2600,1.15,.15);
      }
      if(!paused){
        const hit=patterns[(bar+(fighting?1:0))%4][i]==="x";
        if(hit&&(active||i%2===0)){
          const f=hz(root+(i===15?1:0));
          for(const ratio of [1.995,3.004]){
            tone("drive","sawtooth",f*ratio*1.05,f*ratio,.17,.115,.004,ratio<2?-.55:.55);
          }
          tone("music","sine",f,f,.19,.21);
        }
        if(i%4===0||fighting&&[3,10,14].includes(i)){
          tone("drive","sine",181,39,.26,.52);
          tone("music","sine",115,40,.28,.29);
          tone("music","noise",5400,430,.044,.18);
        }
        if(i===4||i===12||fighting&&bar%4===3&&i>=13){
          tone("music","noise",2650,790,.22,.34);
          tone("music","triangle",245,127,.15,.15);
        }
        if(i%2===0||fighting)tone("music","noise",9600,4300,i%4===2?.132:.05,i%4===2?.11:.056,.003,i%4===2?.34:-.34);
        if((bar%8>=4||fighting)&&[0,3,6,10,12].includes(i)){
          const f=hz(root+[36,43,39,37,36][[0,3,6,10,12].indexOf(i)]);
          tone("music","triangle",f,f*.99,.41,.092,.008,Math.sin(step)*.44,true);
        }
      }
      next+=beat/4;step++;
    }
  }
  const lines=new Map();
  let announced="",lastLine=-10;
  async function announce(k){
    if(!ctx || !window.unitVoice || muted || !mix.voices)return;
    if(announced===k && ctx.currentTime-lastLine<.7)return;
    announced=k;lastLine=ctx.currentTime;
    try{
      if(!lines.has(k)){
        const bytes=await window.unitVoice(k);
        if(!bytes)return;
        lines.set(k,await ctx.decodeAudioData(bytes.buffer));
      }
      const buffer=lines.get(k),samples=buffer.getChannelData(0);
      let peak=0;
      for(const n of samples)peak=Math.max(peak,Math.abs(n));
      const at=ctx.currentTime+.02;
      const radio=ctx.createBiquadFilter();
      radio.type="highpass";radio.frequency.value=k==="Marine"?115:270;
      const gain=ctx.createGain();
      gain.gain.value=Math.min(4,.86/Math.max(.01,peak));
      radio.connect(gain).connect(buses.voices);
      function layer(rate,volume,offset){
        const source=ctx.createBufferSource(),trim=ctx.createGain();
        source.buffer=buffer;source.playbackRate.value=rate;
        trim.gain.value=volume;
        source.connect(trim).connect(radio);
        source.start(at+offset);
      }
      if(k==="Marine"){
        layer(.95,1,0);layer(.84,.46,.046);layer(1.04,.33,.077);
      }else{
        layer(.96,1,0);layer(.974,.43,.012);
        voice("effects","sine",at,495,810,.13,.13);
      }
    }catch(e){console.warn("Unit voice unavailable",k)}
  }
  function play(name,unit) {
    if(!ctx)return;
    const at=ctx.currentTime;
    if(name==="pulse"||name==="shot"||name==="alien"||name==="wave")dangerUntil=at+9;
    if(at-(last[name]??-10)<(name==="mine"?.36:.07))return;
    last[name]=at;
    const pan=unit?Math.max(-.9,Math.min(.9,(screen(unit).x/W-.5)*2)):0;
    const fx=(type,a,b,d,g,delay=0,attack=.008)=>voice("effects",type,at+delay,a,b,d,g,attack,pan);
    const chime=(notes,d=.15)=>notes.forEach((n,i)=>fx("sine",hz(n),hz(n),.72,.14,i*d));
    switch(name){
      case "land":
        fx("noise",1100,66,3.6,.72,0,.92);
        fx("sine",155,36,2.5,.29,0,.36);
        fx("noise",340,60,.95,.66,1.83);
        chime([50,57,64],.32);break;
      case "wave":for(let i=0;i<3;i++)fx("triangle",295,490,.48,.21,i*.42);break;
      case "mine":fx("sine",870,1180,.19,.08);fx("sine",1430,1410,.32,.045,.05);break;
      case "drop":fx("sine",310,515,.21,.08);break;
      case "build":fx("noise",1300,210,.48,.3);fx("triangle",130,62,.37,.2);break;
      case "ready":chime([62,69,74],.09);break;
      case "pulse":fx("sine",245,35,.54,.32);fx("noise",1680,85,.45,.41);break;
      case "shot":fx("triangle",1040,72,.22,.137);fx("noise",2300,300,.18,.16);break;
      case "alien":fx("noise",580,190,.4,.27);fx("sine",206,78,.21,.14);break;
      case "boom":fx("noise",1350,56,.86,.6);fx("sine",123,34,.63,.28);break;
      case "win":chime([50,57,62,66,69,74],.2);break;
      case "loss":chime([57,53,50,45,38],.34);break;
      case "click":fx("sine",680,520,.085,.075);break;
      case "order":fx("sine",370,615,.13,.095);break;
    }
  }
  function controls(){
    const box=document.createElement("div");
    box.className="mixer";
    for(const name in mix){
      const label=document.createElement("label"),input=document.createElement("input");
      label.textContent=name;
      input.type="range";input.value=mix[name];
      input.oninput=()=>{
        mix[name]=+input.value;
        localStorage.setItem("volume:"+name,input.value);apply();
      };
      input.onchange=()=>play("ready");
      label.append(input);box.append(label);
    }
    const button=document.createElement("button");
    function update(){button.textContent=muted?"Unmute all":"Mute all"}
    button.onclick=()=>{muted=!muted;localStorage.setItem("riff-muted",muted?"yes":"no");apply();update()};
    update();box.append(button);document.querySelector("#content").append(box);
  }
  document.addEventListener("pointerdown",e=>{
    init();
    if(e.target.closest("button"))play("click");
    if(running&&!paused&&e.button===2)play("order");
  },true);
  document.addEventListener("keydown",init);
  document.addEventListener("visibilitychange",apply);
  function peak(){
    if(!meter)return 0;
    const data=new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(data);
    return Math.max(...data.map(Math.abs));
  }
  window.addEventListener("DOMContentLoaded",init,{once:true});
  return {play,controls,peak,announce,hasVoice:k=>lines.has(k)};
})();

globalThis.riffSound = soundtrack.play;
globalThis.announceUnit=soundtrack.announce;
