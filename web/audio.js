// Sonocode audio: everything is synthesised with Web Audio (no audio files => works offline).
let ctx=null,master=null,noise=null,on=true;
export const audio={
  init(){
    if(ctx){ctx.resume&&ctx.resume();return;}
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    ctx=new AC();master=ctx.createGain();master.gain.value=.8;
    const comp=ctx.createDynamicsCompressor();master.connect(comp);comp.connect(ctx.destination);
    const len=ctx.sampleRate*.5,buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);
    for(let i=0;i<len;i++)d[i]=Math.random()*2-1;noise=buf;
  },
  set on(v){on=v;},get on(){return on;},
  _out(pan,gain,lp){
    const g=ctx.createGain();g.gain.value=gain;let n=g;
    if(lp){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=lp;g.connect(f);n=f;}
    if(ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));n.connect(p);p.connect(master);}else n.connect(master);
    return g;
  },
  tone(freq,dur=.15,{type='sine',pan=0,gain=.3,lp=0,at=0,slide=0}={}){
    if(!ctx||!on)return;const t=ctx.currentTime+at,o=ctx.createOscillator(),g=this._out(pan,0,lp);
    o.type=type;o.frequency.setValueAtTime(freq,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,freq*slide),t+dur);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.012);g.gain.exponentialRampToValueAtTime(.0008,t+dur);
    o.connect(g);o.start(t);o.stop(t+dur+.05);
  },
  burst(freq,dur,{pan=0,gain=.3,q=1.2}={}){
    if(!ctx||!on)return;const t=ctx.currentTime,s=ctx.createBufferSource();s.buffer=noise;
    const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=freq;f.Q.value=q;
    const g=this._out(pan,0);g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
    s.connect(f);f.connect(g);s.start(t);s.stop(t+dur+.05);
  },
  step(pan){this.burst(420,.09,{pan,gain:.5});this.tone(160,.08,{pan,gain:.18,type:'triangle'});},
  turn(side,pan){const up=side==='R';this.tone(up?520:420,.09,{pan:up?.8:-.8,gain:.22,type:'triangle',slide:up?1.5:.66});},
  bump(pan){this.tone(95,.35,{pan,gain:.55,type:'sine',slide:.6});this.burst(180,.2,{pan,gain:.45});},
  loop(k){this.tone(600+Math.min(k,9)*60,.07,{gain:.2,type:'square',lp:2200});},
  check(wall){this.tone(wall?330:660,.1,{gain:.2,type:'triangle'});},
  add(t){const m={F:[440,0],L:[330,-1],R:[330,1],REP:[520,0],WHILE:[480,0],IFW:[400,0],END:[300,0],DEL:[200,0]};const [f,p]=m[t]||[400,0];this.tone(f,.09,{pan:p*.7,gain:.2,type:'triangle',slide:t==='DEL'?.5:1});},
  // beacon ping relative to rover: f=ahead, r=right. Closer => higher & faster decay. Behind => muffled & lower.
  ping(f,r){
    const d=Math.hypot(f,r),pan=d?r/d*.95:0,close=1/(1+d*.35);
    const behind=f<0;this.tone((behind?430:560)+330*close,.28,{pan,gain:.34,lp:behind?650:6000,type:'sine'});
    this.tone(((behind?430:560)+330*close)*2,.18,{pan,gain:.1,lp:behind?650:6000,at:.01});
  },
  win(){[523,659,784,1047].forEach((f,i)=>this.tone(f,.35,{at:i*.11,gain:.28,type:'triangle'}));},
  fail(){this.tone(220,.3,{gain:.3,type:'sawtooth',lp:900,slide:.7});},
};
