import { Chess } from './vendor/chess.js';
import { pieceArt, heroEmblem, monsterEmblem } from './art.js';

const $ = id => document.getElementById(id);
const names = { k:'国王', q:'皇后', r:'车', b:'象', n:'马', p:'兵' };
const labels = { k:'王', q:'后', r:'车', b:'象', n:'马', p:'兵' };
const heroNames = { k:'光之队长', q:'星光女王', r:'重装机甲', b:'光束法师', n:'黄金骑士', p:'机甲小兵' };
const monsterNames = { k:'巨角怪王', q:'暗翼怪后', r:'岩甲怪兽', b:'触手怪兽', n:'迅猛怪兽', p:'小绿怪兽' };
const instructions = {
  k:'横、竖、斜都能走，每次一格。不能走进被攻击的格子，要好好保护它。',
  q:'横、竖、斜都能走，不限格数，但不能越过其他棋子。它是战队里最灵活的伙伴。',
  r:'沿横线或竖线走，不限格数，不能越过其他棋子。清出道路，让重装机甲出动！',
  b:'沿斜线走，不限格数，不能越过其他棋子。它会一直留在同一种颜色的格子上。',
  n:'走“日”字：一个方向两格，再转一格。它是唯一能跳过其他棋子的伙伴。',
  p:'向前走一格，第一次可走两格；只能斜前方吃子。抵达底线，就能进化成后、车、象或马。'
};
const game = new Chess();
const storageKey = 'mecha-chess-v1';
const state = { mode:'computer', level:'easy', flipped:false, hints:true, sound:true, selected:null, legal:[], focus:'e2', thinking:false, worker:null, workerTimer:null, request:0, toastTimer:null, promotion:null, pendingMode:null, guide:'k', guideColor:'w', notice:'' };

