/* Original Canvas artwork and flight effects. No images or network required. */
import { armorById, drawArmor } from './armors.js?v=armor8-r1';

const WIDTH = 1000;
const HEIGHT = 500;
const LANES = [150, 250, 350];
// Speed up the scenery, not the maths or the hero's gentle hovering rhythm.
const FLIGHT_SPEED = 2.8;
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

function line(ctx, points, stroke, lineWidth = 2) {
  ctx.beginPath(); points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.strokeStyle=stroke; ctx.lineWidth=lineWidth; ctx.stroke();
}

function star(ctx,x,y,r,color,points=5,angle=-Math.PI/2) {
  polygon(ctx,Array.from({length:points*2},(_,i)=>{
    const a=angle+i*Math.PI/points, radius=i%2?r*.43:r;
    return [x+Math.cos(a)*radius,y+Math.sin(a)*radius];
  }),color);
}

export class FlightScene {
  constructor(canvas) {
    this.canvas=canvas; this.ctx=canvas.getContext('2d');
    this.state={phase:'idle',armor:'sky',lane:1,progress:0};
    this.y=LANES[1]; this.time=0; this.effectTime=0; this.lastTime=null;
    this.paused=false; this.destroyed=false; this.raf=null; this.shots=[]; this.particles=[];
    this.victoryBurst=false; this.flash=0; this.shake=0;
    this.hit=null;this.shards=[];this.finisher=null;this.monsterGone=false;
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
    const prior=this.state.phase,priorProgress=this.state.progress;
    if(['idle','playing','hit','wrong','ultimate','victory'].includes(next.phase))this.state.phase=next.phase;
    if(next.armor!==undefined)this.state.armor=armorById(next.armor).id;
    if(Number.isFinite(next.lane))this.state.lane=clamp(Math.round(next.lane),0,2);
    if(Number.isFinite(next.progress))this.state.progress=clamp(next.progress,0,10);
    if(this.state.phase==='idle'||this.state.progress<priorProgress||(['ultimate','victory'].includes(prior)&&this.state.phase==='playing'))this.cancelEffects();
    if(this.state.phase==='victory'&&prior!=='victory'){
      this.finisher=null;this.hit=null;this.shots=[];this.shards=[];this.flash=0;this.shake=0;this.monsterGone=true;
      this.victoryBurst=true;this.burst(850,250,'#e7d4ff',46);this.burst(850,250,'#75f5ff',26);
    }
    if(prior==='victory'&&this.state.phase!=='victory'){
      this.particles=[];this.shots=[];this.victoryBurst=false;this.flash=0;
    }
    if(this.reduced)this.y=LANES[this.state.lane];
    this.draw(); this.start();
  }

  fire(correct, lane = this.state.lane) {
    if(this.destroyed||this.finisher)return;
    this.state.lane=clamp(Math.round(Number(lane)||0),0,2);
    if(this.reduced)this.y=LANES[this.state.lane];
    this.shots.push({correct:!!correct,lane:this.state.lane,age:0,impacted:false});
    // More than a few concurrent effects add no useful feedback.
    this.shots=this.shots.slice(-4);
    this.start();
  }

  ultimate(lane = this.state.lane) {
    if(this.destroyed)return;
    this.cancelEffects();
    this.state.phase='ultimate';this.state.lane=clamp(Math.round(Number(lane)||0),0,2);
    if(this.reduced)this.y=LANES[this.state.lane];
    this.finisher={age:0,armor:this.state.armor,lane:this.state.lane,impacted:false,shattered:false};
    this.lastTime=null;this.draw();this.start();
  }

