import {LEVELS,parse,count,clone} from './levels.js';
import {run,relative,DX,DY} from './engine.js';
import {LANGS,T,fmt,where} from './i18n.js';
import {audio} from './audio.js';
import {World3D} from './scene.js';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const store={get(){try{return JSON.parse(localStorage.getItem('sonocode.v1'))||{}}catch{return{}}},set(o){try{localStorage.setItem('sonocode.v1',JSON.stringify(o))}catch{}}};
const saved=store.get();
const S={lang:saved.lang||(LANGS[(navigator.language||'en').slice(0,2)]?(navigator.language||'en').slice(0,2):'en'),li:0,prog:[],scope:[],pending:false,running:false,rid:0,won:false,
  voice:saved.voice??true,narrate:saved.narrate??false,sound:true,contrast:false,eyes:false,stars:saved.stars||{},started:false};
const t=()=>T[S.lang];
let world,view;

// ---------- 2D fallback if WebGL is unavailable ----------
class Fallback{
  constructor(el){this.el=el;this.bar=0}
  build(w){this.w=w;this.el.innerHTML='';this.el.style.setProperty('--cols',w.W);this.cells=[];
    for(let y=0;y<w.H;y++)for(let x=0;x<w.W;x++){const c=document.createElement('div');c.className='fb-cell'+(w.walls.has(x+','+y)?' wall':'')+((w.beacon.x===x&&w.beacon.y===y)?' beacon':'');this.el.append(c);this.cells.push(c);}
    this.rv=document.createElement('div');this.rv.className='fb-rover';this.rv.textContent='▲';this.el.append(this.rv);this.resetRover();}
  resetRover(){this.px=this.w.start.x;this.py=this.w.start.y;this.ang=this.w.dir*90;this.place();}
  place(){const c=this.cells[this.py*this.w.W+this.px];this.rv.style.left=c.offsetLeft+'px';this.rv.style.top=c.offsetTop+'px';this.rv.style.width=c.offsetWidth+'px';this.rv.style.height=c.offsetHeight+'px';this.rv.style.transform=`rotate(${this.ang}deg)`;}
  async moveTo(x,y){this.px=x;this.py=y;this.place();await wait(250);}
  async turn(s){this.ang+=s==='R'?90:-90;this.place();await wait(220);}
  async bump(){this.rv.classList.add('shake');await wait(250);this.rv.classList.remove('shake');}
  ripple(x,y){const c=this.cells[y*this.w.W+x];c.classList.add('flash');setTimeout(()=>c.classList.remove('flash'),500);}
  pingBeacon(){this.ripple(this.w.beacon.x,this.w.beacon.y);} celebrate(){this.cells.forEach(c=>c.classList.add('flash'));}
  setBar(){} resize(){this.place&&this.w&&this.place();} render(){}
}
const wait=ms=>new Promise(r=>setTimeout(r,reduced?Math.min(ms,80):ms));

// ---------- speech + captions ----------
let voices=[];const loadVoices=()=>{voices=speechSynthesis?.getVoices?.()||[]};try{loadVoices();speechSynthesis.onvoiceschanged=loadVoices}catch{}
let capT;
function cap(text){const c=$('#caption');c.textContent=text;c.classList.remove('fade');clearTimeout(capT);capT=setTimeout(()=>c.classList.add('fade'),9000);}
function say(text,{wait:w=false,silent=false}={}){
  cap(text);
  if(!S.voice){const l=$('#live');l.textContent='';setTimeout(()=>l.textContent=text,30);return Promise.resolve();}
  if(silent||!('speechSynthesis' in window))return Promise.resolve();
  try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text),code=LANGS[S.lang].speech;u.lang=code;
    const v=voices.find(v=>v.lang===code)||voices.find(v=>v.lang.startsWith(S.lang));if(v)u.voice=v;u.rate=1;
    speechSynthesis.speak(u);
    if(!w)return Promise.resolve();
    return new Promise(res=>{u.onend=res;u.onerror=res;setTimeout(res,5000);});
  }catch{return Promise.resolve();}
}

