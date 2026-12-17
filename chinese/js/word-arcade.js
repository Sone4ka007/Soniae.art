(function wordArcade(global){
'use strict';
const tr=(key,params)=>global.ChineseLabI18n.t(key,params);
const modes=['hanziMatch','wordSnake'], N=6,S=11;
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const bank=l=>[...new Map((l.words||[]).filter(w=>/^[\u3400-\u9fff]+$/u.test(w.hanzi)&&w.ru).map(w=>[w.hanzi,w])).values()];
const char=w=>[...w],norm=s=>String(s||'').trim().toLowerCase().replace(/ё/g,'е').replace(/[.,!?;:]/g,'').replace(/\s+/g,' ');
const get=(g,l)=>bank(l).find(w=>w.hanzi===g.target);
const order=(l,p)=>bank(l).map(w=>({w,score:Math.random()*3+Math.min(5,p.weak?.[w.hanzi]||0)+(p.srs?.[w.hanzi]?.due<=Date.now()?2:0)})).sort((a,b)=>b.score-a.score).map(x=>x.w.hanzi);
function randomChar(l){const a=bank(l).flatMap(w=>char(w.hanzi));return a[Math.floor(Math.random()*a.length)]||'字';}
// Any distinct tiles spelling the requested word are valid, not just
// a pre-seeded adjacent path. Preserve the player's correct partial selection.
function pathFor(board,word,selected=[]){
 const seq=char(word),path=[...selected];
 if(path.length>seq.length||new Set(path).size!==path.length||path.some((i,j)=>board[i]!==seq[j]))return null;
 for(let j=path.length;j<seq.length;j++){
  const i=board.findIndex((c,k)=>c===seq[j]&&!path.includes(k));
  if(i<0)return null;path.push(i);
 }
 return path;
}
function seedPath(board,word){
 if(pathFor(board,word))return board;
 const seq=char(word);if(seq.length>board.length)return board;
 const reserved=new Set(),missing=[];
 for(const c of seq){const i=board.findIndex((v,k)=>v===c&&!reserved.has(k));if(i<0)missing.push(c);else reserved.add(i);}
 const free=shuffle(board.map((_,i)=>i).filter(i=>!reserved.has(i)));
 missing.forEach((c,j)=>board[free[j]]=c);
 return board;
}
function matchTime(g,now=Date.now()){return Math.max(0,Number(g.elapsedMs)||0)+(g.clockSince>0?Math.max(0,now-g.clockSince):0);}
function clockText(ms){const secs=Math.floor(ms/1000);return String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0');}
function syncMatchClock(g,now=Date.now()){if(g?.mode!=='hanziMatch')return;g.elapsedMs=matchTime(g,now);if(g.clockSince>0)g.clockSince=now;}
function stopMatchClock(g,now=Date.now()){syncMatchClock(g,now);g.clockSince=0;}
function resumeMatch(g,l){
 g.elapsedMs=Math.max(0,Number(g.elapsedMs)||0);g.clockSince=0;g.clockPaused=false;
 if(g.result){const last=get(g,l);if(last)g.lastWord={hanzi:last.hanzi,pinyin:last.pinyin,ru:last.ru,bonus:false};nextMatch(g,l);}
 return g;
}
function matchInit(l,p){
const queue=order(l,p),g={arcade:1,mode:'hanziMatch',queue,index:0,target:queue[0]||'',board:Array.from({length:N*N},()=>randomChar(l)),selected:[],points:0,combo:0,best:0,found:[],fall:[],result:null,done:!queue.length,feedback:'',hints:0,elapsedMs:0,clockSince:0,clockPaused:false,lastWord:null};
if(g.target)seedPath(g.board,g.target);return g;
}
function collapse(g,l,path){
const removed=new Set(path),fresh=[];const b=[...g.board];
for(let c=0;c<N;c++){let old=[];for(let r=N-1;r>=0;r--){const i=r*N+c;if(!removed.has(i))old.push({v:b[i],r});}
for(let r=N-1,k=0;r>=0;r--,k++){let i=r*N+c;if(k<old.length){b[i]=old[k].v;if(old[k].r!==r)fresh.push(i);}else{b[i]=randomChar(l);fresh.push(i);}}}
g.board=b;g.fall=fresh;
}
function nextMatch(g,l){g.index++;g.selected=[];g.result=null;g.feedback='';g.hints=0;if(g.index>=g.queue.length){g.done=true;stopMatchClock(g);return;}g.target=g.queue[g.index];const prev=[...g.board];seedPath(g.board,g.target);g.fall=[...new Set([...g.fall,...g.board.flatMap((c,i)=>c!==prev[i]?[i]:[])])];}
function matchAction(g,l,act,val,a){
if(act==='restart')return matchInit(l,a.progress);
if(g.done)return g;
const w=get(g,l);if(!w)return g;
if(act==='pause'){
 if(g.clockPaused){g.clockPaused=false;g.clockSince=Date.now();}
 else{stopMatchClock(g);g.clockPaused=true;}
 return g;
}
if(g.clockPaused)return g;
if(['tile','hint','shuffle'].includes(act)&&!g.clockSince)g.clockSince=Date.now();
if(g.result){resumeMatch(g,l);return g;}
if(act==='clear'){g.selected=[];g.feedback='';g.fall=[];return g;}
if(act==='hint'){
g.fall=[];
const p=pathFor(g.board,w.hanzi,g.selected)||pathFor(g.board,w.hanzi)||[];g.hints++;g.selected=p.slice(0,Math.min(Math.max(0,p.length-1),Math.max(g.selected.length+1,g.hints)));g.feedback=tr('match.hintFeedback');return g;
}
if(act==='shuffle'){g.board=shuffle(g.board);seedPath(g.board,w.hanzi);g.selected=[];g.fall=Array.from({length:N*N},(_,i)=>i);return g;}
if(act==='tile'){
g.fall=[];
const i=Number(val);if(!Number.isInteger(i)||i<0||i>=N*N)return g;
if(g.selected.includes(i)){g.selected=g.selected.slice(0,g.selected.indexOf(i));g.feedback='';return g;}
g.selected.push(i);
const str=g.selected.map(i=>g.board[i]).join('');const word=bank(l).find(x=>x.hanzi===str);
if(word&&str!==w.hanzi&&!w.hanzi.startsWith(str)){const path=[...g.selected];g.points+=char(str).length*2;collapse(g,l,path);seedPath(g.board,w.hanzi);g.selected=[];g.feedback='';g.lastWord={hanzi:word.hanzi,pinyin:word.pinyin,ru:word.ru,bonus:true};a.speech(str,false);}
else if(word&&str===w.hanzi){
const path=[...g.selected],hinted=g.hints>0;if(!g.found.includes(str))g.found.push(str);
g.points+=char(str).length*5;collapse(g,l,path);
g.lastWord={hanzi:word.hanzi,pinyin:word.pinyin,ru:word.ru,bonus:false};
if(!hinted){g.combo++;g.best=Math.max(g.best,g.combo);g.points+=10+Math.min(5,g.combo)*3;a.award(10,tr('match.award'));}
else{g.combo=0;a.miss(str);if(g.queue.filter(x=>x===str).length<3)g.queue.splice(Math.min(g.queue.length,g.index+3),0,str);}
nextMatch(g,l);a.speech(str,false);
}else if(!w.hanzi.startsWith(str)){g.feedback=tr('match.wrong');}
else g.feedback='';
}
return g;
}
const xy=i=>[i%S,Math.floor(i/S)];
const dirs={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
const opposite={up:'down',down:'up',left:'right',right:'left'};
function freeCells(g){const used=new Set([...g.body,...(g.food||[]).map(f=>f.pos)]);return Array.from({length:S*S},(_,i)=>i).filter(i=>!used.has(i));}
function food(g,l){
 const w=get(g,l);g.food=[];if(!w)return;
 const needed=char(w.hanzi)[g.part], [hx,hy]=xy(g.body[0]);
 const pool=shuffle([...new Set(bank(l).flatMap(x=>char(x.hanzi)))].filter(x=>x!==needed)).slice(0,2);
 const dist=i=>{const [x,y]=xy(i),dx=Math.abs(x-hx),dy=Math.abs(y-hy);return Math.min(dx,S-dx)+Math.min(dy,S-dy);};
 // Put the next character within a few moves, but never mark the correct one.
 for(const c of [needed,...pool]){
   const cells=freeCells(g),near=c===needed?cells.filter(i=>dist(i)>=2&&dist(i)<=4):cells.filter(i=>dist(i)>=2);
   const choices=near.length?near:cells;if(!choices.length)break;
   g.food.push({pos:choices[Math.floor(Math.random()*choices.length)],c});
 }
}
function snakeInit(l,p){
 const queue=order(l,p);const g={arcade:1,mode:'wordSnake',queue,index:0,target:queue[0]||'',body:[5*S+5,5*S+4,5*S+3],dir:'right',pendingDir:'right',part:0,food:[],points:0,combo:0,best:0,found:[],hearts:3,paused:true,slow:true,done:!queue.length,feedback:'Собирай иероглифы по порядку. Через край поля можно проехать.',result:null,lastWord:null,previewUntil:0,version:2};
 food(g,l);return g;
}
function nextSnake(g,l,now=Date.now()){
 g.index++;g.part=0;g.result=null;
 if(g.index>=g.queue.length){g.done=true;g.paused=true;g.food=[];return;}
 g.target=g.queue[g.index];g.previewUntil=now+2200;g.feedback='Новое слово — движение замедлено.';
 // Keep the snake and the direction between words.
 g.body=g.body.slice(0,Math.min(14,g.body.length));food(g,l);
}
function resumeSnake(g,l){
 if(g.result){const last=get(g,l);if(last)g.lastWord={hanzi:last.hanzi,pinyin:last.pinyin,ru:last.ru};nextSnake(g,l);}
 if(g.version!==2){
   if(g.done&&g.hearts===0&&g.index<g.queue.length){g.done=false;g.body=[5*S+5,5*S+4,5*S+3];g.dir=g.pendingDir='right';food(g,l);}
   g.hearts=3;g.slow=true;g.version=2;
 }
 g.previewUntil=0;g.paused=true;
 return g;
}
function snakeDelay(g,now=Date.now()){return g.previewUntil>now?1100:(g.slow?680:430);}
function snakeAction(g,l,act,value,a){
 if(act==='restart')return snakeInit(l,a.progress);
 if(g.done)return g;
 if(act==='pause'){g.paused=!g.paused;if(!g.paused)g.previewUntil=Date.now()+1500;return g;}
 if(act==='slow'){g.slow=!g.slow;return g;}
 if(act==='dir'){if(dirs[value]&&opposite[g.dir]!==value){g.pendingDir=value;if(g.paused){g.paused=false;g.previewUntil=Date.now()+1200;}}return g;}
 if(act!=='tick'||g.paused||g.result)return g;
 g.dir=g.pendingDir||g.dir;
 const [x,y]=xy(g.body[0]),[dx,dy]=dirs[g.dir],nx=(x+dx+S)%S,ny=(y+dy+S)%S,n=ny*S+nx;
 const hit=g.food.find(f=>f.pos===n),w=get(g,l),needed=char(w.hanzi)[g.part],right=hit?.c===needed;
 // No lethal edges or lives: on self-contact shorten the tail and continue.
 const collision=g.body.slice(0,right?undefined:-1).includes(n);
 if(collision){g.body=[n,g.body[0],g.body[1]].filter((v,i,arr)=>arr.indexOf(v)===i);while(g.body.length<3){const cells=freeCells(g);g.body.push(cells[0]);}g.combo=0;g.feedback='Хвост укоротился — игра продолжается.';return g;}
 g.body.unshift(n);if(!right||g.body.length>14)g.body.pop();
 if(hit){
  if(right){g.part++;g.points+=5;g.feedback='Иероглиф пойман!';
   if(g.part>=char(w.hanzi).length){
    if(!g.found.includes(w.hanzi))g.found.push(w.hanzi);g.combo++;g.best=Math.max(g.best,g.combo);g.points+=10+Math.min(5,g.combo)*3;
    g.lastWord={hanzi:w.hanzi,pinyin:w.pinyin,ru:w.ru};
    a.award(12,tr('match.award'));a.speech(w.hanzi,false);nextSnake(g,l);return g;
   }
   a.speech(hit.c,false);
  }else{g.combo=0;g.feedback='Не тот иероглиф. Попробуй снова.';a.miss(w.hanzi);if(g.queue.filter(x=>x===w.hanzi).length<3)g.queue.splice(Math.min(g.queue.length,g.index+3),0,w.hanzi);}
  food(g,l);
 }
 return g;
}
function init(l,mode,p){return mode==='hanziMatch'?matchInit(l,p):snakeInit(l,p);}
function action(g,l,act,value,a){return g.mode==='hanziMatch'?matchAction(g,l,act,value,a):snakeAction(g,l,act,value,a);}
function render(g,l,a){
const e=a.esc,w=get(g,l);
const btn=(act,label,value='',cls='')=>`<button type="button" class="action-btn ${cls}" data-action="wordarc-${act}" data-value="${e(value)}">${e(label)}</button>`;
const say=(zh,label=tr('match.listen'))=>`<button type="button" class="quest-reveal" data-speak="${e(zh)}">◖)) ${label}</button>`;
const title=g.mode==='hanziMatch'?tr('match.title'):'Китайская змейка';
let out=a.header(title,g.mode==='hanziMatch'?tr('match.intro'):'Собирай иероглифы слова по порядку. Свайп или стрелка задаёт направление. Края поля соединены.',tr('match.kicker'));
out+=`<div class="wordarc-hud"><span>${e(tr('match.points'))} <b>${g.points}</b></span><span>${e(tr('match.combo'))} <b>×${g.combo}</b></span><span>${e(tr('match.words'))} <b>${g.found.length}/${bank(l).length}</b></span>${g.mode==='wordSnake'?`<span>СКОРОСТЬ <b class="snake-speed">${g.slow?'×1':'×1.6'}</b></span>`:`<span>${e(tr('match.time'))} <b class="match-clock" aria-label="${e(tr('match.timeAria'))}">${clockText(matchTime(g))}</b></span>`}</div>`;
if(g.done)return out+`<div class="complete"><div class="mega">${g.mode==='wordSnake'&&!g.hearts?'再试一次':'完成'}</div><h4>${g.mode==='wordSnake'&&!g.hearts?'Змейка отдохнёт':tr('match.done')}</h4><p>${e(tr('match.stats',{found:g.found.length,total:bank(l).length,best:g.best,points:g.points}))}${g.mode==='hanziMatch'?tr('match.elapsed',{time:clockText(matchTime(g))}):''}</p>${btn('restart',tr('match.restart'))}</div>`;
if(!w)return out;
const audio=g.index%3===2;
out+=`<div class="wordarc-prompt ${g.mode==='wordSnake'&&g.previewUntil>Date.now()?'snake-preview':''}"><span>${audio?tr('match.audio'):tr('match.assemble')}</span><strong>${audio?tr('match.heard'):e(w.ru)}</strong>${say(w.hanzi)}<small>${e(tr('match.characters',{count:char(w.hanzi).length}))}</small></div>`;
if(g.mode==='hanziMatch'){
out+=`<div class="wordarc-selection" aria-live="polite">${g.selected.length?e(g.selected.map(i=>g.board[i]).join('')):tr('match.select')}</div><div class="wordarc-match ${g.clockPaused?'match-paused':''}" role="group" aria-label="${e(tr('match.board'))}">${g.board.map((c,i)=>`<button type="button" class="wordarc-tile ${g.selected.includes(i)?'picked':''} ${g.fall.includes(i)?'fall':''}" data-action="wordarc-tile" data-value="${i}" ${g.clockPaused?'disabled':''} style="--delay:${i%N*12}ms">${e(c)}</button>`).join('')}</div>`;
out+=`<div class="match-last-word" role="status">${g.lastWord?`<span class="match-last-label">${g.lastWord.bonus?tr('match.bonus'):tr('match.collected')}</span><div class="match-last-main"><strong lang="zh-CN">${e(g.lastWord.hanzi)}</strong><span>${e(g.lastWord.pinyin||'')}</span>${say(g.lastWord.hanzi,'◖')}</div><p>${e(g.lastWord.ru)}</p>`:'<span class="match-last-label">'+e(tr('match.last'))+'</span>'}</div>`;
out+=`<div class="wordarc-controls match-controls">${btn('pause',g.clockPaused?tr('match.resume'):tr('match.pause'),'','secondary')}${btn('clear',tr('match.clear'),'','secondary')}${btn('hint',tr('match.hint'),'','secondary')}${btn('shuffle',tr('match.shuffle'),'','secondary')}</div>`;
}else{
const fmap=new Map(g.food.map(f=>[f.pos,f.c])),body=new Set(g.body);
out+=`<div class="wordarc-selection">${e(char(w.hanzi).slice(0,g.part).join(''))}${'□'.repeat(Math.max(0,char(w.hanzi).length-g.part))}</div><div class="wordarc-snake" id="wordarc-snake-board" tabindex="0" role="group" aria-label="Поле змейки">${Array.from({length:S*S},(_,i)=>`<div class="snake-cell ${i===g.body[0]?'snake-head':body.has(i)?'snake-body':''} ${fmap.has(i)?'snake-food':''}" ${i===g.body[0]?`data-dir="${g.dir}"`:''}>${fmap.has(i)?e(fmap.get(i)):i===g.body[0]?'••':''}</div>`).join('')}</div>`;
out+=`<div class="wordarc-controls">${btn('pause',g.paused?'СТАРТ / ПРОДОЛЖИТЬ':tr('match.pause'))}${btn('slow',g.slow?'УСКОРИТЬ':'ЗАМЕДЛИТЬ','','secondary')}</div><div class="snake-dpad">${btn('dir','↑','up','secondary')}${btn('dir','←','left','secondary')}${btn('dir','↓','down','secondary')}${btn('dir','→','right','secondary')}</div><div class="match-last-word snake-last-word" role="status">${g.lastWord?`<span class="match-last-label">СОБРАНО</span><div class="match-last-main"><strong lang="zh-CN">${e(g.lastWord.hanzi)}</strong><span>${e(g.lastWord.pinyin||'')}</span>${say(g.lastWord.hanzi,'')}</div><p>${e(g.lastWord.ru)}</p>`:'<span class="match-last-label">Здесь появится собранное слово.</span>'}</div>`;
}
if(!g.result)out+=`<p class="audio-note wordarc-status" role="status">${e(g.feedback||'')}</p>`;
return out;
}
global.ChineseLabWordArcade=Object.freeze({modes,init,action,render,pathFor,get,matchTime,clockText,syncMatchClock,stopMatchClock,resumeMatch,resumeSnake,snakeDelay});
})(window);
