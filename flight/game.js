import { generateQuestion, explainQuestion, MODES } from './math.js';
import { FlightScene } from './scene.js?v=armor8-r1';
import { FlightSounds } from './sounds.js?v=armor8-r1';
import { ARMORS, armorById, armorBadge } from './armors.js?v=armor8-r1';

const $ = id => document.getElementById(id);
const KEY = 'flight-math-v1';
const FINISHER_MS = 2200;
const operationNames = {mixed:'加减混合',add:'加法练习',subtract:'减法练习'};
const today=()=>{const d=new Date();return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;};
const stats={total:0,daily:{date:today(),n:0},stars:{},armor:'sky',difficulty:'basic',operation:'mixed',sound:true};
const state={phase:'ready',resumePhase:'playing',question:null,done:0,clean:0,combo:0,failed:[],solved:false,lane:1,timer:null,deadline:0,remaining:650,replayUltimate:false,castArmor:null,previousKey:'',helpResume:false};
const scene=new FlightScene($('flightCanvas'));
const number=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const active=()=>['playing','resolving','ultimate','paused'].includes(state.phase);
const casting=()=>state.phase==='ultimate'||(state.phase==='paused'&&state.resumePhase==='ultimate');
const trackKey=()=>`${stats.difficulty}-${stats.operation}`;
const selectedArmor=()=>armorById(stats.armor);

