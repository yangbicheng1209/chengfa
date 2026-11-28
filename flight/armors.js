/* Original armor designs shared by the hangar, flight artwork and finishers. */
function armor(id,name,note,need,ultimate,main,light,dark,trim,core,jet) {
  return Object.freeze({id,name,note,need,ultimate,body:main,accent:trim,
    palette:Object.freeze({main,light,dark,trim,core,jet})});
}

export const ARMORS=Object.freeze([
  armor('sky','苍穹战甲','蓝金鹰翼 · 初始战甲',0,'苍穹破空炮','#258ff4','#a4dfff','#17487d','#ffd36f','#b8fbff','#47ddff'),
  armor('thunder','雷霆战甲','闪电双翼 · 10 题解锁',10,'雷霆万钧','#f0c83f','#fff1a0','#303448','#fff9cf','#e8fbff','#c6f2ff'),
  armor('solar','烈阳战甲','红银重炮 · 20 题解锁',20,'烈阳超新星','#ee5963','#f5f6ff','#7e2948','#ffd68b','#fff0c5','#ffb46d'),
  armor('frost','冰锋战甲','水晶背鳍 · 30 题解锁',30,'极寒零度','#63cfdf','#e7fcff','#32638b','#bdf6ff','#ffffff','#a3efff'),
  armor('dragon','赤龙战甲','龙翼金角 · 40 题解锁',40,'赤龙焚天','#d95647','#ffd2a0','#382a3b','#f3c46e','#ffefa3','#ff9c57'),
  armor('nova','星云战甲','悬浮轨道 · 50 题解锁',50,'星云幻灭','#9c72ed','#e0c7ff','#513a82','#ffe698','#e0ffff','#ae9aff'),
  armor('phantom','幻影战甲','隐形刃翼 · 70 题解锁',70,'幻影连斩','#2d6f64','#9de7c4','#172e3a','#8affb7','#c8ffe6','#69e5ad'),
  armor('cosmos','星耀战甲','六光圣翼 · 100 题解锁',100,'星耀天穹','#dfeafa','#ffffff','#6576a3','#ffe29a','#faffff','#dbd4ff')
]);

export function armorById(id) { return ARMORS.find(item=>item.id===id)||ARMORS[0]; }

const poly=(ctx,points,fill,stroke='#0c263d',width=2.4)=>{
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
};
const ellipse=(ctx,x,y,rx,ry,fill,stroke=null,width=2)=>{
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
};
const line=(ctx,points,color,width=2)=>{
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
};