function toast(message) {
  $('toast').textContent=message; $('toast').classList.add('visible');
  clearTimeout(state.toastTimer); state.toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),2600);
}
function persist() {
  try { localStorage.setItem(storageKey,JSON.stringify({pgn:game.pgn(),mode:state.mode,level:state.level,flipped:state.flipped,hints:state.hints,sound:state.sound})); }
  catch { $('saveNote').textContent='浏览器未允许保存；这盘棋可在当前页面继续。'; }
}
function restore() {
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey)||'null'); if(!saved)return;
    if(saved.pgn)game.loadPgn(saved.pgn);
    if(['computer','local'].includes(saved.mode))state.mode=saved.mode;
    if(['easy','normal'].includes(saved.level))state.level=saved.level;
    for(const key of ['flipped','hints','sound'])if(typeof saved[key]==='boolean')state[key]=saved[key];
  } catch { game.reset(); }
}
function sound(kind) {
  if(!state.sound)return;
  const sounds=window.TypingSounds; sounds?.enable();
  if(kind==='finish')sounds?.celebrate(game.isCheckmate());
  else if(kind==='check')sounds?.retry();
  else sounds?.correct(kind==='capture'?4:game.history().length%5);
}
function stopComputer() {
  state.request++; state.worker?.terminate(); state.worker=null;
  clearTimeout(state.workerTimer); state.workerTimer=null; state.thinking=false;
}
function updateGuide(type,color='w') {
  state.guide=type; state.guideColor=color;
  $('guideArt').innerHTML=pieceArt(type,color);
  $('guideTitle').textContent=`${(color==='w'?heroNames:monsterNames)[type]} · ${names[type]}`;
  $('guideSubtitle').textContent=color==='w'?'英雄战队 · 白方':'怪兽军团 · 黑方';
  $('guideText').textContent=instructions[type];
  $('pieceGuide').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.type===type)));
}
function squareName(square,piece,possible) {
  const who=piece?`${piece.color==='w'?'白方英雄':'黑方怪兽'}${names[piece.type]}`:'空格';
  return `${square}，${who}${possible?(piece?'，可以吃子':'，可以走到这里'):''}${square===state.selected?'，已选中':''}`;
}
function renderBoard() {
  const hadFocus=$('board').contains(document.activeElement);
  const ranks=state.flipped?[1,2,3,4,5,6,7,8]:[8,7,6,5,4,3,2,1];
  const files=[...(state.flipped?'hgfedcba':'abcdefgh')];
  const history=game.history({verbose:true}), last=history.at(-1);
  const checkSquare=game.isCheck()?game.board().flat().find(p=>p?.color===game.turn()&&p.type==='k')?.square:null;
  const fragment=document.createDocumentFragment();
  ranks.forEach((rank,row)=>files.forEach((file,col)=>{
    const square=file+rank, piece=game.get(square), destination=state.legal.find(m=>m.to===square);
    const button=document.createElement('button'); button.type='button'; button.dataset.square=square;
    button.className='square'+((file.charCodeAt(0)-97+rank)%2===1?' dark':'')+(piece?.color==='b'?' black-piece':'');
    button.classList.toggle('selected',square===state.selected);
    button.classList.toggle('last',square===last?.from||square===last?.to);
    button.classList.toggle('check',square===checkSquare);
    if(state.hints&&destination)button.classList.add(piece||destination.flags.includes('e')?'capture-ring':'move-dot');
    button.setAttribute('role','gridcell'); button.setAttribute('aria-rowindex',String(row+1)); button.setAttribute('aria-colindex',String(col+1));
    button.setAttribute('aria-label',squareName(square,piece,!!destination&&state.hints));
    button.setAttribute('aria-selected',String(square===state.selected)); button.tabIndex=square===state.focus?0:-1;
    if(piece)button.innerHTML=pieceArt(piece.type,piece.color)+`<span class="piece-label">${labels[piece.type]}</span>`;
    if(col===0){const c=document.createElement('span');c.className='coordinate rank';c.textContent=rank;button.append(c);}
    if(row===7){const c=document.createElement('span');c.className='coordinate file';c.textContent=file;button.append(c);}
    button.addEventListener('click',()=>selectSquare(square));
    button.addEventListener('keydown',event=>{
      const offsets={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]};
      const offset=offsets[event.key];if(!offset)return;event.preventDefault();
      const r=row+offset[0],c=col+offset[1];if(r<0||r>7||c<0||c>7)return;
      state.focus=files[c]+ranks[r];button.tabIndex=-1;
      const next=$('board').querySelector(`[data-square="${state.focus}"]`);next.tabIndex=0;next.focus({preventScroll:true});
    });
    fragment.append(button);
  }));
  $('board').replaceChildren(fragment);
  $('board').setAttribute('aria-label',`国际象棋棋盘，${state.flipped?'黑方在下，白方在上':'白方在下，黑方在上'}`);
  if(hadFocus)$('board').querySelector(`[data-square="${state.focus}"]`)?.focus({preventScroll:true});
}
function renderStatus() {
  const turn=game.turn(), over=game.isGameOver(), local=state.mode==='local';
  let title=state.thinking?'怪兽正在想招…':turn==='w'?'英雄出招！':'轮到怪兽了';
  let text=state.thinking?'观察一下棋盘，想想怪兽接下来可能去哪。':local?'选当前一方的棋子，再点目的格。':'点一位英雄，再点亮起的格子出招。';
  if(state.selected){const p=game.get(state.selected);title=`${names[p.type]}准备出招`;text=state.legal.length?`选中了 ${state.selected} 的${p.color==='w'?heroNames[p.type]:monsterNames[p.type]}。${state.hints?'圆点可以走，圆环可以吃子。':'点你想去的格子，也可以重新开启走法提示。'}`:'这枚棋子暂时没有合法走法，换一位伙伴试试。';}
  if(game.isCheck()){title=turn==='w'?'英雄国王被将军！':'怪兽国王被将军！';text='必须保护国王：移开国王、吃掉攻击者，或挡住攻击。只有合法的解围走法会亮起。';}
  if(over){
    if(game.isCheckmate()){title=turn==='b'?'英雄战队获胜！':'怪兽军团获胜！';text='将死！国王受到攻击，而且没有合法走法可以化解。再来一盘，一起练出好棋。';}
    else if(game.isStalemate()){title='逼和，双方握手！';text='轮到的一方没有合法走法，但国王没有被将军。这盘是和棋。';}
    else if(game.isThreefoldRepetition()){title='局面重复，和棋！';text='相同局面已经出现三次，这盘握手言和。';}
    else if(game.isInsufficientMaterial()){title='子力不足，和棋！';text='双方剩下的棋子已不足以将死对方国王。';}
    else{title='五十回合，和棋！';text='连续五十回合没有动兵，也没有吃子，这盘握手言和。';}
  }
  if(state.notice&&!over&&!game.isCheck())text=state.notice;
  $('statusTitle').textContent=title;$('statusText').textContent=text;
  $('statusKicker').textContent=over?'对局结束':state.thinking?'怪兽的回合':'战场播报';
  const panel=$('statusTitle').closest('section');panel.classList.toggle('check',game.isCheck()&&!over);panel.classList.toggle('finished',over);
  for(const [color,id] of [['w','whiteTurn'],['b','blackTurn']]){
    $(id).classList.toggle('active',turn===color&&!over);
    $(id).textContent=over?'对局结束':turn===color?(state.thinking?'正在思考':color==='w'&&!local?'轮到你了':'准备出招'):'等待出招';
  }
}
function renderHistory() {
  const history=game.history({verbose:true});
  $('moveCount').textContent=`${history.length} 手`;
  const list=document.createDocumentFragment();
  for(let i=0;i<history.length;i+=2){const row=document.createElement('div');for(const text of [String(i/2+1)+'.',history[i].san,history[i+1]?.san||'…']){const s=document.createElement('span');s.textContent=text;row.append(s);}list.append(row);}
  if(!history.length){const p=document.createElement('p');p.textContent='第一步，等你出招。';list.append(p);}
  $('moveList').replaceChildren(list);
  for(const [color,id,empty] of [['w','whiteCaptures','还没有怪兽'],['b','blackCaptures','英雄都在']]){
    const captured=history.filter(m=>m.color===color&&m.captured);
    $(id).innerHTML=captured.length?captured.map(m=>`<span role="img" aria-label="${names[m.captured]}">${pieceArt(m.captured,color==='w'?'b':'w')}</span>`).join(''):empty;
  }
}
function renderSettings() {
  $('computerMode').setAttribute('aria-pressed',String(state.mode==='computer'));
  $('localMode').setAttribute('aria-pressed',String(state.mode==='local'));
  $('difficulty').value=state.level;$('difficulty').disabled=state.mode==='local';
  $('opponentNote').textContent=state.mode==='local'?'同屏玩家 · 黑方后走':`电脑对手 · ${state.level==='easy'?'轻松入门':'认真过招'}`;
  $('heroNote').textContent=state.mode==='local'?'同屏玩家 · 白方先走':'你来指挥 · 白方先走';
  $('hintButton').setAttribute('aria-pressed',String(state.hints));$('hintButton').textContent='● 走法提示'+(state.hints?'开':'关');
  $('soundButton').setAttribute('aria-pressed',String(state.sound));$('soundButton').textContent='♪ 声音'+(state.sound?'开':'关');
  $('undoButton').disabled=!game.history().length;
}
function render(){renderBoard();renderStatus();renderHistory();renderSettings();}
function clearSelection(){state.selected=null;state.legal=[];}
function selectSquare(square) {
  state.focus=square;state.notice='';
  const piece=game.get(square);
  if(game.isGameOver()){if(piece)updateGuide(piece.type,piece.color);toast('这盘已结束，可以悔棋或开始新对局。');return;}
  if(state.thinking){toast('怪兽正在想招，马上就轮到你。');return;}
  if(state.mode==='computer'&&game.turn()==='b')return;
  if(state.selected){
    const possible=state.legal.filter(m=>m.to===square);
    if(possible.length){
      if(possible.some(m=>m.promotion))openPromotion(state.selected,square);
      else playMove({from:state.selected,to:square});
      return;
    }
    if(square===state.selected){clearSelection();render();return;}
  }
  if(piece?.color===game.turn()){
    state.selected=square;state.legal=game.moves({square,verbose:true});updateGuide(piece.type,piece.color);render();return;
  }
  if(piece)updateGuide(piece.type,piece.color);
  toast(state.selected?'这格走不到。看看亮起的位置，或换一枚棋子。':'先选一枚当前一方的棋子。');
}
function playMove(move) {
  let played;try{played=game.move(move);}catch{toast('这步不符合规则，请重新选择。');return;}
  state.notice='';state.focus=played.to;clearSelection();state.promotion=null;
  if($('promotionDialog').open)$('promotionDialog').close();
  updateGuide(played.piece,played.color);persist();render();
  sound(game.isGameOver()?'finish':game.isCheck()?'check':played.captured?'capture':'move');
  scheduleComputer();
}
function openPromotion(from,to) {
  state.promotion={from,to};const color=game.turn();
  $('promotionChoices').replaceChildren();
  for(const type of ['q','r','b','n']){
    const button=document.createElement('button');button.type='button';button.setAttribute('aria-label',`升变为${names[type]}`);
    button.innerHTML=pieceArt(type,color)+`<span>${names[type]}</span>`;
    button.addEventListener('click',()=>{if(state.promotion)playMove({...state.promotion,promotion:type});});$('promotionChoices').append(button);
  }
  $('promotionDialog').showModal();
}
function scheduleComputer() {
  if(state.mode!=='computer'||game.turn()!=='b'||game.isGameOver())return;
  stopComputer();state.thinking=true;renderStatus();const id=state.request,fen=game.fen();
  function accept(move,failed=false){
    if(id!==state.request||fen!==game.fen()||state.mode!=='computer')return;
    stopComputer();
    if(failed){const options=game.moves({verbose:true});move=options[Math.floor(Math.random()*options.length)];}
    if(!move){render();return;}
    if(failed)toast('怪兽改用轻松走法陪你练习。');
    playMove({from:move.from,to:move.to,...(move.promotion?{promotion:move.promotion}:{})});
  }
  try{
    const worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});state.worker=worker;
    worker.onmessage=({data})=>{if(data.id===id&&data.fen===fen)accept(data.move,data.error);};
    worker.onerror=()=>accept(null,true);
    state.workerTimer=setTimeout(()=>accept(null,true),3500);
    worker.postMessage({id,fen,pgn:game.pgn(),level:state.level});
  }catch{setTimeout(()=>accept(null,true),250);}
}
function reset(mode=state.mode) {
  stopComputer();window.TypingSounds?.stop();game.reset();state.mode=mode;state.pendingMode=null;state.notice='';
  clearSelection();state.focus='e2';state.promotion=null;
  if($('promotionDialog').open)$('promotionDialog').close();
  updateGuide('k');persist();render();
}
function requestNew(mode=state.mode) {
  if(game.history().length){state.pendingMode=mode;$('newDialog').showModal();}
  else reset(mode);
}
function undo() {
  stopComputer();window.TypingSounds?.stop();
  if(!game.history().length)return;
  game.undo();
  if(state.mode==='computer'&&game.turn()==='b'&&game.history().length)game.undo();
  state.notice='已撤回，换个思路再试试。';clearSelection();state.focus='e2';persist();render();scheduleComputer();
}