  cancelEffects() {
    this.shots=[];this.particles=[];this.shards=[];this.hit=null;this.finisher=null;
    this.flash=0;this.shake=0;this.victoryBurst=false;this.monsterGone=false;
    if(this.reduced&&this.raf!==null){cancelAnimationFrame(this.raf);this.raf=null;this.lastTime=null;}
    if(!this.destroyed){this.draw();this.start();}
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
    if(this.reduced&&!this.shots.length&&!this.particles.length&&!this.shards.length&&!this.hit&&!this.finisher){this.draw();return;}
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
    if(this.hit){this.hit.age+=dt;if(this.hit.age>=this.hit.duration)this.hit=null;}
    for(const shot of this.shots){
      shot.age+=dt;
      if(shot.age>=.20&&!shot.impacted){
        shot.impacted=true;
        if(shot.correct){
          this.hit={age:0,duration:.35,strong:false};this.flash=.32;this.shake=this.reduced?0:3.6;
          this.burst(842,250,'#fff3d2',20);this.burst(842,250,'#a7efff',13);this.shieldShards(8,.34);
        }
        else this.burst(655,LANES[shot.lane],'#ffcc86',7);
      }
    }
    this.shots=this.shots.filter(shot=>shot.age<.60);
    if(this.finisher){
      const finisher=this.finisher;finisher.age+=dt;
      const colors=armorById(finisher.armor).palette;
      if(finisher.age>=1.08&&!finisher.impacted){
        finisher.impacted=true;this.hit={age:0,duration:.5,strong:true};
        this.flash=.38;this.shake=this.reduced?0:4.5;
        this.burst(850,250,colors.core,28,{life:.6,speed:180,shape:'star'});this.shieldShards(15,.55);
      }
      if(finisher.age>=1.35&&!finisher.shattered){
        finisher.shattered=true;this.monsterGone=true;
        this.burst(850,250,colors.trim,42,{life:.65,speed:230,shape:'star'});
        this.burst(850,250,colors.jet,34,{life:.65,speed:180,shape:'diamond'});this.shieldShards(18,.6);
      }
      if(finisher.age>=2.2){
        this.finisher=null;this.hit=null;this.shots=[];this.particles=[];this.shards=[];
        this.flash=0;this.shake=0;this.monsterGone=true;
      }
    }
    for(const p of this.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*14;}
    this.particles=this.particles.filter(p=>p.life>0);
    for(const shard of this.shards){shard.life-=dt;shard.x+=shard.vx*dt;shard.y+=shard.vy*dt;if(!this.reduced)shard.angle+=dt*shard.spin;}
    this.shards=this.shards.filter(shard=>shard.life>0);
    this.draw();
    if(!this.reduced||this.shots.length||this.particles.length||this.shards.length||this.hit||this.finisher)this.start();
    else this.lastTime=null;
  }

  burst(x,y,color,count,options={}) {
    for(let i=0;i<count;i++){
      const angle=Math.PI*2*i/count+Math.random()*.4;
      const speed=options.speed||32+Math.random()*105;
      const life=options.life||.22+Math.random()*.18;
      const move=this.reduced ? .08 : 1;
      this.particles.push({x,y,vx:Math.cos(angle)*speed*move,vy:Math.sin(angle)*speed*move,life,maxLife:life,color,r:options.shape?3+Math.random()*5:1.6+Math.random()*2.7,shape:options.shape||'dot'});
    }
    this.particles=this.particles.slice(-180);
  }

  shieldShards(count,duration) {
    for(let i=0;i<count;i++){
      const angle=Math.PI*2*i/count+.3,move=this.reduced ? .08 : 1;
      this.shards.push({x:850+Math.cos(angle)*92,y:250+Math.sin(angle)*102,vx:Math.cos(angle)*(90+i%3*32)*move,vy:Math.sin(angle)*(85+i%4*21)*move,angle,spin:i%2?4:-4,life:duration,maxLife:duration,r:7+i%3*3});
    }
    this.shards=this.shards.slice(-50);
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
    const c=armorById(this.state.armor).palette;
    const bob=this.reduced?0:Math.sin(this.time*3.3)*4;
    const lean=this.reduced?0:clamp((LANES[this.state.lane]-this.y)*.0015,-.13,.13);
    const charge=this.finisher?Math.min(1,this.finisher.age/.55)*clamp((2.2-this.finisher.age)/.45,0,1):0;
    ctx.save();ctx.translate(190,this.y+bob);
    ctx.scale(1,Math.min(1,this.scaleX/this.scaleY));ctx.rotate(lean);
    const pulse=this.reduced?1:1+Math.sin(this.time*34)*.1;
    for(const y of [-18,22]){
      const length=215+charge*55;
      const flame=ctx.createLinearGradient(-length,y,-27,y);
      flame.addColorStop(0,c.jet+'00');flame.addColorStop(.45,c.jet+'a0');flame.addColorStop(.79,c.jet);flame.addColorStop(1,'#f1ffff');
      polygon(ctx,[[-31,y-10-charge*4],[-length*pulse,y-2],[-155*pulse,y+4],[-38,y+11+charge*4]],flame);
      polygon(ctx,[[-33,y-5],[-(142+charge*28)*pulse,y],[-34,y+6]],'#efffffee');
    }
    drawArmor(ctx,this.state.armor,{time:this.time,reduced:this.reduced,charge});
    ctx.restore();
  }