// ---------- program model ----------
const level=()=>LEVELS[S.li];
const bodyOf=()=>{let b=S.prog;for(const it of S.scope)b=it.body;return b;};
const cmdName=it=>it.t==='REP'?fmt(t().repN,{n:it.n}):t().cmd[it.t];
function describe(items){return items.map(it=>it.body?`${cmdName(it)}: ${it.body.length?describe(it.body):t().ui.empty.split('.')[0]}`:cmdName(it)).join(', ');}
function renderProg(){
  const ul=$('#prog');ul.innerHTML='';
  const walk=(items,depth,path)=>items.forEach((it,i)=>{
    const li=document.createElement('li'),p=[...path,i];li.dataset.path=p.join('.');li.style.setProperty('--d',depth);li.className='it it-'+it.t;
    li.innerHTML=`<span class="ico">${ICON[it.t]}</span><span>${cmdName(it)}</span>`;ul.append(li);
    if(it.body){walk(it.body,depth+1,p);if(S.scope.includes(it)&&it===S.scope[S.scope.length-1]){const o=document.createElement('li');o.className='it open';o.style.setProperty('--d',depth+1);o.textContent='＋';o.setAttribute('aria-hidden','true');ul.append(o);}}
  });
  walk(S.prog,0,[]);
  if(!S.prog.length){const li=document.createElement('li');li.className='it ghost';li.textContent=t().ui.empty;ul.append(li);}
  ul.setAttribute('aria-label',t().ui.program+': '+(S.prog.length?describe(S.prog):t().ui.empty));
  const s=count(S.prog);$('#count').textContent=s;
}
const ICON={F:'↑',L:'↶',R:'↷',REP:'↻',WHILE:'∞',IFW:'?'};
function renderCmds(){
  const lv=level(),box=$('#cmds');box.innerHTML='';
  const mk=(id,label,cls,fn,key)=>{const b=document.createElement('button');b.type='button';b.className='btn '+cls;b.innerHTML=`<span class="ico">${ICON[id]||''}</span><span class="lb">${label}</span>${key?`<kbd>${key}</kbd>`:''}`;b.setAttribute('aria-label',label+(key?` (${key})`:''));b.onclick=e=>{fn();if(e.detail)b.blur();};box.append(b);return b;};
  const KEY={F:'F',L:'L',R:'R',REP:'O',WHILE:'W',IFW:'I'};
  lv.allow.forEach(id=>mk(id,t().cmd[id],'c-'+id,()=>addCmd(id),KEY[id]));
  if(lv.allow.includes('REP')||lv.allow.includes('WHILE')||lv.allow.includes('IFW'))mk('END',t().cmd.END,'c-END',()=>endBlock(),'E');
  mk('DEL',t().cmd.DEL,'c-DEL',()=>del(),'⌫');
  $('#actions').innerHTML='';
  const ab=(label,cls,fn,key)=>{const b=document.createElement('button');b.type='button';b.className='btn '+cls;b.innerHTML=`<span class="lb">${label}</span><kbd>${key}</kbd>`;b.onclick=e=>{fn();if(e.detail)b.blur();};$('#actions').append(b);};
  ab('▶ '+t().cmd.RUN,'run',()=>doRun(),'↵');
  ab(t().cmd.READ,'sec',()=>readProg(),'␣');
  ab(t().cmd.PING,'sec',()=>doPing(),'P');
  if(lv.start)ab(t().cmd.RESET,'sec',()=>{S.prog=clone(lv.start);S.scope=[];renderProg();say(t().ui.empty.length?describe(S.prog):'');},'X');
  else ab(t().cmd.CLEAR,'sec',()=>{S.prog=[];S.scope=[];S.pending=false;renderProg();audio.add('DEL');},'X');
  $('#counts').hidden=true;
}
function addCmd(id){
  if(S.running)return;const lv=level();
  if(!lv.allow.includes(id)){say(t().notAllowed);return;}
  S.won=false;audio.add(id);
  if(id==='REP'){S.pending=true;showCounts();say(t().askCount);return;}
  if(id==='WHILE'||id==='IFW'){const it={t:id,body:[]};bodyOf().push(it);S.scope.push(it);renderProg();say(fmt(t().opened,{cmd:cmdName(it)}));return;}
  bodyOf().push({t:id});renderProg();say(fmt(t().added,{cmd:t().cmd[id]}),{silent:false});
}
function showCounts(){const c=$('#counts');c.hidden=!S.pending;c.innerHTML='';if(!S.pending)return;
  for(let n=2;n<=9;n++){const b=document.createElement('button');b.type='button';b.className='btn num';b.textContent=n;b.setAttribute('aria-label',fmt(t().repN,{n}));b.onclick=()=>chooseCount(n);c.append(b);}c.firstChild.focus?.();}