function validQuestion(q) {
  if(!q||!number(q.a,10,99)||!number(q.b,10,99)||!['+','-'].includes(q.op))return false;
  if(!number(q.answer,0,99)||q.answer!==(q.op==='+'?q.a+q.b:q.a-q.b))return false;
  if(!Array.isArray(q.choices)||q.choices.length!==3||new Set(q.choices).size!==3||!q.choices.every(c=>number(c,0,99))||!q.choices.includes(q.answer))return false;
  const crossing=q.op==='+'?q.a%10+q.b%10>=10:q.a%10<q.b%10;
  if(crossing!==(stats.difficulty==='advanced'))return false;
  return stats.operation==='mixed'||q.op===(stats.operation==='add'?'+':'-');
}
function restore() {
  try {
    const saved=JSON.parse(localStorage.getItem(KEY)||'null');if(!saved||typeof saved!=='object')return;
    if(number(saved.total,0,100000000))stats.total=saved.total;
    if(saved.daily?.date===today()&&number(saved.daily.n,0,100000000))stats.daily={date:today(),n:saved.daily.n};
    for(const mode of ['basic','advanced'])for(const op of ['mixed','add','subtract']){const k=`${mode}-${op}`;if(number(saved.stars?.[k],1,3))stats.stars[k]=saved.stars[k];}
    if(['basic','advanced'].includes(saved.difficulty))stats.difficulty=saved.difficulty;
    if(Object.hasOwn(operationNames,saved.operation))stats.operation=saved.operation;
    if(ARMORS.some(a=>a.id===saved.armor&&stats.total>=a.need))stats.armor=saved.armor;
    if(typeof saved.sound==='boolean')stats.sound=saved.sound;
    const s=saved.session;
    if(s&&number(s.done,0,10)&&number(s.clean,0,s.done)&&number(s.combo,0,s.done)&&validQuestion(s.question)&&typeof s.solved==='boolean'&&(s.done<10||s.solved)&&(!s.solved||s.done>0)){
      state.done=s.done;state.clean=s.clean;state.combo=s.combo;state.question=s.question;
      state.question.key=`${s.question.a}${s.question.op}${s.question.b}`;
      state.previousKey=state.question.key;state.solved=s.solved;
      state.failed=Array.isArray(s.failed)?[...new Set(s.failed.filter(v=>state.question.choices.includes(v)&&v!==state.question.answer))]:[];
      state.phase='paused';state.resumePhase=s.solved?(s.done===10?'ultimate':'resolving'):'playing';
      state.remaining=s.solved&&s.done===10?FINISHER_MS:Number.isFinite(s.remaining)&&s.remaining>=0&&s.remaining<=650?s.remaining:650;
      state.replayUltimate=s.solved&&s.done===10;
      state.castArmor=ARMORS.some(a=>a.id===s.castArmor&&stats.total>=a.need)?s.castArmor:stats.armor;
    }
  }catch{ /* A damaged or unavailable save never prevents a fresh flight. */ }
}
function save() {
  const session=active()?{done:state.done,clean:state.clean,combo:state.combo,question:state.question,solved:state.solved,failed:state.failed,remaining:state.remaining,castArmor:state.castArmor}:null;
  try{localStorage.setItem(KEY,JSON.stringify({...stats,session}));}
  catch{$('saveNote').textContent='浏览器未允许保存；可以在当前页面继续飞行。';}
}
function stopTimer(){clearTimeout(state.timer);state.timer=null;state.deadline=0;}
function scheduleAdvance(delay){stopTimer();state.remaining=delay;state.deadline=performance.now()+delay;state.timer=setTimeout(()=>{state.timer=null;state.remaining=0;advance();},delay);}
function sound(kind) {
  if(!stats.sound)return;FlightSounds.enable();
  if(kind==='wrong')FlightSounds.retry();else if(kind==='ultimate')FlightSounds.ultimate(state.castArmor||stats.armor);else if(kind==='win')FlightSounds.victory();else if(kind==='start')FlightSounds.ready();else FlightSounds.fire(stats.armor);
}
function renderArmors() {
  const createCard=armor=>{
    const unlocked=stats.total>=armor.need,b=document.createElement('button');b.type='button';b.className='armor-card';b.setAttribute('aria-pressed',String(stats.armor===armor.id));
    b.disabled=!unlocked||casting();
    b.setAttribute('aria-label',`${armor.name}，${unlocked?(stats.armor===armor.id?'已装备':'点击装备'):`累计 ${armor.need} 题解锁`}`);
    b.innerHTML=`<span class="armor-icon">${armorBadge(armor)}</span><span><strong>${armor.name}</strong><small>${armor.note}</small></span><span class="armor-state">${!unlocked?`${armor.need} 题解锁`:stats.armor===armor.id?'已装备':casting()?'大招中':'装备'}</span>`;
    b.addEventListener('click',()=>{if(casting())return;stats.armor=armor.id;renderArmors();syncScene();save();if($('armorDialog').open)$('armorDialog').close();});return b;
  };
  for(const id of ['armorList','armorGallery']){const fragment=document.createDocumentFragment();ARMORS.forEach(a=>fragment.append(createCard(a)));$(id).replaceChildren(fragment);}
  $('armorCount').textContent=`${ARMORS.filter(a=>stats.total>=a.need).length} / ${ARMORS.length} 已解锁`;
  $('armorSkill').textContent=`必杀 · ${selectedArmor().ultimate}`;
  $('galleryProgress').textContent=`已解锁 ${ARMORS.filter(a=>stats.total>=a.need).length} / ${ARMORS.length} 套 · 累计答对 ${stats.total} 题`;
  const next=ARMORS.find(a=>stats.total<a.need);
  $('unlockText').textContent=next?`再答对 ${next.need-stats.total} 题，解锁${next.name}`:'全部战甲已解锁，继续出击！';
  $('unlockCount').textContent=next?`${stats.total} / ${next.need}`:`${ARMORS.length} / ${ARMORS.length}`;$('unlockFill').style.width=(next?Math.min(100,stats.total/next.need*100):100)+'%';
}
function syncScene() {
  const phase=state.phase==='paused'?state.resumePhase:state.phase;
  scene.setState({phase:phase==='complete'?'victory':phase==='ultimate'?'ultimate':phase==='resolving'?'hit':phase==='ready'?'idle':'playing',armor:phase==='ultimate'?(state.castArmor||stats.armor):stats.armor,lane:state.lane,progress:state.done});
  scene.setPaused(state.phase==='paused'||document.hidden);
}
function renderOverlay() {
  const show=['ready','paused','complete'].includes(state.phase);$('flightOverlay').hidden=!show;if(!show)return;
  if(state.phase==='ready'){
    $('overlayKicker').textContent='PILOT, READY?';$('overlayTitle').textContent='战甲就位，等你指挥';
    $('overlayText').textContent='算出答案，选择航道。\n每答对一题，发射一束能量炮！';$('overlayButton').textContent='启动战甲 ↗';
  }else if(state.phase==='paused'){
    $('overlayKicker').textContent='FLIGHT PAUSED';$('overlayTitle').textContent='战甲悬停，休息一下';
    $('overlayText').textContent='进度已经留好，不用着急。\n准备好了，就接着完成这次任务。';$('overlayButton').textContent='继续飞行 ↗';
  }else{
    const stars=state.clean>=9?3:state.clean>=6?2:1;
    $('overlayKicker').textContent='MISSION COMPLETE';$('overlayTitle').textContent='怪兽被击退，任务完成！';
    $('overlayText').textContent=`${'★'.repeat(stars)}${'☆'.repeat(3-stars)}  ·  10 题全部完成\n其中 ${state.clean} 题首次答对。再飞一次，把本领练熟！`;$('overlayButton').textContent='再飞一次 ↗';
  }
}
function renderQuestion() {
  const q=state.question;
  if(q){
    $('equation').innerHTML=`${q.a} <span class="operator">${q.op==='-'?'−':'+'}</span> ${q.b} <span class="operator">=</span> <span class="question-mark">${state.solved?q.answer:'?'}</span>`;
    $('questionLabel').textContent=`${stats.difficulty==='basic'?'不进退位':'进位 / 退位'} · ${q.op==='+'?'加法能量':'减法能量'}`;
  }else{$('equation').textContent='准备起飞';$('questionLabel').textContent='心算引擎准备中';}
  for(let lane=0;lane<3;lane++){
    const button=$(`answer${lane}`),value=q?.choices[lane];
    button.querySelector('strong').textContent=value??'?';button.disabled=state.phase!=='playing'||state.failed.includes(value);
    button.classList.toggle('wrong',state.failed.includes(value));button.classList.toggle('correct',!!q&&state.solved&&value===q.answer);button.classList.toggle('aimed',!!q&&!state.solved&&state.lane===lane);
    button.setAttribute('aria-label',q?`航道 ${lane+1}，答案 ${value}${state.failed.includes(value)?'，再试其他答案':''}`:`航道 ${lane+1}`);
  }
  $('explainButton').disabled=!q||!active();
  $('sky').classList.toggle('finishing',casting());$('ultimateBanner').hidden=!casting();
  $('ultimateName').textContent=armorById(state.castArmor||stats.armor).ultimate;
}
function renderStats() {
  $('totalCount').innerHTML=`${stats.total} <em>题</em>`;$('roundLabel').textContent=`${state.done} / 10`;
  $('shieldFill').style.width=`${(10-state.done)*10}%`;$('shieldLabel').textContent=`${10-state.done} / 10`;
  $('cleanCount').textContent=state.clean;$('comboCount').textContent=state.combo;
  const stars=stats.stars[trackKey()]||0;$('bestStars').textContent='★'.repeat(stars)+'☆'.repeat(3-stars);
  $('missionLabel').textContent=state.phase==='ready'?'苍穹基地 · 任务待命':`${MODES.find(m=>m.id===stats.difficulty).title} · ${operationNames[stats.operation]}`;
  $('difficulty').value=stats.difficulty;$('configFields').disabled=active();$('configNote').textContent=active()?'任务中，设置已锁定':'起飞前选择';
  document.querySelectorAll('[data-operation]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.operation===stats.operation)));
  $('pauseButton').disabled=!['playing','resolving','ultimate'].includes(state.phase);
  $('soundButton').setAttribute('aria-pressed',String(stats.sound));$('soundButton').textContent='♪ 声音'+(stats.sound?'开':'关');
  $('restartButton').textContent=active()?'返回基地，重选任务':'选择新任务 ↗';
  $('missionTrack').replaceChildren();for(let i=0;i<10;i++){const dot=document.createElement('span');dot.className=i<state.done?'done':i===state.done&&active()?'current':'';$('missionTrack').append(dot);}
}
function render(){renderQuestion();renderStats();renderOverlay();renderArmors();syncScene();}
function feedback(message,kind=''){$('feedback').textContent=message;$('feedback').className='feedback '+kind;}
function showExplanation() {
  if(!state.question)return;$('calculationPanel').hidden=false;
  $('explainTitle').textContent=`${state.question.a} ${state.question.op==='-'?'−':'+'} ${state.question.b}，拆开算`;
  $('explainSteps').replaceChildren();for(const step of explainQuestion(state.question)){const li=document.createElement('li');li.textContent=step;$('explainSteps').append(li);}
}
function nextQuestion() {
  stopTimer();state.question=generateQuestion(stats.difficulty,stats.operation,state.previousKey);state.previousKey=state.question.key;
  state.failed=[];state.solved=false;state.phase='playing';state.lane=1;$('calculationPanel').hidden=true;
  feedback('算好再选择航道，答对就能量出击。');render();save();
}
function begin() {
  stopTimer();scene.cancelEffects();state.done=0;state.clean=0;state.combo=0;state.failed=[];state.solved=false;state.previousKey='';state.question=null;state.lane=1;state.replayUltimate=false;state.castArmor=null;
  nextQuestion();sound('start');
}
function finishMission() {
  stopTimer();state.phase='complete';const stars=state.clean>=9?3:state.clean>=6?2:1;
  stats.stars[trackKey()]=Math.max(stats.stars[trackKey()]||0,stars);
  feedback('10 次能量命中！你用心算守护了天空。','good');$('reportNote').textContent=`本次完成 10 题，首次答对 ${state.clean} 题，获得 ${stars} 颗星。`;
  $('calculationPanel').hidden=true;render();save();sound('win');
}
function advance(){if(!['resolving','ultimate'].includes(state.phase))return;state.done===10?finishMission():nextQuestion();}
function submit(lane) {
  if(state.phase!=='playing'||!state.question)return;const answer=state.question.choices[lane];
  if(state.failed.includes(answer))return;state.lane=lane;
  if(answer!==state.question.answer){
    state.failed.push(answer);state.combo=0;scene.fire(false,lane);sound('wrong');
    feedback('这束能量还没对准。看看下面的拆分提示，再试试！','retry');showExplanation();render();save();return;
  }
  state.solved=true;state.done++;stats.total++;
  state.phase=state.done===10?'ultimate':'resolving';if(state.phase==='ultimate')state.castArmor=stats.armor;
  if(!state.failed.length){state.clean++;state.combo++;}
  if(stats.daily.date!==today())stats.daily={date:today(),n:0};stats.daily.n++;
  const unlocked=ARMORS.find(a=>a.need===stats.total&&a.need>0);
  feedback(unlocked?`能量命中！${unlocked.name}已解锁，可以在机库装备。`:state.combo>=3?`能量命中！连续 ${state.combo} 题首次答对！`:'能量命中！护盾削弱，继续出击。','good');
  if(state.phase==='ultimate'){feedback(`最后一击！${selectedArmor().ultimate}，能量全开！`,'good');$('calculationPanel').hidden=true;}
  $('impactText').textContent=state.phase==='ultimate'?'终极能量，解放！':unlocked?'新战甲解锁！':state.combo>=3?`${state.combo} 连击！`:'护盾碎裂！';
  $('impactText').classList.remove('visible');void $('impactText').offsetWidth;$('impactText').classList.add('visible');
  render();
  if(state.phase==='ultimate'){scene.ultimate(lane);sound('ultimate');scheduleAdvance(FINISHER_MS);}
  else{scene.fire(true,lane);sound('correct');scheduleAdvance(650);}
  save();
}
function pause() {
  if(!['playing','resolving','ultimate'].includes(state.phase))return;
  state.resumePhase=state.phase;if(state.timer!==null)state.remaining=Math.max(0,state.deadline-performance.now());stopTimer();state.phase='paused';FlightSounds.stop();render();save();
}
function resume() {
  if(state.phase!=='paused')return;state.phase=state.solved?(state.done===10?'ultimate':'resolving'):'playing';render();
  if(state.phase==='ultimate'&&state.replayUltimate){state.replayUltimate=false;scene.ultimate(state.lane);sound('ultimate');scheduleAdvance(FINISHER_MS);}
  else if(['resolving','ultimate'].includes(state.phase))scheduleAdvance(state.remaining);
  save();
}
function base() {
  stopTimer();scene.cancelEffects();state.phase='ready';state.question=null;state.done=0;state.clean=0;state.combo=0;state.failed=[];state.solved=false;state.lane=1;state.replayUltimate=false;state.castArmor=null;
  FlightSounds.stop();$('calculationPanel').hidden=true;$('reportNote').textContent='每一次认真思考，都在为战甲充能。';
  feedback('不赶时间，想清楚再出击。');render();save();
}

for(let lane=0;lane<3;lane++)$(`answer${lane}`).addEventListener('click',()=>submit(lane));
$('overlayButton').addEventListener('click',()=>{state.phase==='paused'?resume():begin();});
$('pauseButton').addEventListener('click',pause);
$('restartButton').addEventListener('click',()=>{if(active()){pause();$('restartDialog').showModal();}else base();});
$('cancelRestart').addEventListener('click',()=>{$('restartDialog').close();resume();});
$('confirmRestart').addEventListener('click',()=>{$('restartDialog').close();base();});
$('restartDialog').addEventListener('cancel',()=>resume());
$('difficulty').addEventListener('change',()=>{stats.difficulty=$('difficulty').value;if(state.phase==='complete')base();else{renderStats();save();}});
document.querySelectorAll('[data-operation]').forEach(b=>b.addEventListener('click',()=>{if(active())return;stats.operation=b.dataset.operation;if(state.phase==='complete')base();else{renderStats();save();}}));
$('soundButton').addEventListener('click',()=>{stats.sound=!stats.sound;if(stats.sound)sound('start');else FlightSounds.disable();renderStats();save();});
$('explainButton').addEventListener('click',showExplanation);$('closeExplanation').addEventListener('click',()=>$('calculationPanel').hidden=true);
$('helpButton').addEventListener('click',()=>{state.helpResume=['playing','resolving','ultimate'].includes(state.phase);pause();$('helpDialog').showModal();});
$('hangerButton').addEventListener('click',()=>{state.helpResume=['playing','resolving','ultimate'].includes(state.phase);pause();$('armorDialog').showModal();});
$('closeArmor').addEventListener('click',()=>$('armorDialog').close());
$('armorDialog').addEventListener('close',()=>{if(state.helpResume){state.helpResume=false;resume();}});
for(const id of ['closeHelp','understoodButton'])$(id).addEventListener('click',()=>$('helpDialog').close());
$('helpDialog').addEventListener('close',()=>{if(state.helpResume){state.helpResume=false;resume();}});
document.addEventListener('keydown',event=>{
  if(event.repeat||event.ctrlKey||event.metaKey||event.altKey||$('helpDialog').open||$('restartDialog').open||$('armorDialog').open||['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName)||event.target.isContentEditable)return;
  if(state.phase!=='playing')return;
  if(['1','2','3'].includes(event.key)){event.preventDefault();submit(Number(event.key)-1);return;}
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)){
    event.preventDefault();const direction=['ArrowUp','ArrowLeft'].includes(event.key)?-1:1;
    for(let n=1;n<=3;n++){const lane=(state.lane+direction*n+6)%3;if(!state.failed.includes(state.question.choices[lane])){state.lane=lane;break;}}
    renderQuestion();syncScene();$(`answer${state.lane}`).focus({preventScroll:true});
  }else if(event.key==='Enter'&&event.target.tagName!=='BUTTON'){event.preventDefault();submit(state.lane);}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();scene.setPaused(true);FlightSounds.stop();}else if(state.phase!=='paused')scene.setPaused(false);});
window.addEventListener('pagehide',()=>{pause();scene.setPaused(true);});
window.addEventListener('pageshow',()=>{if(state.phase!=='paused')scene.setPaused(document.hidden);});
restore();render();
