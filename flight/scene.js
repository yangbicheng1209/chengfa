/* Original Canvas artwork and flight effects. No images or network required. */
const WIDTH = 1000;
const HEIGHT = 500;
const LANES = [150, 250, 350];
// Speed up the scenery, not the maths or the hero's gentle hovering rhythm.
const FLIGHT_SPEED = 2.8;
const PALETTES = {
  sky: { main:'#258ff4', light:'#98dcff', dark:'#17487d', trim:'#ffd36f', core:'#b8fbff', jet:'#47ddff' },
  solar: { main:'#ef5a63', light:'#f3f8ff', dark:'#7e2948', trim:'#ffd68b', core:'#a2f4ff', jet:'#ffb46d' },
  nova: { main:'#9c72ed', light:'#e0c7ff', dark:'#513a82', trim:'#ffe698', core:'#e0ffff', jet:'#ae9aff' }
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function polygon(ctx, points, fill, stroke = null, lineWidth = 2) {
  ctx.beginPath();
  points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  if (fill) { ctx.fillStyle=fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=lineWidth; ctx.stroke(); }
}

function ellipse(ctx, x, y, rx, ry, fill, stroke = null, lineWidth = 2) {
  ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  if (fill) { ctx.fillStyle=fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=lineWidth; ctx.stroke(); }
}

function rounded(ctx, x, y, w, h, r, fill, stroke = null, lineWidth = 2) {
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.closePath();
  if (fill) { ctx.fillStyle=fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=lineWidth; ctx.stroke(); }
}

function line(ctx, points, stroke, lineWidth = 2) {
  ctx.beginPath(); points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.strokeStyle=stroke; ctx.lineWidth=lineWidth; ctx.stroke();
}

export class FlightScene {
  constructor(canvas) {
    this.canvas=canvas; this.ctx=canvas.getContext('2d');
    this.state={phase:'idle',armor:'sky',lane:1,progress:0};
    this.y=LANES[1]; this.time=0; this.effectTime=0; this.lastTime=null;
    this.paused=false; this.destroyed=false; this.raf=null; this.shots=[]; this.particles=[];
    this.victoryBurst=false; this.flash=0; this.shake=0;
    this.motionQuery=typeof window!=='undefined'&&window.matchMedia?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
    this.reduced=!!this.motionQuery?.matches;
    this.motionListener=event=>{this.reduced=event.matches;this.lastTime=null;this.draw();this.start();};
    this.motionQuery?.addEventListener?.('change',this.motionListener);
    let seed=40719;
    const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    this.stars=Array.from({length:76},()=>({x:random()*WIDTH,y:random()*HEIGHT,r:.6+random()*1.3,speed:3+random()*13,glow:random()}));
    this.buildings=Array.from({length:28},(_,i)=>({x:i*58,w:22+random()*26,h:20+random()*64,antenna:random()>.7,light:random()>.4}));
    this._tick=this.tick.bind(this);
    this._resize=()=>this.resize();
    this.observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(this._resize):null;
    this.observer?.observe(canvas);
    if(!this.observer&&typeof window!=='undefined')window.addEventListener('resize',this._resize);
    this.resize(); this.start();
  }

  setState(next = {}) {
    if(this.destroyed)return;
    const prior=this.state.phase;
    if(['idle','playing','hit','wrong','victory'].includes(next.phase))this.state.phase=next.phase;
    if(next.armor!==undefined)this.state.armor=PALETTES[next.armor]?next.armor:'sky';
    if(Number.isFinite(next.lane))this.state.lane=clamp(Math.round(next.lane),0,2);
    if(Number.isFinite(next.progress))this.state.progress=clamp(next.progress,0,10);
    if(this.state.phase==='victory'&&prior!=='victory'){
      this.victoryBurst=true;this.burst(850,250,'#e7d4ff',46);this.burst(850,250,'#75f5ff',26);
    }
    if(prior==='victory'&&this.state.phase!=='victory'){
      this.particles=[];this.shots=[];this.victoryBurst=false;this.flash=0;
    }
    if(this.reduced)this.y=LANES[this.state.lane];
    this.draw(); this.start();
  }

  fire(correct, lane = this.state.lane) {
    if(this.destroyed)return;
    this.state.lane=clamp(Math.round(Number(lane)||0),0,2);
    if(this.reduced)this.y=LANES[this.state.lane];
    this.shots.push({correct:!!correct,lane:this.state.lane,age:0,impacted:false});
    // More than a few concurrent effects add no useful feedback.
    this.shots=this.shots.slice(-4);
    this.start();
  }

  setPaused(paused) {
    if(this.destroyed)return;
    this.paused=!!paused;this.lastTime=null;
    if(this.paused){if(this.raf!==null)cancelAnimationFrame(this.raf);this.raf=null;}
    else this.start();
  }

  resize() {
    if(this.destroyed||!this.ctx)return;
    const box=this.canvas.getBoundingClientRect();
    const cssWidth=Math.max(1,box.width||this.canvas.clientWidth||WIDTH);
    const cssHeight=Math.max(1,box.height||this.canvas.clientHeight||cssWidth/2);
    const ratio=clamp(typeof window!=='undefined'?window.devicePixelRatio||1:1,1,2);
    const width=Math.round(cssWidth*ratio),height=Math.round(cssHeight*ratio);
    if(this.canvas.width!==width)this.canvas.width=width;
    if(this.canvas.height!==height)this.canvas.height=height;
    this.scaleX=width/WIDTH;this.scaleY=height/HEIGHT;
    this.draw();
  }

  start() {
    if(this.destroyed||this.paused||!this.ctx||this.raf!==null)return;
    if(this.reduced&&!this.shots.length&&!this.particles.length){this.draw();return;}
    this.raf=requestAnimationFrame(this._tick);
  }

  tick(timestamp) {
    this.raf=null;
    if(this.destroyed||this.paused)return;
    const dt=this.lastTime===null?0:clamp((timestamp-this.lastTime)/1000,0,.05);
    this.lastTime=timestamp;
    if(!this.reduced)this.time+=dt;
    this.effectTime+=dt;
    const targetY=LANES[this.state.lane];
    this.y=this.reduced?targetY:this.y+(targetY-this.y)*(1-Math.exp(-dt*18));
    this.flash=Math.max(0,this.flash-dt*3.5);this.shake=Math.max(0,this.shake-dt*22);
    for(const shot of this.shots){
      shot.age+=dt;
      if(shot.age>=.20&&!shot.impacted){
        shot.impacted=true;
        if(shot.correct){this.flash=.52;this.shake=this.reduced?0:2.6;this.burst(842,250,'#d0faff',16);this.burst(842,250,'#b39aff',12);}
        else this.burst(655,LANES[shot.lane],'#ffcc86',7);
      }
    }
    this.shots=this.shots.filter(shot=>shot.age<.60);
    for(const p of this.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*14;}
    this.particles=this.particles.filter(p=>p.life>0);
    this.draw();
    if(!this.reduced||this.shots.length||this.particles.length)this.start();
    else this.lastTime=null;
  }

  burst(x,y,color,count) {
    for(let i=0;i<count;i++){
      const angle=Math.PI*2*i/count+Math.random()*.4;
      const speed=32+Math.random()*105;
      this.particles.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:.22+Math.random()*.18,maxLife:.4,color,r:1.6+Math.random()*2.7});
    }
    this.particles=this.particles.slice(-120);
  }

  drawSky(ctx) {
    const background=ctx.createLinearGradient(0,0,0,HEIGHT);
    background.addColorStop(0,'#07162f');background.addColorStop(.6,'#102c50');background.addColorStop(1,'#18516b');
    ctx.fillStyle=background;ctx.fillRect(0,0,WIDTH,HEIGHT);
    const nebula=ctx.createRadialGradient(570,110,15,570,110,400);
    nebula.addColorStop(0,'#425ca82b');nebula.addColorStop(.5,'#326f9221');nebula.addColorStop(1,'#10294c00');
    ctx.fillStyle=nebula;ctx.fillRect(0,0,WIDTH,HEIGHT);
    const planet=ctx.createRadialGradient(770,70,0,805,91,72);
    planet.addColorStop(0,'#c8dddc');planet.addColorStop(.65,'#8baebd');planet.addColorStop(1,'#5a7c9a');
    ellipse(ctx,805,91,50,50,planet);
    ctx.save();ctx.translate(805,91);ctx.rotate(-.28);ellipse(ctx,0,0,89,12,null,'#b3dce556',3);ctx.restore();
    ellipse(ctx,820,86,48,49,'#112d4d55');
    ctx.save();
    for(const star of this.stars){
      const x=(star.x-this.time*star.speed*FLIGHT_SPEED%WIDTH+WIDTH)%WIDTH;
      ctx.globalAlpha=.3+star.glow*.4;
      ellipse(ctx,x,star.y,star.r,star.r,'#d4edff');
      if(star.r>1.5){line(ctx,[[x-3,star.y],[x+3,star.y]],'#b9deff7a',.7);}
    }
    ctx.restore();
    // The hazy horizon and two slowly drifting silhouettes give a sense of height.
    const haze=ctx.createLinearGradient(0,300,0,HEIGHT);
    haze.addColorStop(0,'#348eb300');haze.addColorStop(1,'#7ad4d829');
    ctx.fillStyle=haze;ctx.fillRect(0,300,WIDTH,200);
    this.drawCity(ctx,465,.48,6,'#2b5b75',.38);
    this.drawCity(ctx,512,.8,13,'#173b57',.72);
    ctx.save();ctx.globalAlpha=.12;
    for(let i=0;i<5;i++){
      const x=((i*260+90-this.time*16*FLIGHT_SPEED)%1320+1320)%1320-160;
      ellipse(ctx,x,415+(i%2)*35,125,11,'#a2e2e7');
    }
    ctx.restore();
    if(!this.reduced){
      ctx.save();ctx.globalAlpha=.19;
      for(let i=0;i<8;i++){
        const x=((i*171-this.time*(68+i*11)*FLIGHT_SPEED)%1220+1220)%1220-150;
        const y=45+(i*83)%415;
        line(ctx,[[x,y],[x+44+(i%3)*23,y]],'#98d9f9',i%2+1);
      }
      ctx.restore();
    }
    const edge=ctx.createLinearGradient(0,0,WIDTH,0);
    edge.addColorStop(0,'#06142b33');edge.addColorStop(.4,'#06142b00');edge.addColorStop(1,'#06142b24');
    ctx.fillStyle=edge;ctx.fillRect(0,0,WIDTH,HEIGHT);
  }

  drawCity(ctx, baseline, scale, speed, color, opacity) {
    ctx.save();ctx.globalAlpha=opacity;
    for(const b of this.buildings){
      const x=((b.x-this.time*speed*FLIGHT_SPEED)%1624+1624)%1624-180;
      const w=b.w*scale,h=b.h*scale;
      polygon(ctx,[[x,baseline],[x,baseline-h],[x+w*.25,baseline-h],[x+w*.25,baseline-h-8*scale],[x+w*.75,baseline-h-8*scale],[x+w*.75,baseline-h],[x+w,baseline-h],[x+w,baseline]],color);
      if(b.antenna)line(ctx,[[x+w/2,baseline-h-7*scale],[x+w/2,baseline-h-22*scale]],color,2*scale);
      if(b.light){ctx.fillStyle='#80d8da55';for(let row=0;row<3;row++)ctx.fillRect(x+w*.25,baseline-h+8*scale+row*10*scale,3*scale,4*scale);}
      polygon(ctx,[[x-6*scale,baseline],[x+w+7*scale,baseline],[x+w*.58,baseline+14*scale],[x+w*.35,baseline+20*scale]],color);
    }
    ctx.restore();
  }

  drawLanes(ctx) {
    ctx.save();ctx.setLineDash([6,12]);ctx.lineWidth=1;
    for(let i=0;i<3;i++){
      const alpha=i===this.state.lane ? .14 : .055;
      ctx.strokeStyle=`rgba(144,217,241,${alpha})`;
      ctx.beginPath();ctx.moveTo(265,LANES[i]);ctx.lineTo(740,LANES[i]);ctx.stroke();
    }
    ctx.restore();
  }

  drawHero(ctx) {
    const c=PALETTES[this.state.armor];
    const bob=this.reduced?0:Math.sin(this.time*3.3)*4;
    const lean=clamp((LANES[this.state.lane]-this.y)*.0015,-.13,.13);
    ctx.save();ctx.translate(190,this.y+bob);
    ctx.scale(1,Math.min(1,this.scaleX/this.scaleY));ctx.rotate(lean);
    const pulse=this.reduced?1:1+Math.sin(this.time*34)*.1;
    // Twin jets remain behind the backpack and never obscure the math gates.
    for(const y of [-18,22]){
      const flame=ctx.createLinearGradient(-215,y,-27,y);
      flame.addColorStop(0,c.jet+'00');flame.addColorStop(.45,c.jet+'a0');flame.addColorStop(.79,c.jet);flame.addColorStop(1,'#f1ffff');
      polygon(ctx,[[-31,y-10],[-215*pulse,y-2],[-155*pulse,y+4],[-38,y+11]],flame);
      polygon(ctx,[[-33,y-5],[-142*pulse,y],[-34,y+6]],'#efffffee');
    }
    // Swept wings and angular blue/red/amber armor make the silhouette unmistakably humanoid.
    polygon(ctx,[[-21,-29],[-67,-69],[-83,-62],[-56,-15],[-29,3]],c.dark,'#09283c',3);
    polygon(ctx,[[-22,-23],[-62,-57],[-66,-46],[-41,-9]],c.light);
    polygon(ctx,[[-23,8],[-71,48],[-58,58],[-18,38]],c.dark,'#09283c',3);
    polygon(ctx,[[-31,16],[-60,44],[-54,46],[-20,24]],c.trim);
    rounded(ctx,-39,-24,23,58,6,c.dark,'#09283c',3);
    rounded(ctx,-40,-19,11,15,3,c.light);rounded(ctx,-40,16,11,12,3,c.main);
    // Bent back leg, forward leg, and clearly separate boots.
    polygon(ctx,[[-11,28],[-25,53],[-47,65],[-37,75],[-14,63],[6,40]],c.main,'#09283c',3);
    polygon(ctx,[[-48,61],[-61,68],[-58,79],[-38,78],[-34,70]],c.dark,'#09283c',3);
    polygon(ctx,[[8,28],[25,43],[25,65],[40,64],[43,34],[27,20]],c.light,'#09283c',3);
    polygon(ctx,[[25,59],[20,74],[46,74],[50,65],[40,60]],c.main,'#09283c',3);
    line(ctx,[[27,69],[43,69]],c.trim,3);
    polygon(ctx,[[-20,-28],[9,-33],[30,-14],[25,25],[5,42],[-22,26],[-28,0]],c.main,'#09283c',3);
    polygon(ctx,[[-16,-21],[7,-26],[22,-12],[18,4],[-14,1]],c.light);
    polygon(ctx,[[-20,8],[22,11],[17,25],[3,34],[-15,23]],c.dark);
    line(ctx,[[-17,8],[2,15],[22,11]],c.trim,3);
    const core=ctx.createRadialGradient(2,-8,0,2,-8,16);
    core.addColorStop(0,'#ffffff');core.addColorStop(.35,c.core);core.addColorStop(1,c.jet+'00');
    ellipse(ctx,2,-8,16,16,core);polygon(ctx,[[2,-17],[10,-9],[2,0],[-6,-9]],c.core,'#ffffffb3',1.4);
    // Helmet: central crest, bright eye visor, and cheek guards.
    polygon(ctx,[[-18,-56],[-7,-71],[12,-68],[23,-51],[18,-31],[-6,-30],[-20,-39]],c.light,'#09283c',3);
    polygon(ctx,[[-5,-69],[0,-84],[7,-69],[8,-49],[1,-42],[-5,-49]],c.trim,'#09283c',2.5);
    polygon(ctx,[[-16,-53],[0,-47],[17,-52],[13,-41],[-2,-37],[-14,-43]],c.dark);
    polygon(ctx,[[-12,-49],[-2,-45],[12,-48],[9,-43],[-1,-42],[-10,-45]],'#c2fcff');
    polygon(ctx,[[-5,-35],[3,-31],[10,-35],[8,-29],[-3,-27]],c.main);
    // One arm is aimed toward the next answer gate; the other carries a small shield.
    polygon(ctx,[[21,-20],[35,-17],[39,1],[61,4],[60,19],[29,15],[22,2]],c.main,'#09283c',3);
    polygon(ctx,[[49,0],[68,3],[74,10],[67,20],[49,17]],c.light,'#09283c',3);
    rounded(ctx,65,5,13,10,3,c.dark,'#09283c',2);
    ellipse(ctx,78,10,4,6,c.core);
    polygon(ctx,[[-19,-18],[-34,-7],[-35,16],[-24,22],[-16,4]],c.light,'#09283c',3);
    polygon(ctx,[[-42,3],[-25,6],[-20,23],[-32,36],[-47,22]],c.main,'#09283c',3);
    line(ctx,[[-39,13],[-29,16],[-34,24]],c.trim,3);
    // A soft aura keeps the suit readable against both stars and city silhouettes.
    ctx.restore();
  }

  drawMonster(ctx) {
    if(this.state.phase==='victory')return;
    const bob=this.reduced?0:Math.sin(this.time*2.1+1)*6;
    const damage=this.state.progress/10;
    ctx.save();ctx.translate(850,250+bob);
    ctx.scale(1,Math.min(1,this.scaleX/this.scaleY));
    const halo=ctx.createRadialGradient(0,0,20,0,0,130);
    halo.addColorStop(0,'#a988e927');halo.addColorStop(1,'#a988e900');
    ellipse(ctx,0,0,130,130,halo);
    // Hovering engines, armored legs and oversized but friendly-looking claws.
    for(const x of [-28,28]){
      const jet=ctx.createLinearGradient(0,55,0,106);
      jet.addColorStop(0,'#a89aff7f');jet.addColorStop(1,'#9a8bff00');
      polygon(ctx,[[x-12,56],[x-5,103],[x+11,63]],jet);
    }
    polygon(ctx,[[-23,31],[-42,53],[-42,72],[-18,72],[-5,44]],'#655091','#17263f',3);
    polygon(ctx,[[21,31],[42,53],[42,72],[18,72],[5,44]],'#655091','#17263f',3);
    line(ctx,[[-36,64],[-22,64]],'#c0a2e9',3);line(ctx,[[23,64],[36,64]],'#c0a2e9',3);
    polygon(ctx,[[-43,-28],[-69,-12],[-65,23],[-45,38],[-34,20],[-43,4],[-27,-4]],'#76569d','#17263f',3);
    polygon(ctx,[[43,-28],[69,-12],[65,23],[45,38],[34,20],[43,4],[27,-4]],'#76569d','#17263f',3);
    for(const sign of [-1,1]){
      polygon(ctx,[[sign*56,15],[sign*74,20],[sign*70,33],[sign*62,27],[sign*53,39],[sign*45,28]],'#c6a7e4','#17263f',2.5);
      polygon(ctx,[[sign*44,-33],[sign*72,-40],[sign*63,-13],[sign*43,-9]],'#a988cf','#17263f',3);
    }
    polygon(ctx,[[-34,-30],[0,-42],[34,-30],[39,16],[20,43],[-20,43],[-39,16]],'#705199','#17263f',3);
    polygon(ctx,[[-29,-21],[0,-30],[29,-21],[23,4],[0,16],[-23,4]],'#9e7bc3');
    polygon(ctx,[[-16,11],[0,3],[16,11],[11,29],[-11,29]],'#342d59','#d1abec',2);
    ellipse(ctx,0,15,7,7,'#a6f4f1');ellipse(ctx,0,15,3,3,'#efffff');
    line(ctx,[[-23,28],[-14,35],[14,35],[23,28]],'#b49acb',2);
    // Horns sweep outward. Rounded eye highlights keep the monster playful.
    polygon(ctx,[[-27,-57],[-43,-89],[-18,-73],[-11,-53]],'#d6bfdd','#17263f',3);
    polygon(ctx,[[27,-57],[43,-89],[18,-73],[11,-53]],'#d6bfdd','#17263f',3);
    polygon(ctx,[[-29,-66],[-3,-75],[26,-65],[32,-39],[16,-20],[-16,-20],[-34,-42]],'#9570b4','#17263f',3);
    polygon(ctx,[[-25,-56],[-4,-50],[-11,-39],[-24,-43]],'#e8e897','#38445d',2);
    polygon(ctx,[[25,-56],[4,-50],[11,-39],[24,-43]],'#e8e897','#38445d',2);
    ellipse(ctx,-16,-47,2,3,'#2a304e');ellipse(ctx,16,-47,2,3,'#2a304e');
    line(ctx,[[-10,-31],[0,-28],[10,-31]],'#3b3258',2.5);
    // Ten readable shield segments fade as correct answers land.
    ctx.lineCap='round';
    for(let i=0;i<10;i++){
      const start=-Math.PI/2+i*Math.PI/5+.055,end=start+Math.PI/5-.11;
      ctx.beginPath();ctx.ellipse(0,-2,104,113,0,start,end);
      ctx.strokeStyle=i<Math.round(this.state.progress)?'#7f83b81b':'#b7a1f2b0';ctx.lineWidth=4;ctx.stroke();
    }
    ctx.globalAlpha=Math.max(.1,.45-damage*.35);
    ellipse(ctx,0,-2,108,117,null,'#b8a5f4',1);
    ctx.restore();
  }

  drawShots(ctx) {
    for(const shot of this.shots){
      const y=LANES[shot.lane],t=shot.age;
      ctx.save();
      if(t<.27){
        const alpha=Math.min(1,(.27-t)/.09);
        const endX=shot.correct?842:655,endY=shot.correct?250:y;
        ctx.globalAlpha=alpha;
        ctx.shadowColor=shot.correct?'#80e9ff':'#ffbd83';ctx.shadowBlur=15;
        const originY=this.y+(this.reduced?0:Math.sin(this.time*3.3)*4)+10*Math.min(1,this.scaleX/this.scaleY);
        const points=shot.correct?[[267,originY],[650,y],[endX,endY]]:[[267,originY],[endX,endY]];
        line(ctx,points,shot.correct?'#57d5ff7a':'#f7ba8270',13);
        line(ctx,points,shot.correct?'#a5f4ff':'#ffd59d',5);
        line(ctx,points,'#ffffff',1.7);
      }
      if(t>.18){
        const x=shot.correct?842:655,targetY=shot.correct?250:y;
        const age=(t-.18)/.42;
        ctx.globalAlpha=(1-age)*.75;
        const radius=15+age*(shot.correct?65:38);
        ellipse(ctx,x,targetY,radius,radius,null,shot.correct?'#c5fcff':'#ffd69f',shot.correct?3:2);
        if(shot.correct){
          ctx.translate(x,targetY);ctx.rotate(age*.5);
          for(let i=0;i<8;i++){
            const angle=i*Math.PI/4;
            line(ctx,[[Math.cos(angle)*(radius*.6),Math.sin(angle)*(radius*.6)],[Math.cos(angle)*(radius+12),Math.sin(angle)*(radius+12)]],'#e3feff',2);
          }
        }
      }
      ctx.restore();
    }
  }

  drawParticles(ctx) {
    ctx.save();
    for(const p of this.particles){ctx.globalAlpha=clamp(p.life/.28,0,1);ellipse(ctx,p.x,p.y,p.r,p.r,p.color);}
    ctx.restore();
    if(this.state.phase==='victory'){
      ctx.save();ctx.globalAlpha=.6;
      const ring=60+(this.reduced?0:Math.sin(this.time*2)*5);
      ellipse(ctx,850,250,ring,ring,null,'#abf4e9',2);
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3+(this.reduced?0:this.time*.15);
        const x=850+Math.cos(a)*ring,y=250+Math.sin(a)*ring;
        polygon(ctx,[[x,y-6],[x+2,y-2],[x+6,y],[x+2,y+2],[x,y+6],[x-2,y+2],[x-6,y],[x-2,y-2]],'#d9ffff');
      }
      ctx.restore();
    }
  }

  draw() {
    if(this.destroyed||!this.ctx)return;
    const ctx=this.ctx;
    ctx.setTransform(this.scaleX||1,0,0,this.scaleY||1,0,0);
    ctx.clearRect(0,0,WIDTH,HEIGHT);ctx.save();
    if(this.shake&&!this.reduced)ctx.translate(Math.sin(this.effectTime*75)*this.shake,Math.cos(this.effectTime*57)*this.shake*.5);
    this.drawSky(ctx);this.drawLanes(ctx);this.drawMonster(ctx);this.drawHero(ctx);this.drawShots(ctx);this.drawParticles(ctx);
    if(this.flash>0){ctx.fillStyle=`rgba(171,234,255,${this.flash*.1})`;ctx.fillRect(0,0,WIDTH,HEIGHT);}
    ctx.restore();
  }

  destroy() {
    if(this.destroyed)return;
    this.destroyed=true;
    if(this.raf!==null)cancelAnimationFrame(this.raf);
    this.raf=null;this.observer?.disconnect();
    if(!this.observer&&typeof window!=='undefined')window.removeEventListener('resize',this._resize);
    this.motionQuery?.removeEventListener?.('change',this.motionListener);
    this.shots=[];this.particles=[];
  }
}