function chooseCount(n){if(!S.pending)return;S.pending=false;showCounts();const it={t:'REP',n,body:[]};bodyOf().push(it);S.scope.push(it);renderProg();audio.add('REP');say(fmt(t().opened,{cmd:cmdName(it)}));}
function endBlock(){if(S.pending){S.pending=false;showCounts();return;}if(!S.scope.length){say(t().noBlock);return;}S.scope.pop();audio.add('END');renderProg();say(t().closed);}
function del(){
  if(S.running)return;if(S.pending){S.pending=false;showCounts();return;}S.won=false;
  let b=bodyOf();
  if(!b.length&&S.scope.length){const blk=S.scope.pop();const parent=bodyOf();const i=parent.indexOf(blk);if(i>=0)parent.splice(i,1);audio.add('DEL');renderProg();say(fmt(t().removed,{cmd:cmdName(blk)}));return;}
  if(!b.length){say(t().emptyProg);return;}
  const it=b.pop();if(it.body&&S.scope.includes(it))S.scope.length=S.scope.indexOf(it);
  audio.add('DEL');renderProg();say(fmt(t().removed,{cmd:cmdName(it)}));
}
function readProg(){say(S.prog.length?fmt(t().progIs,{p:describe(S.prog)}):t().emptyProg);}

// ---------- level ----------
function pan(x){return world&&S.w?((x/Math.max(1,S.w.W-1))*1.6-.8):0;}
function startLevel(i,speak=true){
  S.rid++;S.running=false;document.body.classList.remove('running');S.li=Math.max(0,Math.min(LEVELS.length-1,i));const lv=level();
  $('#next').hidden=true;S.w=parse(lv);S.prog=clone(lv.start||[]);S.scope=[];S.pending=false;S.won=false;
  world.build(S.w);renderCmds();renderProg();showCounts();hud();
  const rel=relative(S.w.start,S.w.dir,S.w.beacon);
  const intro=fmt(t().intro,{n:lv.id,concept:t().concept[lv.concept],goal:t().goal[lv.concept],where:where(S.lang,rel.f,rel.r),cmds:lv.allow.map(c=>c==='REP'?t().cmd.REP:t().cmd[c]).join(', ')});
  if(speak)say(intro);else cap(intro);
  setTimeout(()=>audio.ping(rel.f,rel.r),speak?200:0);
}
function hud(){
  $$('.lang').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.l===S.lang)));
  const lv=level();$('#lvl').textContent=fmt(t().level,{n:lv.id})+' · '+t().concept[lv.concept];
  const st=S.stars[lv.id]||0;$('#stars').textContent='★'.repeat(st)+'☆'.repeat(3-st);$('#stars').setAttribute('aria-label',st+'/3');
  $('#goalchip').textContent=t().goal[lv.concept];
  $('#lvdots').innerHTML='';LEVELS.forEach((l,i)=>{const b=document.createElement('button');b.type='button';b.className='dot'+(i===S.li?' on':'')+(S.stars[l.id]?' done':'');b.textContent=l.id;b.setAttribute('aria-label',fmt(t().level,{n:l.id})+(S.stars[l.id]?' ★'+S.stars[l.id]:''));b.onclick=e=>{startLevel(i);if(e.detail)b.blur();};$('#lvdots').append(b);});
  $$('[data-i18n]').forEach(el=>el.textContent=t().ui[el.dataset.i18n]??t()[el.dataset.i18n]??el.textContent);
  $('#help').textContent=t().ui.help;
  document.documentElement.lang=S.lang;document.documentElement.dir=LANGS[S.lang].dir;
  ['voice','narrate','eyes','contrast','sound'].forEach(k=>{const b=$('#t-'+k);if(b){b.setAttribute('aria-pressed',String(S[k]));b.title=t().ui[k];b.querySelector('.lb').textContent=t().ui[k];}});
  document.body.classList.toggle('eyes',S.eyes);document.body.classList.toggle('contrast',S.contrast);
}
function doPing(){const r=relative({x:world.px,y:world.py},world.dirN??S.w.dir,S.w.beacon);audio.ping(r.f,r.r);world.pingBeacon?.();say(where(S.lang,r.f,r.r));}
function pulseEyes(){const e=document.createElement('i');e.className='eyering';$('#eyes').append(e);setTimeout(()=>e.remove(),1200);}