$('heroEmblem').innerHTML=heroEmblem();$('monsterEmblem').innerHTML=monsterEmblem();
for(const type of ['k','q','r','b','n','p']){
  const button=document.createElement('button');button.type='button';button.dataset.type=type;button.textContent=labels[type];button.setAttribute('aria-label',`学习${names[type]}的走法`);
  button.addEventListener('click',()=>updateGuide(type));$('pieceGuide').append(button);
}
$('computerMode').addEventListener('click',()=>{if(state.mode!=='computer')requestNew('computer');});
$('localMode').addEventListener('click',()=>{if(state.mode!=='local')requestNew('local');});
$('newButton').addEventListener('click',()=>requestNew());
$('confirmNew').addEventListener('click',()=>{const mode=state.pendingMode;$('newDialog').close();reset(mode||state.mode);});
$('cancelNew').addEventListener('click',()=>{$('newDialog').close();state.pendingMode=null;});
$('newDialog').addEventListener('cancel',()=>{state.pendingMode=null;});
$('undoButton').addEventListener('click',undo);
$('flipButton').addEventListener('click',()=>{state.flipped=!state.flipped;renderBoard();persist();});
$('hintButton').addEventListener('click',()=>{state.hints=!state.hints;render();persist();});
$('difficulty').addEventListener('change',()=>{state.level=$('difficulty').value;stopComputer();persist();render();scheduleComputer();});
$('soundButton').addEventListener('click',()=>{state.sound=!state.sound;if(state.sound)sound('move');else window.TypingSounds?.disable();renderSettings();persist();});
$('helpButton').addEventListener('click',()=>$('helpDialog').showModal());
for(const id of ['closeHelp','startButton'])$(id).addEventListener('click',()=>$('helpDialog').close());
$('cancelPromotion').addEventListener('click',()=>$('promotionDialog').close());
$('promotionDialog').addEventListener('close',()=>{state.promotion=null;});
document.addEventListener('visibilitychange',()=>{if(document.hidden)window.TypingSounds?.stop();});
restore();updateGuide('k');render();scheduleComputer();