function wings(ctx,id,c,charge) {
  const spread=charge*5;
  if(id==='sky'){
    poly(ctx,[[-21,-27],[-68,-68-spread],[-84,-60-spread],[-58,-15],[-29,4]],c.dark);
    poly(ctx,[[-24,-23],[-64,-56-spread],[-67,-44],[-41,-8]],c.light,null);
    poly(ctx,[[-25,8],[-72,48+spread],[-57,58+spread],[-18,38]],c.dark);
    poly(ctx,[[-31,16],[-61,44+spread],[-54,46],[-20,24]],c.trim,null);
  }else if(id==='thunder'){
    poly(ctx,[[-25,-23],[-48,-59],[-78,-68-spread],[-61,-39],[-79,-35],[-47,-8],[-31,11]],c.main);
    poly(ctx,[[-32,-24],[-60,-50],[-50,-29],[-66,-28],[-37,-6]],c.light,null);
    poly(ctx,[[-27,13],[-59,26],[-82,53+spread],[-51,42],[-55,61],[-20,39]],c.dark);
    line(ctx,[[-30,21],[-54,34],[-62,45]],c.trim,3);
  }else if(id==='solar'){
    poly(ctx,[[-33,-18],[-66,-43-spread],[-77,-20],[-61,18],[-30,31]],c.dark);
    poly(ctx,[[-42,-18],[-62,-31],[-68,-17],[-53,8],[-35,10]],c.light);
    for(const y of [-33,7]){
      poly(ctx,[[-34,y-12],[-65,y-18],[-72,y-5],[-60,y+15],[-33,y+15]],c.main);
      line(ctx,[[-59,y-11],[-66,y-2],[-58,y+9]],c.trim,3);
    }
  }else if(id==='frost'){
    const crystals=[[[ -28,-27],[-57,-76-spread],[-64,-45],[-48,-7]],
      [[-37,-5],[-81,-36],[-69,-3],[-41,23]],
      [[-30,18],[-66,62+spread],[-41,48],[-18,36]]];
    for(const p of crystals){poly(ctx,p,c.light,'#295b78',2);poly(ctx,[p[0],p[1],p[2]],c.main,null);}
    line(ctx,[[-52,-56],[-47,-15]],'#ffffff',1.6);
    line(ctx,[[-70,-22],[-47,9]],'#ffffff',1.4);
  }else if(id==='dragon'){
    poly(ctx,[[-24,-28],[-50,-75-spread],[-81,-59],[-72,-20],[-83,0],[-58,-5],[-46,18],[-28,3]],c.dark);
    poly(ctx,[[-32,-27],[-51,-64-spread],[-68,-52],[-61,-23],[-67,-12],[-48,-17],[-39,0]],c.main);
    line(ctx,[[-31,-22],[-51,-61]],c.trim,2.5);
    line(ctx,[[-43,-8],[-64,-28]],c.trim,2.3);
    poly(ctx,[[-21,23],[-48,43],[-59,67],[-34,61],[-41,77],[-14,42]],c.dark);
    poly(ctx,[[-25,35],[-44,49],[-46,58],[-22,45]],c.trim,null);
  }else if(id==='nova'){
    ctx.save();ctx.rotate(-.3);
    ellipse(ctx,-11,-3,61+charge*3,40+charge*2,null,c.trim,2.1);
    ellipse(ctx,-11,-3,53+charge*3,34+charge*2,null,'#c4a8ef88',1);
    ctx.restore();
    for(const [x,y] of [[-61,-31],[-63,29],[43,-33]]){
      poly(ctx,[[x,y-12],[x+12,y-4],[x+9,y+10],[x-9,y+12],[x-14,y]],c.main);
      poly(ctx,[[x,y-7],[x+7,y-2],[x,y+5],[x-7,y]],c.light,null);
      ellipse(ctx,x,y,2.2,2.2,c.core);
    }
  }else if(id==='phantom'){
    poly(ctx,[[-23,-25],[-48,-69-spread],[-81,-53],[-66,-28],[-44,-25],[-31,2]],c.dark);
    poly(ctx,[[-28,-24],[-51,-59-spread],[-70,-50],[-56,-35],[-39,-28]],c.main,null);
    line(ctx,[[-47,-60],[-73,-52],[-62,-29]],c.trim,2.4);
    poly(ctx,[[-28,12],[-71,26],[-82,55+spread],[-57,48],[-26,35]],c.dark);
    line(ctx,[[-33,23],[-69,34],[-77,49]],c.trim,2.6);
    poly(ctx,[[-24,2],[-53,8],[-64,16],[-28,15]],c.light,null);
  }else{
    const blades=[
      [[-25,-23],[-47,-76-spread],[-67,-68],[-49,-14]],
      [[-32,-10],[-80,-37],[-81,-18],[-34,10]],
      [[-29,16],[-70,52+spread],[-51,63+spread],[-17,35]],
      [[12,-27],[30,-72-spread],[43,-59],[30,-13]],
      [[24,-9],[63,-40],[66,-24],[29,10]],
      [[22,18],[60,40+spread],[50,57+spread],[9,36]]];
    for(const p of blades){poly(ctx,p,c.light,'#667598',2);line(ctx,[p[0],p[1],p[2]],c.trim,2.6);}
    ellipse(ctx,1,-58,30,23,null,c.trim,2);
  }
}