// ---------- run ----------
async function doRun(){
  if(S.running){stopRun();return;}
  if(S.won){if(S.li<LEVELS.length-1)startLevel(S.li+1);else say(t().ui.done);return;}
  if(!S.prog.length){say(t().emptyProg);audio.fail();return;}
  S.scope=[];S.pending=false;showCounts();renderProg();
  const lv=level(),res=run(S.prog,S.w),id=++S.rid;S.running=true;document.body.classList.add('running');
  world.resetRover();world.dirN=S.w.dir;let dir=S.w.dir,x=S.w.start.x,y=S.w.start.y,n=0;
  await wait(150);say(t().running,{silent:true});
  const mark=p=>{$$('#prog .it.now').forEach(e=>e.classList.remove('now'));const li=$(`#prog [data-path="${p.join('.')}"]`);if(li){li.classList.add('now');li.scrollIntoView({block:'nearest'});}};
  let last=null;
  for(const ev of res.events){
    if(id!==S.rid)return;mark(ev.path);last=ev;
    if(ev.type==='move'){n++;audio.step(pan(ev.x));pulseEyes();world.ripple(ev.x,ev.y);
      if(S.narrate)await say(t().cmd.F,{wait:true});await world.moveTo(ev.x,ev.y,reduced?80:360);x=ev.x;y=ev.y;
      if(!(ev.x===S.w.beacon.x&&ev.y===S.w.beacon.y)){const r=relative({x:ev.x,y:ev.y},ev.dir,S.w.beacon);audio.ping(r.f,r.r);}}
    else if(ev.type==='turn'){n++;audio.turn(ev.side,pan(ev.x));pulseEyes();if(S.narrate)await say(t().cmd[ev.side],{wait:true});await world.turn(ev.side,reduced?80:300);dir=ev.dir;world.dirN=dir;}
    else if(ev.type==='bump'){n++;audio.bump(pan(ev.x));await world.bump(DX[ev.dir],DY[ev.dir]);}
    else if(ev.type==='loop'){audio.loop(ev.k);if(S.narrate)await say(ev.n?fmt(t().round,{k:ev.k,n:ev.n}):t().whileStart,{wait:true});else await wait(80);}
    else if(ev.type==='check'){audio.check(ev.wall);if(S.narrate)await say(ev.wall?t().wallYes:t().wallNo,{wait:true});else await wait(120);}
    await wait(S.narrate?60:150);
  }
  if(id!==S.rid)return;
  $$('#prog .it.now').forEach(e=>e.classList.remove('now'));S.running=false;document.body.classList.remove('running');
  const len=count(S.prog),par=count(lv.solution);
  if(res.result==='goal'){
    const stars=len<=par?3:len<=par+2?2:1;S.stars[lv.id]=Math.max(S.stars[lv.id]||0,stars);store.set({...saved,lang:S.lang,voice:S.voice,narrate:S.narrate,stars:S.stars});
    S.won=true;audio.win();world.celebrate();pulseEyes();hud();
    say(fmt(t().success,{stars,len})+(S.li<LEVELS.length-1?'':' '+t().ui.done));
    $('#next').hidden=S.li>=LEVELS.length-1;
  }else if(res.result==='bump'){
    const nm=cmdName(S.prog.length?pathItem(last.path):{t:'F'});say(fmt(t().bump,{n,cmd:nm}));
  }else if(res.result==='toolong'){audio.fail();say(t().toolong);}
  else{audio.fail();const r=relative(res.final,res.final.dir,S.w.beacon);say(fmt(t().almost,{where:where(S.lang,r.f,r.r)}));setTimeout(()=>audio.ping(r.f,r.r),600);}
}
function stopRun(){S.rid++;S.running=false;document.body.classList.remove('running');$$('#prog .it.now').forEach(e=>e.classList.remove('now'));try{speechSynthesis.cancel()}catch{}}
function pathItem(p){let items=S.prog,it=null;for(const i of p){it=items[i];items=it.body||[];}return it;}

