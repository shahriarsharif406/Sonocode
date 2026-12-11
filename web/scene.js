import * as THREE from './vendor/three.module.min.js';
const TAU=Math.PI*2, ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
const glowTex=(c1,c2)=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,c1);r.addColorStop(1,c2);g.fillStyle=r;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);};

export class World3D{
  constructor(canvas,{reduced=false}={}){
    this.reduced=reduced;this.canvas=canvas;
    this.r=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
    this.r.setPixelRatio(Math.min(devicePixelRatio||1,2));this.r.shadowMap.enabled=true;this.r.shadowMap.type=THREE.PCFSoftShadowMap;
    this.r.toneMapping=THREE.ACESFilmicToneMapping;this.r.toneMappingExposure=1.05;this.r.outputColorSpace=THREE.SRGBColorSpace;
    this.scene=new THREE.Scene();this.scene.fog=new THREE.Fog(0xbfe9ff,22,60);
    this.cam=new THREE.PerspectiveCamera(38,1,.1,100);
    this.scene.add(new THREE.HemisphereLight(0xcfeaff,0xffe3a1,1.0));
    const sun=new THREE.DirectionalLight(0xffe4b5,2.1);sun.position.set(6,12,7);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
    Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:1,far:40});sun.shadow.bias=-.0004;this.sun=sun;this.scene.add(sun,sun.target);
    this.world=new THREE.Group();this.scene.add(this.world);
    this.tweens=[];this.ripples=[];this.t0=performance.now();this.bar=0;this.shake=0;
    this.decor();this.resize();this.running=true;
    this.loop=this.loop.bind(this);requestAnimationFrame(this.loop);
    this.mats={};
  }
  decor(){
    // sea + soft clouds + pollen: depth and life behind the island
    const ct=glowTex('rgba(255,255,255,.95)','rgba(255,255,255,0)');this.clouds=[];
    for(let i=0;i<16;i++){const low=i>=7,s=new THREE.Sprite(new THREE.SpriteMaterial({map:ct,transparent:true,opacity:low?.9:.7,depthWrite:false,fog:false}));
      s.scale.set(9+Math.random()*7,3.5+Math.random()*2.2,1);
      if(low)s.position.set(-16+Math.random()*32,-3.2-Math.random()*2,-6+Math.random()*10);else s.position.set(-22+Math.random()*44,4+Math.random()*5,-14-Math.random()*14);this.scene.add(s);this.clouds.push(s);}
    const n=this.reduced?0:90,pos=new Float32Array(n*3);this.pollen=null;
    for(let i=0;i<n;i++){pos[i*3]=Math.random()*18-9;pos[i*3+1]=.4+Math.random()*4;pos[i*3+2]=Math.random()*18-9;}
    if(n){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
      this.pollen=new THREE.Points(g,new THREE.PointsMaterial({size:.12,map:glowTex('rgba(255,244,160,1)','rgba(255,244,160,0)'),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));this.scene.add(this.pollen);}
  }
  build(w){
    this.w=w;this.world.clear();this.ripples.length=0;
    const ox=-(w.W-1)/2,oz=-(w.H-1)/2;this.ox=ox;this.oz=oz;
    const grass=[0x86e34a,0x74d13a],soil=new THREE.MeshStandardMaterial({color:0xc98a4b,roughness:.9}),
      side=new THREE.MeshStandardMaterial({color:0x6ec43a,roughness:.8});
    const tile=new THREE.BoxGeometry(.98,.5,.98);
    for(let y=0;y<w.H;y++)for(let x=0;x<w.W;x++){
      const top=new THREE.MeshStandardMaterial({color:grass[(x+y)%2],roughness:.85});
      const m=new THREE.Mesh(tile,[side,side,top,soil,side,side]);m.position.set(ox+x,-.25,oz+y);m.receiveShadow=true;m.castShadow=true;this.world.add(m);
      if(!w.walls.has(x+','+y)&&!(w.beacon.x===x&&w.beacon.y===y)&&Math.random()<.35){
        const f=new THREE.Mesh(new THREE.SphereGeometry(.05,10,8),new THREE.MeshStandardMaterial({color:[0xff6b9d,0xffd23f,0xffffff][(Math.random()*3)|0],roughness:.5}));
        f.position.set(ox+x+(Math.random()-.5)*.6,.06,oz+y+(Math.random()-.5)*.6);this.world.add(f);}
    }
    // island underside
    const base=new THREE.Mesh(new THREE.BoxGeometry(w.W+.3,1.4,w.H+.3),soil);base.position.set(0,-1.15,0);base.castShadow=true;this.world.add(base);
    // hedges = walls
    const hm=[0x1fa35a,0x15894a,0x29b866].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.8}));
    w.walls.forEach(k=>{const [x,y]=k.split(',').map(Number),g=new THREE.Group();
      for(let i=0;i<4;i++){const s=new THREE.Mesh(new THREE.IcosahedronGeometry(.3+Math.random()*.1,2),hm[i%3]);
        s.position.set((Math.random()-.5)*.4,.3+(i>1?.3:0)+Math.random()*.1,(Math.random()-.5)*.4);s.castShadow=true;g.add(s);}
      g.position.set(ox+x,0,oz+y);this.world.add(g);});
    // beacon crystal
    const b=new THREE.Group(),core=new THREE.Mesh(new THREE.OctahedronGeometry(.3,0),new THREE.MeshStandardMaterial({color:0xff3d81,emissive:0xff2f7a,emissiveIntensity:1.6,roughness:.2,metalness:.2}));
    core.scale.y=1.5;core.position.y=.85;core.castShadow=true;b.add(core);
    const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex('rgba(255,90,150,.95)','rgba(255,90,150,0)'),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    halo.scale.set(1.5,1.5,1);halo.position.y=.85;b.add(halo);
    const pl=new THREE.PointLight(0xff4d8d,5,5);pl.position.y=1;b.add(pl);
    b.position.set(ox+w.beacon.x,0,oz+w.beacon.y);this.world.add(b);this.beacon=b;this.core=core;this.halo=halo;
    // rover
    const rv=new THREE.Group(),yel=new THREE.MeshStandardMaterial({color:0xffc400,roughness:.35,metalness:.1}),
      body=new THREE.Mesh(new THREE.CapsuleGeometry(.2,.22,8,16),yel);body.rotation.x=Math.PI/2;body.position.y=.3;body.castShadow=true;rv.add(body);
    const vis=new THREE.Mesh(new THREE.SphereGeometry(.16,20,14),new THREE.MeshStandardMaterial({color:0x00e5ff,emissive:0x00b8d4,emissiveIntensity:.9,roughness:.15}));
    vis.position.set(0,.43,-.1);vis.scale.set(1,.8,1);rv.add(vis);
    const nose=new THREE.Mesh(new THREE.ConeGeometry(.09,.2,12),new THREE.MeshStandardMaterial({color:0xff5a3c,roughness:.4}));nose.rotation.x=-Math.PI/2;nose.position.set(0,.3,-.43);rv.add(nose);
    const wm=new THREE.MeshStandardMaterial({color:0x2b3a55,roughness:.7});
    [[-.24,.1],[.24,.1],[-.24,-.17],[.24,-.17]].forEach(([x,z])=>{const wh=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.08,16),wm);wh.rotation.z=Math.PI/2;wh.position.set(x,.1,z);wh.castShadow=true;rv.add(wh);});
    const ant=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.25),wm);ant.position.set(.08,.62,.1);rv.add(ant);
    const tip=new THREE.Mesh(new THREE.SphereGeometry(.04,10,8),new THREE.MeshStandardMaterial({color:0xff5a3c,emissive:0xff5a3c,emissiveIntensity:1}));tip.position.set(.08,.76,.1);rv.add(tip);
    this.rover=rv;this.world.add(rv);this.resetRover();
    this.sun.target.position.set(0,0,0);this.frame();
  }
  resetRover(){const s=this.w.start;this.px=s.x;this.py=s.y;this.ang=-this.w.dir*Math.PI/2;this.dirN=this.w.dir;this.place();}
  place(){this.rover.position.set(this.ox+this.px,0,this.oz+this.py);this.rover.rotation.y=this.ang;}
  frame(){
    const W=this.w.W,H=this.w.H,span=Math.max(W,H*1.15)+1.4,asp=this.cam.aspect,fov=this.cam.fov*Math.PI/180;
    const dist=Math.max(span/(2*Math.tan(fov/2)),(W+2.2)/(2*Math.tan(fov/2)*Math.min(1.6,asp)));
    const el=asp<.8?.95:.9;this.cam.userData={dist,el};this.camBase=dist;
    this.cam.position.set(0,Math.sin(el)*dist,Math.cos(el)*dist);this.cam.lookAt(0,-.2,0);
    this.applyOffset();
  }
  applyOffset(){const w=this.canvas.clientWidth,h=this.canvas.clientHeight;this.cam.setViewOffset(w,h,0,(this.bar-(this.top||0))*.5,w,h);}
  setBar(px,top=0){this.bar=px;this.top=top;if(this.w)this.applyOffset();}
  resize(){const w=this.canvas.clientWidth||innerWidth,h=this.canvas.clientHeight||innerHeight;this.r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();if(this.w)this.frame();}
  tween(ms,fn){return new Promise(res=>{if(this.reduced)ms=Math.min(ms,120);this.tweens.push({t0:performance.now(),ms,fn,res});});}
  async moveTo(x,y,ms=380){const x0=this.px,y0=this.py;await this.tween(ms,k=>{const e=ease(k);this.px=x0+(x-x0)*e;this.py=y0+(y-y0)*e;this.hop=Math.sin(k*Math.PI)*.12;this.place();this.rover.position.y=this.hop;});this.px=x;this.py=y;this.place();}
  async turn(side,ms=300){const a0=this.ang,a1=a0+(side==='R'?-1:1)*Math.PI/2;await this.tween(ms,k=>{this.ang=a0+(a1-a0)*ease(k);this.place();});this.ang=a1;this.place();}
  async bump(dx,dy){const x0=this.px,y0=this.py;this.shake=1;await this.tween(260,k=>{const o=Math.sin(k*Math.PI)*.22;this.px=x0+dx*o;this.py=y0+dy*o;this.place();});this.px=x0;this.py=y0;this.place();}
  ripple(x,y,color=0x2ad4ff,max=3.2){
    const m=new THREE.Mesh(new THREE.RingGeometry(.28,.34,64),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,depthWrite:false,side:THREE.DoubleSide}));
    m.rotation.x=-Math.PI/2;m.position.set(this.ox+x,.03,this.oz+y);this.world.add(m);this.ripples.push({m,t0:performance.now(),max});
  }
  pingBeacon(){this.pulse=1;this.ripple(this.w.beacon.x,this.w.beacon.y,0xff3d81,2.6);}
  celebrate(){this.cel=performance.now();for(let i=0;i<4;i++)setTimeout(()=>this.ripple(this.w.beacon.x,this.w.beacon.y,[0xffd23f,0xff3d81,0x2ad4ff,0x86e34a][i],4.5),i*160);}
  loop(now){
    if(!this.running)return;requestAnimationFrame(this.loop);this.render(now);
  }
  render(now=performance.now()){
    const t=(now-this.t0)/1000;
    for(let i=this.tweens.length-1;i>=0;i--){const tw=this.tweens[i],k=Math.min(1,(now-tw.t0)/tw.ms);tw.fn(k);if(k>=1){this.tweens.splice(i,1);tw.res();}}
    for(let i=this.ripples.length-1;i>=0;i--){const q=this.ripples[i],k=(now-q.t0)/1000/1.0;if(k>=1){this.world.remove(q.m);q.m.geometry.dispose();q.m.material.dispose();this.ripples.splice(i,1);continue;}
      const s=1+k*q.max;q.m.scale.set(s,s,s);q.m.material.opacity=.9*(1-k)**1.5;}
    if(this.core){this.core.rotation.y=t*1.2;this.core.position.y=.85+Math.sin(t*2)*.06*(this.reduced?0:1);
      const p=this.pulse?Math.max(0,this.pulse-=.04):0;this.halo.scale.setScalar(1.5+p*1.2+Math.sin(t*3)*.08);}
    if(this.pollen&&!this.reduced){const a=this.pollen.geometry.attributes.position;for(let i=0;i<a.count;i++){a.array[i*3+1]+=Math.sin(t+i)*.0015;a.array[i*3]+=Math.cos(t*.5+i)*.001;}a.needsUpdate=true;}
    this.clouds.forEach((c,i)=>{c.position.x+=.003*(i%2?1:-1)*(this.reduced?0:1);if(c.position.x>26)c.position.x=-26;if(c.position.x<-26)c.position.x=26;});
    if(this.camBase&&!this.reduced){const sw=Math.sin(t*.25)*.18,el=this.cam.userData.el;this.cam.position.x=Math.sin(sw)*this.camBase*.55;this.cam.position.z=Math.cos(el)*this.camBase;this.cam.lookAt(0,-.2,0);}
    this.r.render(this.scene,this.cam);
  }
}