function legs(ctx,id,c) {
  const bulky=id==='solar'||id==='dragon';
  poly(ctx,[[-11,27],[-25,53],[-48,65],[-38,75],[-14,63],[6,40]],c.main);
  poly(ctx,[[-48,61],[-61,68],[-58,79],[-38,78],[-33,69]],c.dark);
  poly(ctx,[[8,28],[bulky?29:25,43],[25,65],[40,64],[44,34],[27,20]],c.light);
  poly(ctx,[[25,59],[20,74],[46,74],[50,65],[40,60]],c.main);
  line(ctx,[[27,69],[43,69]],c.trim,3);
  line(ctx,[[-35,67],[-48,74]],c.trim,2);
  if(id==='frost'){
    poly(ctx,[[27,40],[37,32],[40,55],[28,59]],'#ffffff',c.main,1.5);
    poly(ctx,[[-30,53],[-41,50],[-51,63],[-37,65]],c.light,c.main,1.5);
  }else if(id==='phantom'){
    line(ctx,[[31,38],[34,57]],c.trim,2.2);
    poly(ctx,[[45,65],[54,68],[47,74],[43,72]],c.trim,null);
  }else if(id==='dragon'){
    poly(ctx,[[29,38],[39,30],[44,43],[39,52]],c.trim,c.dark,1.5);
  }
}

function torso(ctx,id,c,charge) {
  poly(ctx,[[-20,-28],[9,-33],[30,-14],[25,25],[5,42],[-22,26],[-28,0]],c.main);
  poly(ctx,[[-16,-21],[7,-26],[22,-12],[18,4],[-14,1]],c.light,null);
  poly(ctx,[[-20,8],[22,11],[17,25],[3,34],[-15,23]],c.dark,null);
  line(ctx,[[-17,8],[2,15],[22,11]],c.trim,3);
  if(id==='solar'){
    poly(ctx,[[-21,-26],[-33,-31],[-39,-19],[-23,-3]],c.light);
    poly(ctx,[[21,-27],[37,-24],[42,-10],[26,-2]],c.light);
    for(const x of [-25,33]){ellipse(ctx,x,-24,12,13,c.main,'#39283e',2.6);ellipse(ctx,x,-24,6,7,c.dark);ellipse(ctx,x,-24,2,3,c.core);}
  }else if(id==='thunder'){
    poly(ctx,[[-16,-15],[2,-23],[-2,-11],[14,-11],[-5,9],[-1,-3],[-18,-2]],c.trim,null);
  }else if(id==='dragon'){
    line(ctx,[[-16,-18],[-6,-10],[-18,-5]],c.trim,2);
    line(ctx,[[18,-17],[9,-9],[21,-4]],c.trim,2);
  }else if(id==='phantom'){
    poly(ctx,[[-20,-17],[2,-24],[23,-12],[2,-1]],c.dark,null);
    line(ctx,[[-19,-15],[2,-5],[22,-12]],c.trim,2);
  }
  ctx.save();ctx.shadowColor=c.core;ctx.shadowBlur=6+charge*18;
  ellipse(ctx,2,-8,10+charge*4,10+charge*4,c.jet+'42');
  if(id==='solar'){
    ellipse(ctx,2,-8,9.5,9.5,c.trim,c.dark,2);ellipse(ctx,2,-8,5.5,5.5,c.core);
    for(let n=0;n<8;n++){const a=n*Math.PI/4;line(ctx,[[2+Math.cos(a)*12,-8+Math.sin(a)*12],[2+Math.cos(a)*16,-8+Math.sin(a)*16]],c.trim,1.5);}
  }else if(id==='frost'){
    poly(ctx,[[2,-20],[11,-14],[11,-3],[2,3],[-7,-3],[-7,-14]],c.core,c.main,1.5);
  }else if(id==='phantom'){
    poly(ctx,[[2,-19],[12,-7],[2,-1],[-8,-7]],c.trim,c.core,1.3);
  }else{
    poly(ctx,[[2,-19],[11,-9],[2,1],[-7,-9]],c.core,'#ffffffb3',1.5);
  }
  ctx.restore();
}