  drawMonster(ctx) {
    if(this.state.phase==='victory'||this.monsterGone)return;
    const bob=this.reduced?0:Math.sin(this.time*2.1+1)*6;
    const damage=this.state.progress/10;
    const power=this.hit?Math.pow(1-clamp(this.hit.age/this.hit.duration,0,1),.65):0;
    const recoil=power*(this.hit?.strong?42:28);
    ctx.save();ctx.translate(850+(this.reduced?0:recoil),250+bob-(this.reduced?0:power*12));
    ctx.scale(1,Math.min(1,this.scaleX/this.scaleY));
    if(!this.reduced)ctx.rotate(power*.20);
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
    if(power){
      // Local armor highlights communicate damage without flashing the whole sky.
      ctx.save();ctx.globalAlpha=power*.78;
      polygon(ctx,[[-29,-66],[-3,-75],[26,-65],[32,-39],[16,-20],[-16,-20],[-34,-42]],'#fff3d6','#fff8e9',2);
      polygon(ctx,[[-34,-30],[0,-42],[34,-30],[39,16],[20,43],[-20,43],[-39,16]],'#fff1d0','#fff8e9',2);
      polygon(ctx,[[-43,-28],[-69,-12],[-65,23],[-45,38],[-34,20],[-43,4],[-27,-4]],'#fff0cf');
      polygon(ctx,[[43,-28],[69,-12],[65,23],[45,38],[34,20],[43,4],[27,-4]],'#fff0cf');
      ctx.restore();
    }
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
        const radius=this.reduced?(shot.correct?70:34):15+age*(shot.correct?65:38);
        ellipse(ctx,x,targetY,radius,radius,null,shot.correct?'#c5fcff':'#ffd69f',shot.correct?3:2);
        if(shot.correct){
          ctx.translate(x,targetY);if(!this.reduced)ctx.rotate(age*.5);
          for(let i=0;i<8;i++){
            const angle=i*Math.PI/4;
            line(ctx,[[Math.cos(angle)*(radius*.6),Math.sin(angle)*(radius*.6)],[Math.cos(angle)*(radius+12),Math.sin(angle)*(radius+12)]],'#e3feff',2);
          }
        }
      }
      ctx.restore();
    }
  }

  drawHitEffects(ctx) {
    if(this.hit){
      const age=clamp(this.hit.age/this.hit.duration,0,1),power=1-age;
      const radius=this.reduced?100:28+age*125;
      ctx.save();ctx.globalAlpha=power*.9;
      ellipse(ctx,850,250,radius,radius*.9,null,'#fff0c5',this.hit.strong?6:4);
      ctx.globalAlpha=power*.65;
      ellipse(ctx,850,250,radius+10,radius*.9+10,null,'#9ceeff',2);
      // Angular broken-shield lines remain legible with motion reduced.
      line(ctx,[[768,202],[798,220],[785,243],[819,255],[804,286]],'#ffe8b0',4);
      line(ctx,[[790,245],[765,263],[779,291]],'#fff8df',2.5);
      line(ctx,[[882,176],[866,205],[895,217],[877,242]],'#ffe8b0',3);
      star(ctx,816,224,13,'#fff7df',4);star(ctx,892,280,10,'#c5fbff',4);
      ctx.restore();
    }
    ctx.save();
    for(const shard of this.shards){
      ctx.save();ctx.translate(shard.x,shard.y);if(!this.reduced)ctx.rotate(shard.angle);
      ctx.globalAlpha=clamp(shard.life/shard.maxLife,0,1)*.85;
      polygon(ctx,[[-shard.r,-shard.r*.5],[shard.r*.6,-shard.r],[shard.r,shard.r*.4],[-shard.r*.3,shard.r]],'#b9ceff88','#e7e6ff',1.3);
      ctx.restore();
    }
    ctx.restore();
  }

  drawUltimate(ctx) {
    const finisher=this.finisher;if(!finisher)return;
    const age=finisher.age,c=armorById(finisher.armor).palette;
    const sy=this.y+(this.reduced?0:Math.sin(this.time*3.3)*4)+10*Math.min(1,this.scaleX/this.scaleY);
    ctx.save();
    if(age<.72){
      const charge=clamp(age/.55,0,1),fade=clamp((.72-age)/.18,0,1);
      const x=204,y=this.y,radius=this.reduced?72:98-charge*45;
      ctx.globalAlpha=fade*(.3+charge*.6);ctx.lineWidth=3;
      ellipse(ctx,x,y,radius,radius,null,c.jet,3);
      ellipse(ctx,x,y,radius+17,radius+17,null,c.trim,1.5);
      for(let i=0;i<6;i++){
        const angle=i*Math.PI/3+(this.reduced?0:age*2.5);
        const px=x+Math.cos(angle)*radius,py=y+Math.sin(angle)*radius;
        star(ctx,px,py,4+charge*3,c.core,4);
        line(ctx,[[px,py],[x+Math.cos(angle)*26,y+Math.sin(angle)*26]],c.jet,1);
      }
      const glow=ctx.createRadialGradient(x,y,0,x,y,80);
      glow.addColorStop(0,c.core+'88');glow.addColorStop(1,c.jet+'00');ellipse(ctx,x,y,80,80,glow);
    }
    const beam=clamp((age-.55)/.12,0,1)*clamp((1.55-age)/.25,0,1);
    if(beam>0){
      ctx.globalAlpha=beam;ctx.lineJoin='round';ctx.lineCap='round';
      const path=[[268,sy],[420,sy],[850,250]];
      const gradient=ctx.createLinearGradient(268,sy,900,250);
      gradient.addColorStop(0,c.core);gradient.addColorStop(.4,c.jet);gradient.addColorStop(1,c.trim);
      const width=finisher.armor==='phantom'?22:finisher.armor==='frost'?50:68;
      ctx.shadowColor=c.jet;ctx.shadowBlur=this.reduced?0:16;
      line(ctx,path,c.jet+'30',width+28);line(ctx,path,gradient,width);
      line(ctx,path,c.core,width*.44);line(ctx,path,'#fffff5',5);
      ctx.shadowBlur=0;
      const point=p=>[310+p*540,sy+(250-sy)*p];
      switch(finisher.armor){
        case 'thunder':
          for(let j=-1;j<=1;j++){
            const points=Array.from({length:13},(_,i)=>{
              const p=i/12,[x,y]=point(p),wave=this.reduced?(i%2?1:-1):Math.sin(i*2.7+age*11+j);
              return [x,y+j*20+wave*(12+Math.sin(p*Math.PI)*22)];
            });
            line(ctx,points,j===0?'#ffffdf':c.trim,j===0?4:2.5);
          }
          break;
        case 'frost':
          for(let i=0;i<6;i++){
            const [x,y]=point(.12+i*.15),r=13+i%2*6;
            polygon(ctx,Array.from({length:6},(_,k)=>[x+Math.cos(k*Math.PI/3)*r,y+Math.sin(k*Math.PI/3)*r]),'#d7faff66','#f0ffff',2);
            line(ctx,[[x-r*.65,y],[x+r*.65,y]],c.core,2);line(ctx,[[x,y-r*.65],[x,y+r*.65]],c.core,2);
          }
          break;
        case 'dragon':
          for(let i=0;i<9;i++){
            const [x,y]=point(.1+i*.1),wave=this.reduced?0:Math.sin(age*9+i)*8;
            polygon(ctx,[[x-25,y],[x+10,y-39-wave],[x+3,y-10],[x+37,y],[x+1,y+12],[x+13,y+34+wave]],i%2?c.trim:c.main,null);
          }
          polygon(ctx,[[306,sy-24],[340,sy-54],[332,sy-22],[370,sy-10],[346,sy],[370,sy+10],[332,sy+22],[340,sy+54],[306,sy+24]],c.trim,c.core,2);
          break;
        case 'solar':{
          const [x,y]=point(.48),rotation=this.reduced?0:age*.5;
          for(let i=0;i<14;i++){
            const a=i*Math.PI/7+rotation;
            line(ctx,[[x+Math.cos(a)*34,y+Math.sin(a)*34],[x+Math.cos(a)*68,y+Math.sin(a)*68]],c.trim,5);
          }
          ellipse(ctx,x,y,36,36,c.trim);ellipse(ctx,x,y,23,23,c.core);
          break;
        }
        case 'cosmos':
          for(let i=0;i<6;i++){
            const wingY=this.y-106+i*42;
            polygon(ctx,[[166,wingY],[224,this.y],[200,wingY+14]],c.trim+'b0');
            line(ctx,[[185,wingY],[350,sy+(wingY-this.y)*.55],[850,250]],i%2?c.core:c.trim,3.5);
          }
          star(ctx,793,250,43,c.core,6);star(ctx,793,250,25,c.trim,6);
          break;
        case 'phantom':
          for(let i=0;i<5;i++){
            const x=575+i*62,y=250+(i%2?-21:21),sweep=this.reduced?0:Math.sin(age*5+i)*9;
            ctx.beginPath();ctx.moveTo(x-34,y-76-sweep);ctx.quadraticCurveTo(x+75,y-6,x-25,y+80+sweep);
            ctx.strokeStyle=i%2?c.core:c.trim;ctx.lineWidth=7-i*.7;ctx.stroke();
            line(ctx,[[x-24,y-57],[x+30,y+37]],c.jet,3);
          }
          break;
        case 'nova':
          for(let i=0;i<4;i++){
            const [x,y]=point(.2+i*.22),r=21+i*3;
            ellipse(ctx,x,y,r,r*.55,null,c.trim,2);
            ellipse(ctx,x,y,r*.55,r,null,c.jet,2);
            star(ctx,x,y,9,c.core,5);
          }
          line(ctx,[[674,184],[724,217],[757,168],[812,203],[855,172]],c.core,1.6);
          for(const [x,y] of [[674,184],[724,217],[757,168],[812,203],[855,172]])star(ctx,x,y,5,c.trim,4);
          break;
        default:
          for(const offset of [-24,24])line(ctx,[[270,sy+offset],[420,sy+offset],[850,250+offset*.25]],c.trim,3);
          for(const p of [.28,.56,.82]){const [x,y]=point(p);ellipse(ctx,x,y,12,26,null,c.core,3);}
      }
      if(age>1.04){
        const radius=this.reduced?70:35+clamp((age-1.04)/.45,0,1)*88;
        ellipse(ctx,850,250,radius,radius,null,c.core,5);
        star(ctx,850,250,this.reduced?30:48,c.trim,8);
      }
    }
    if(age>=1.35){
      const fade=clamp((2.2-age)/.5,0,1),radius=this.reduced?80:70+(age-1.35)*92;
      ctx.globalAlpha=fade*.75;
      ellipse(ctx,850,250,radius,radius,null,c.jet,3);
      ellipse(ctx,850,250,radius*.7,radius*.7,null,c.trim,2);
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/4+(this.reduced?0:age*.18);
        star(ctx,850+Math.cos(angle)*radius,250+Math.sin(angle)*radius,7,c.core,4);
      }
    }
    ctx.restore();
  }

  drawParticles(ctx) {
    ctx.save();
    for(const p of this.particles){
      ctx.globalAlpha=clamp(p.life/.28,0,1);
      if(p.shape==='star')star(ctx,p.x,p.y,p.r,p.color,4);
      else if(p.shape==='diamond')polygon(ctx,[[p.x,p.y-p.r],[p.x+p.r*.65,p.y],[p.x,p.y+p.r],[p.x-p.r*.65,p.y]],p.color);
      else ellipse(ctx,p.x,p.y,p.r,p.r,p.color);
    }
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
    this.drawSky(ctx);this.drawLanes(ctx);this.drawUltimate(ctx);this.drawMonster(ctx);this.drawHero(ctx);this.drawShots(ctx);this.drawHitEffects(ctx);this.drawParticles(ctx);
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
    this.shots=[];this.particles=[];this.shards=[];this.hit=null;this.finisher=null;
  }
}
