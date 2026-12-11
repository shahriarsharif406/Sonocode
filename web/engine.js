// Interpreter: turns a program into a list of step events. Pure (no DOM) so it is testable.
export const DX=[0,1,0,-1],DY=[-1,0,1,0];
export function run(prog,world,maxSteps=400){
  let {x,y}=world.start,dir=world.dir;const ev=[];let steps=0,done=null;
  const blocked=(nx,ny)=>nx<0||ny<0||nx>=world.W||ny>=world.H||world.walls.has(nx+','+ny);
  const ahead=()=>blocked(x+DX[dir],y+DY[dir]);
  const push=e=>{ev.push({...e,x,y,dir});};
  function exec(items,path){
    for(let i=0;i<items.length;i++){
      if(done)return;const it=items[i],p=[...path,i];
      if(++steps>maxSteps){done='toolong';return;}
      if(it.t==='F'){
        if(ahead()){push({type:'bump',path:p});done='bump';return;}
        x+=DX[dir];y+=DY[dir];push({type:'move',path:p});
        if(x===world.beacon.x&&y===world.beacon.y){done='goal';return;}
      }else if(it.t==='L'){dir=(dir+3)%4;push({type:'turn',side:'L',path:p});}
      else if(it.t==='R'){dir=(dir+1)%4;push({type:'turn',side:'R',path:p});}
      else if(it.t==='REP'){for(let k=0;k<it.n&&!done;k++){push({type:'loop',k:k+1,n:it.n,path:p});exec(it.body,p);}}
      else if(it.t==='WHILE'){let g=0;push({type:'loop',k:0,n:0,path:p});while(!ahead()&&!done){if(++g>200){done='toolong';return;}exec(it.body,p);}}
      else if(it.t==='IFW'){const w=ahead();push({type:'check',wall:w,path:p});if(w)exec(it.body,p);}
    }
  }
  exec(prog,[]);
  const atGoal=x===world.beacon.x&&y===world.beacon.y;
  return {events:ev,result:atGoal?'goal':(done||'end'),final:{x,y,dir},steps};
}
// beacon position relative to rover: f=cells ahead (neg=behind), r=cells to the right (neg=left)
export function relative(pos,dir,b){
  const dx=b.x-pos.x,dy=b.y-pos.y;
  const f=dx*DX[dir]+dy*DY[dir],r=dx*(-DY[dir])+dy*DX[dir];
  return {f,r};
}