function helmet(ctx,id,c) {
  const outline='#0c263d';
  if(id==='dragon'){
    poly(ctx,[[-17,-60],[-29,-83],[-8,-69],[-1,-52]],c.trim,outline,2);
    poly(ctx,[[16,-61],[31,-81],[22,-53],[12,-47]],c.trim,outline,2);
    poly(ctx,[[-18,-57],[-5,-72],[15,-67],[24,-48],[15,-30],[-7,-30],[-21,-42]],c.main);
    poly(ctx,[[-17,-55],[-4,-49],[16,-53],[12,-42],[-4,-37],[-15,-42]],c.dark,null);
    line(ctx,[[-12,-49],[-2,-45],[12,-48]],c.core,3);
    poly(ctx,[[3,-39],[20,-37],[10,-29],[-3,-29]],c.light,outline,1.8);
  }else if(id==='thunder'){
    poly(ctx,[[-16,-58],[-25,-81],[-9,-70],[-7,-52]],c.trim,outline,2);
    poly(ctx,[[16,-58],[27,-81],[11,-71],[7,-52]],c.trim,outline,2);
    poly(ctx,[[-18,-58],[-4,-69],[14,-65],[23,-49],[16,-31],[-7,-31],[-20,-41]],c.main);
    poly(ctx,[[-17,-52],[-1,-48],[17,-53],[13,-42],[-2,-37],[-15,-42]],c.dark,null);
    line(ctx,[[-12,-48],[-2,-44],[12,-48]],c.core,3.2);
    poly(ctx,[[-3,-66],[4,-70],[8,-57],[1,-50]],c.light,null);
  }else if(id==='frost'){
    poly(ctx,[[-17,-56],[-9,-72],[1,-66],[12,-75],[23,-53],[17,-31],[-5,-30],[-20,-40]],c.light);
    poly(ctx,[[1,-66],[3,-84],[12,-69],[8,-50]],c.main,outline,1.8);
    poly(ctx,[[-15,-52],[-2,-48],[16,-53],[12,-42],[-1,-37],[-13,-43]],c.dark,null);
    line(ctx,[[-11,-48],[-2,-44],[11,-48]],c.core,3);
    poly(ctx,[[12,-40],[25,-46],[18,-31],[9,-29]],c.main,outline,1.4);
  }else if(id==='phantom'){
    poly(ctx,[[-18,-58],[-5,-70],[16,-66],[24,-48],[14,-30],[-6,-30],[-21,-43]],c.dark);
    poly(ctx,[[-16,-58],[-6,-67],[14,-63],[19,-53],[1,-49]],c.main,null);
    poly(ctx,[[-18,-49],[1,-46],[20,-52],[15,-42],[0,-38],[-15,-42]],'#071d29',c.trim,1.4);
    line(ctx,[[-11,-45],[1,-43],[12,-46]],c.core,2.7);
    poly(ctx,[[-6,-37],[13,-39],[12,-30],[-4,-29]],c.main,outline,1.5);
    line(ctx,[[-16,-54],[-33,-65],[-27,-49]],c.trim,2.5);
  }else{
    poly(ctx,[[-18,-56],[-7,-71],[12,-68],[23,-51],[18,-31],[-6,-30],[-20,-39]],c.light);
    const crest=id==='cosmos'?[[0,-81],[6,-69],[16,-77],[12,-54],[0,-44],[-8,-56],[-14,-77],[-4,-69]]:
      id==='nova'?[[-9,-68],[-4,-81],[4,-70],[11,-78],[14,-58],[2,-45],[-10,-55]]:
      [[-5,-69],[0,-84],[7,-69],[8,-49],[1,-42],[-5,-49]];
    poly(ctx,crest,c.trim,outline,2);
    poly(ctx,[[-16,-53],[0,-47],[17,-52],[13,-41],[-2,-37],[-14,-43]],c.dark,null);
    poly(ctx,[[-12,-49],[-2,-45],[12,-48],[9,-43],[-1,-42],[-10,-45]],c.core,null);
    poly(ctx,[[-5,-35],[3,-31],[10,-35],[8,-29],[-3,-27]],c.main,null);
    if(id==='solar')line(ctx,[[-19,-45],[-22,-35],[-11,-29]],c.trim,2);
  }
}