// ---------- input ----------
const KEYS={KeyF:'F',KeyL:'L',KeyR:'R',KeyO:'REP',KeyW:'WHILE',KeyI:'IFW'};
addEventListener('keydown',e=>{
  if(!S.started){if(e.code==='Enter'||e.code==='Space'){e.preventDefault();begin();}return;}
  if(e.ctrlKey||e.metaKey||e.altKey)return;const tag=e.target.tagName;
  if((e.code==='Enter'||e.code==='Space')&&tag==='BUTTON')return;
  if(tag==='SELECT')return;
  const c=e.code;
  if(S.pending&&/^(Digit|Numpad)[2-9]$/.test(c)){e.preventDefault();chooseCount(+c.slice(-1));return;}
  if(KEYS[c]){e.preventDefault();addCmd(KEYS[c]);}
  else if(c==='KeyE'){e.preventDefault();endBlock();}
  else if(c==='Backspace'||c==='Delete'){e.preventDefault();del();}
  else if(c==='Enter'){e.preventDefault();doRun();}
  else if(c==='Space'){e.preventDefault();readProg();}
  else if(c==='KeyP'){e.preventDefault();doPing();}
  else if(c==='KeyX'){e.preventDefault();$('#actions .sec:last-child')?.click();}
  else if(c==='KeyB')toggle('eyes');else if(c==='KeyN')toggle('narrate');else if(c==='KeyV')toggle('voice');else if(c==='KeyK')toggle('contrast');else if(c==='KeyM')toggle('sound');
  else if(c==='PageDown'||c==='ArrowRight'&&e.shiftKey){startLevel(S.li+1);}
  else if(c==='PageUp'||c==='ArrowLeft'&&e.shiftKey){startLevel(S.li-1);}
  else if(c==='Escape'){if(S.running)stopRun();else if(S.pending){S.pending=false;showCounts();}}
  else if(c==='KeyH'){say(t().ui.help);}
});
function toggle(k){S[k]=!S[k];if(k==='sound')audio.on=S.sound;if(k==='voice'&&!S.voice)try{speechSynthesis.cancel()}catch{};
  store.set({...saved,lang:S.lang,voice:S.voice,narrate:S.narrate,stars:S.stars});hud();
  say(`${t().ui[k]}: ${S[k]?'✓':'✗'}`);}
['voice','narrate','eyes','contrast','sound'].forEach(k=>$('#t-'+k).onclick=e=>{toggle(k);if(e.detail)e.currentTarget.blur();});
function setLang(l){S.lang=l;store.set({...saved,lang:l,voice:S.voice,narrate:S.narrate,stars:S.stars});hud();if(S.started){renderCmds();renderProg();startLevel(S.li);}else{drawStart();}}
function drawStart(){$$('.lang').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.l===S.lang)));hud();}
$$('.lang').forEach(b=>b.onclick=e=>{setLang(b.dataset.l);if(e.detail)b.blur();});
$('#next').onclick=()=>{S.won=false;$('#next').hidden=true;startLevel(S.li+1);};
function begin(){if(S.started)return;S.started=true;audio.init();audio.on=true;$('#start').classList.add('gone');$('#start').setAttribute('aria-hidden','true');$('#app').removeAttribute('inert');startLevel(S.li);setTimeout(()=>$('#start').remove(),700);}
$('#go').onclick=begin;$('#start').addEventListener('pointerdown',e=>{if(!e.target.closest('.lang'))begin();});
$('#canvas').addEventListener('click',()=>{if(S.started&&!S.running)doPing();});

// ---------- boot ----------
function boot(){
  const c=$('#canvas');
  try{world=new World3D(c,{reduced});}catch(err){console.warn('WebGL unavailable → 2D fallback',err);c.hidden=true;const fb=$('#fallback');fb.hidden=false;world=new Fallback(fb);}
  S.w=parse(level());world.build(S.w);
  const fit=()=>{const h=$('#bottom').offsetHeight;document.documentElement.style.setProperty('--barh',h+'px');world.setBar?.(h,innerWidth<700?$('#top').offsetHeight:60);world.resize();};
  new ResizeObserver(fit).observe($('#bottom'));addEventListener('resize',fit);
  $('#app').setAttribute('inert','');renderCmds();renderProg();drawStart();
  if(innerWidth<700)$('#help').hidden=true;
  window.__sono={S,startLevel,doRun,world,addCmd,renderProg,say,chooseCount,endBlock,begin};
  if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
boot();
