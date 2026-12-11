// Sonocode levels. Map chars: S start, B beacon, # wall, . floor. dir: 0=N 1=E 2=S 3=W
// prog item: {t:'F'|'L'|'R'} | {t:'REP',n,body:[]} | {t:'WHILE',body:[]} (while path clear) | {t:'IFW',body:[]} (if wall ahead)
const F={t:'F'},L={t:'L'},R={t:'R'};
const rep=(n,...body)=>({t:'REP',n,body}), whl=(...body)=>({t:'WHILE',body}), ifw=(...body)=>({t:'IFW',body});
export const LEVELS=[
 {id:1,concept:'seq',dir:1,allow:['F'],map:["......","S...B.","......"],solution:[F,F,F,F]},
 {id:2,concept:'turns',dir:1,allow:['F','L','R'],map:["S....","....." ,"...B.","....."],solution:[F,F,F,R,F,F]},
 {id:3,concept:'walls',dir:1,allow:['F','L','R'],map:["S.#...","..#...","......","...B.."],solution:[R,F,F,L,F,F,F,R,F]},
 {id:4,concept:'repeat',dir:1,allow:['F','L','R','REP'],map:["........","S......B","........"],solution:[rep(7,F)]},
 {id:5,concept:'pattern',dir:1,allow:['F','L','R','REP'],map:["S.....","......","......","......","....B.","......"],solution:[rep(4,F,R,F,L)]},
 {id:6,concept:'while',dir:1,allow:['F','L','R','REP','WHILE'],map:["........","S......#","......B."],solution:[whl(F),R,F]},
 {id:7,concept:'if',dir:1,allow:['F','L','R','REP','WHILE','IFW'],map:["S....",".....",".....",".....","B...."],solution:[rep(12,ifw(R),F)]},
 {id:8,concept:'debug',dir:1,allow:['F','L','R'],map:["S.#...","..#...","......","...B.."],start:[R,F,F,L,F,F,F,L,F],solution:[R,F,F,L,F,F,F,R,F]},
 {id:9,concept:'debug',dir:1,allow:['F','L','R','REP'],map:["S.....","......","......","......","....B.","......"],start:[rep(4,F,L,F,R)],solution:[rep(4,F,R,F,L)]},
];
export function parse(level){
  const rows=level.map,H=rows.length,W=rows[0].length;let start,beacon;const walls=new Set();
  rows.forEach((r,y)=>[...r].forEach((c,x)=>{if(c==='S')start={x,y};if(c==='B')beacon={x,y};if(c==='#')walls.add(x+','+y);}));
  return {W,H,start,beacon,walls,dir:level.dir};
}
export const count=items=>items.reduce((a,i)=>a+1+(i.body?count(i.body):0),0);
export const clone=o=>JSON.parse(JSON.stringify(o));