function arms(ctx,id,c) {
  poly(ctx,[[21,-20],[35,-17],[39,1],[61,4],[60,19],[29,15],[22,2]],c.main);
  poly(ctx,[[49,0],[68,3],[74,10],[67,20],[49,17]],c.light);
  poly(ctx,[[-19,-18],[-34,-7],[-35,16],[-24,22],[-16,4]],c.light);
  poly(ctx,[[-42,3],[-25,6],[-20,23],[-32,36],[-47,22]],c.main);
  line(ctx,[[-39,13],[-29,16],[-34,24]],c.trim,3);
  if(id==='solar'){
    poly(ctx,[[47,-2],[71,-1],[80,5],[80,17],[70,23],[47,21]],c.main);
    poly(ctx,[[50,1],[70,3],[73,6],[51,6]],c.light,null);
    ellipse(ctx,78,10,4,7,c.dark,c.trim,2);ellipse(ctx,78,10,2,4,c.core);
  }else if(id==='frost'){
    poly(ctx,[[47,3],[65,-2],[80,10],[65,22],[47,17]],c.light,c.main,1.6);
    line(ctx,[[52,10],[78,10]],'#ffffff',2.2);
    poly(ctx,[[-36,4],[-30,-8],[-24,8],[-32,22]],c.trim,c.dark,1.2);
  }else if(id==='dragon'){
    poly(ctx,[[49,1],[64,-3],[80,6],[79,16],[66,23],[49,18]],c.dark);
    poly(ctx,[[62,3],[76,7],[72,13],[61,16]],c.trim,null);
    ellipse(ctx,78,10,3,5,c.core);
    poly(ctx,[[-42,5],[-50,-3],[-42,21],[-27,30],[-29,17]],c.trim,c.dark,1.5);
  }else if(id==='phantom'){
    poly(ctx,[[49,3],[70,2],[80,10],[69,18],[48,16]],c.dark,c.trim,1.6);
    line(ctx,[[57,10],[78,10]],c.core,2.5);
    poly(ctx,[[-41,8],[-52,22],[-24,24],[-25,19]],c.dark,c.trim,1.3);
  }else{
    poly(ctx,[[64,4],[77,4],[80,9],[77,17],[64,17]],c.dark,c.main,1.7);
    ellipse(ctx,78,10,3.5,5,c.core);
    if(id==='thunder')line(ctx,[[48,4],[61,8],[56,15],[70,13]],c.trim,2.2);
    if(id==='cosmos')line(ctx,[[51,6],[69,8],[76,10]],c.trim,2.2);
  }
}

/** Draw at a local origin; the scene owns position, leaning and jet exhaust. */
export function drawArmor(ctx,id,{time=0,reduced=false,charge=0}={}) {
  if(!ctx)return;
  const item=armorById(id),c=item.palette;
  const level=Math.max(0,Math.min(1,Number(charge)||0));
  const t=Number.isFinite(time)?time:0;
  ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
  wings(ctx,item.id,c,level);
  // The tiny hover-core glow varies smoothly; it never flashes.
  if(level>0){
    ctx.save();ctx.globalAlpha*=.12+level*.18;
    ellipse(ctx,1,-8,45+level*13,57+level*8,c.core);
    ctx.restore();
  }
  legs(ctx,item.id,c);torso(ctx,item.id,c,level);helmet(ctx,item.id,c);arms(ctx,item.id,c);
  if(item.id==='nova'||item.id==='cosmos'){
    const orbit=reduced?0:Math.sin(t*1.4)*2;
    ellipse(ctx,-55,orbit-4,2.5,2.5,c.core);
    ellipse(ctx,35,-37-orbit,2,2,c.core);
  }
  ctx.restore();
}

/** Small hangar emblems mirror each suit's main silhouette and equipment. */
export function armorBadge(armorOrId) {
  const a=armorById(typeof armorOrId==='object'?armorOrId?.id:armorOrId),c=a.palette;
  const stroke='#102b40';
  const paths={
    sky:`<path d="M22 26 8 10 3 15 10 39 23 44ZM42 26 56 10 61 15 54 39 41 44Z" fill="${c.dark}"/><path d="m7 15 13 17-7 4Zm50 0-13 17 7 4Z" fill="${c.light}"/>`,
    thunder:`<path d="M22 25 12 7 2 18 10 30 2 33 23 49ZM42 25 52 7 62 18 54 30 62 33 41 49Z" fill="${c.main}"/><path d="m11 16 7 16-8-2 8 11M53 16l-7 16 8-2-8 11" fill="none" stroke="${c.light}" stroke-width="2"/>`,
    solar:`<path d="M20 24 6 23 3 39 15 46 26 41M44 24l14-1 3 16-12 7-11-5" fill="${c.dark}"/><rect x="6" y="22" width="15" height="18" rx="4" fill="${c.main}"/><rect x="43" y="22" width="15" height="18" rx="4" fill="${c.main}"/><circle cx="13.5" cy="27" r="4" fill="${c.dark}"/><circle cx="50.5" cy="27" r="4" fill="${c.dark}"/>`,
    frost:`<path d="M24 26 17 3 10 23 5 18 4 40 24 48ZM40 26 47 3 54 23 59 18 60 40 40 48Z" fill="${c.light}"/><path d="m17 5 5 35-10-14Zm30 0-5 35 10-14Z" fill="${c.main}"/>`,
    dragon:`<path d="M24 25 14 5 2 16 4 42 13 34 18 49 26 43M40 25 50 5 62 16 60 42 51 34 46 49 38 43" fill="${c.dark}"/><path d="m23 28-10-15-5 7 6 15 5-2Zm18 0 10-15 5 7-6 15-5-2Z" fill="${c.main}"/>`,
    nova:`<ellipse cx="32" cy="36" rx="29" ry="19" fill="none" stroke="${c.trim}" stroke-width="2" transform="rotate(-20 32 36)"/><path d="m5 21 10-4 8 9-5 10-12-2ZM59 21l-10-4-8 9 5 10 12-2Z" fill="${c.main}"/>`,
    phantom:`<path d="M24 27 12 8 1 18 9 35 3 48 22 43M40 27 52 8 63 18 55 35 61 48 42 43" fill="${c.dark}"/><path d="m12 10 10 24-10-5-6-11M52 10 42 34l10-5 6-11" fill="none" stroke="${c.trim}" stroke-width="2"/>`,
    cosmos:`<path d="M25 28 18 3 10 8 17 32 3 23 2 33 19 43 8 51 15 59 28 45M39 28 46 3 54 8 47 32 61 23 62 33 45 43 56 51 49 59 36 45" fill="${c.light}"/><path d="m16 7 6 24M4 29l16 10M12 54l13-12M48 7l-6 24M60 29l-16 10M52 54 39 42" stroke="${c.trim}" stroke-width="2"/>`
  };
  const crest={
    sky:'M28 13 32 2 36 13 34 23 30 23Z',
    thunder:'M24 17 19 4 29 13M40 17l5-13-10 9',
    solar:'M22 14 25 9 39 9 42 14 39 22H25Z',
    frost:'M28 14 32 1 37 14 34 22 30 22Z',
    dragon:'M25 16 20 3 29 11M39 16l5-13-9 8',
    nova:'M25 15 27 4 32 12 37 4 39 15 34 23H30Z',
    phantom:'M23 13 31 8 41 13 39 17 25 17Z',
    cosmos:'M23 14 23 3 30 10 32 1 34 10 41 3 41 14 35 22H29Z'
  };
  const core=a.id==='solar'?`<circle cx="32" cy="37" r="5" fill="${c.core}"/>`:
    a.id==='frost'?`<path d="m32 30 6 4v7l-6 4-6-4v-7Z" fill="${c.core}"/>`:
      `<path d="m32 30 6 7-6 6-6-6Z" fill="${c.core}"/>`;
  return `<svg viewBox="0 0 64 72" aria-hidden="true" focusable="false"><g stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${paths[a.id]}<path d="m23 47 8 3-1 17H18Zm18 0-8 3 1 17h12Z" fill="${c.main}"/><path d="m22 63 8 1v6H16Zm20 0-8 1v6h14Z" fill="${c.dark}"/><path d="m22 26 10-5 10 5 4 21-14 8-14-8Z" fill="${c.main}"/><path d="m23 27 9-3 9 3-3 10-6 4-6-4Z" fill="${c.light}"/><path d="m23 11 9-5 9 5 2 13-11 6-11-6Z" fill="${a.id==='phantom'?c.dark:c.light}"/><path d="${crest[a.id]}" fill="${c.trim}"/><path d="m23 17 9 3 9-3-2 6-7 2-7-2Z" fill="${c.dark}"/><path d="m26 20 6 2 6-2" fill="none" stroke="${c.core}" stroke-width="2"/><path d="m19 29-8 2-3 17 9 4 5-12M45 29l8 2 3 17-9 4-5-12" fill="${c.main}"/><path d="m10 43 9 1-2 8-10-3M54 43l-9 1 2 8 10-3" fill="${c.light}"/>${core}</g></svg>`;
}
