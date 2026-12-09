(function wordArcade(global){
'use strict';
const modes=['hanziMatch','wordSnake'], N=6,S=11;
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const bank=l=>[...new Map((l.words||[]).filter(w=>/^[\u3400-\u9fff]+$/u.test(w.hanzi)&&w.ru).map(w=>[w.hanzi,w])).values()];
const char=w=>[...w],norm=s=>String(s||'').trim().toLowerCase().replace(/ё/g,'е').replace(/[.,!?;:]/g,'').replace(/\s+/g,' ');
const get=(g,l)=>bank(l).find(w=>w.hanzi===g.target);
const order=(l,p)=>bank(l).map(w=>({w,score:Math.random()*3+Math.min(5,p.weak?.[w.hanzi]||0)+(p.srs?.[w.hanzi]?.due<=Date.now()?2:0)})).sort((a,b)=>b.score-a.score).map(x=>x.w.hanzi);
const adjacent=(a,b,n)=>Math.abs(a%n-b%n)+Math.abs(Math.floor(a/n)-Math.floor(b/n))===1;
function randomChar(l){const a=bank(l).flatMap(w=>char(w.hanzi));return a[Math.floor(Math.random()*a.length)]||'字';}
function pathFor(board,word){
const a=char(word);
function dfs(pos,i,path){if(board[pos]!==a[i]||path.includes(pos))return null;const p=[...path,pos];if(i===a.length-1)return p;for(let j=0;j<board.length;j++){if(adjacent(pos,j,N)){let hit=dfs(j,i+1,p);if(hit)return hit;}}return null;}
for(let k=0;k<board.length;k++){let p=dfs(k,0,[]);if(p)return p;}return null;
}
function seedPath(board,word){
if(pathFor(board,word))return board;
const seq=char(word);if(seq.length>N*N)return board;
const snake=Array.from({length:N},(_,r)=>Array.from({length:N},(_,c)=>r*N+(r%2?N-1-c:c))).flat();
const start=Math.floor(Math.random()*(snake.length-seq.length+1));const p=snake.slice(start,start+seq.length);
if(Math.random()<.5)p.reverse();p.forEach((v,i)=>board[v]=seq[i]);return board;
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
const p=pathFor(g.board,w.hanzi)||[];g.hints++;g.selected=p.slice(0,Math.min(Math.max(0,p.length-1),g.hints));g.feedback='Подсказка: продолжи цепочку.';return g;
}
if(act==='shuffle'){g.board=shuffle(g.board);seedPath(g.board,w.hanzi);g.selected=[];g.fall=Array.from({length:N*N},(_,i)=>i);return g;}
if(act==='tile'){
g.fall=[];
const i=Number(val);if(!Number.isInteger(i)||i<0||i>=N*N)return g;
if(g.selected.at(-1)===i){g.selected.pop();return g;}
if(g.selected.includes(i)||g.selected.length&&!adjacent(g.selected.at(-1),i,N)){g.selected=[i];}else g.selected.push(i);
const str=g.selected.map(i=>g.board[i]).join('');const word=bank(l).find(x=>x.hanzi===str);
if(word&&str!==w.hanzi&&!w.hanzi.startsWith(str)){const path=[...g.selected];g.points+=char(str).length*2;collapse(g,l,path);seedPath(g.board,w.hanzi);g.selected=[];g.feedback='';g.lastWord={hanzi:word.hanzi,pinyin:word.pinyin,ru:word.ru,bonus:true};a.speech(str,false);}
else if(word&&str===w.hanzi){
const path=[...g.selected],hinted=g.hints>0;if(!g.found.includes(str))g.found.push(str);
g.points+=char(str).length*5;collapse(g,l,path);
g.lastWord={hanzi:word.hanzi,pinyin:word.pinyin,ru:word.ru,bonus:false};
if(!hinted){g.combo++;g.best=Math.max(g.best,g.combo);g.points+=10+Math.min(5,g.combo)*3;a.award(10,'СЛОВО СОБРАНО');}
else{g.combo=0;a.miss(str);if(g.queue.filter(x=>x===str).length<3)g.queue.splice(Math.min(g.queue.length,g.index+3),0,str);}
nextMatch(g,l);a.speech(str,false);
}else if(!w.hanzi.startsWith(str)){g.feedback='Это не начало нужного слова. Попробуй другую цепочку.';}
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
const needed=char(w.hanzi)[g.part];const pool=shuffle([...new Set(bank(l).flatMap(x=>char(x.hanzi)))].filter(x=>x!==needed)).slice(0,3);
for(const c of shuffle([needed,...pool])){
const cells=freeCells(g);if(!cells.length)break;const pos=cells[Math.floor(Math.random()*cells.length)];g.food.push({pos,c});
}
}
function snakeInit(l,p){
const queue=order(l,p);const g={arcade:1,mode:'wordSnake',queue,index:0,target:queue[0]||'',body:[5*S+5,5*S+4,5*S+3],dir:'right',pendingDir:'right',part:0,food:[],points:0,combo:0,best:0,found:[],hearts:3,paused:true,slow:true,done:!queue.length,feedback:'Нажми «Старт», затем управляй змейкой.',result:null};
food(g,l);return g;
}
function resetSnake(g,l){g.body=[5*S+5,5*S+4,5*S+3];g.dir='right';g.pendingDir='right';g.paused=true;food(g,l);}
function snakeAction(g,l,act,value,a){
if(act==='restart')return snakeInit(l,a.progress);
if(g.done)return g;
if(act==='pause'){g.paused=!g.paused;return g;}
if(act==='slow'){g.slow=!g.slow;return g;}
if(act==='dir'){if(dirs[value]&&opposite[g.dir]!==value)g.pendingDir=value;return g;}
if(act==='next'&&g.result){g.index++;g.part=0;g.result=null;if(g.index>=g.queue.length){g.done=true;g.paused=true;return g;}g.target=g.queue[g.index];resetSnake(g,l);g.feedback='Новое слово!';if(g.index%3===2)a.speech(g.target,false);return g;}
if(act!=='tick'||g.paused||g.result)return g;
g.dir=g.pendingDir||g.dir;
const [x,y]=xy(g.body[0]),[dx,dy]=dirs[g.dir],nx=x+dx,ny=y+dy,n=ny*S+nx;
const hit=g.food.find(f=>f.pos===n),w=get(g,l),needed=char(w.hanzi)[g.part];
const right=hit?.c===needed;
const collision=nx<0||ny<0||nx>=S||ny>=S||g.body.slice(0,right?undefined:-1).includes(n);
if(collision){g.hearts--;g.combo=0;g.feedback='Столкновение! Продолжи со старта.';if(!g.hearts){g.done=true;g.paused=true;return g;}resetSnake(g,l);return g;}
g.body.unshift(n);if(!right)g.body.pop();
if(hit){
if(right){g.part++;g.points+=5;g.feedback='Иероглиф пойман!';a.speech(hit.c,false);
if(g.part>=char(w.hanzi).length){if(!g.found.includes(w.hanzi))g.found.push(w.hanzi);g.combo++;g.best=Math.max(g.best,g.combo);g.points+=10+Math.min(5,g.combo)*3;a.award(12,'СЛОВО СОБРАНО');a.speech(w.hanzi,false);g.result={word:w.hanzi};g.paused=true;return g;}
}else{g.combo=0;g.feedback='Нужен другой иероглиф. Вспомни порядок.';a.miss(w.hanzi);if(g.queue.filter(x=>x===w.hanzi).length<3)g.queue.splice(Math.min(g.queue.length,g.index+3),0,w.hanzi);}
food(g,l);
}
return g;
}
function init(l,mode,p){return mode==='hanziMatch'?matchInit(l,p):snakeInit(l,p);}
function action(g,l,act,value,a){return g.mode==='hanziMatch'?matchAction(g,l,act,value,a):snakeAction(g,l,act,value,a);}
function render(g,l,a){
const e=a.esc,w=get(g,l);
const btn=(act,label,value='',cls='')=>`<button type="button" class="action-btn ${cls}" data-action="wordarc-${act}" data-value="${e(value)}">${e(label)}</button>`;
const say=(zh,label='ПОСЛУШАТЬ')=>`<button type="button" class="quest-reveal" data-speak="${e(zh)}">◖)) ${label}</button>`;
const title=g.mode==='hanziMatch'?'Иероглифы · Word Match':'Китайская змейка';
let out=a.header(title,g.mode==='hanziMatch'?'Соединяй соседние иероглифы в нужное слово. После сборки плитки падают, а поле меняется.':'Управляй змейкой и собирай иероглифы слова по порядку. Свайпы, стрелки или кнопки.','АРКАДА / СО ЗВУКОМ');
out+=`<div class="wordarc-hud"><span>ОЧКИ <b>${g.points}</b></span><span>КОМБО <b>×${g.combo}</b></span><span>СЛОВА <b>${g.found.length}/${bank(l).length}</b></span>${g.mode==='wordSnake'?`<span>ЖИЗНИ <b>${'♥'.repeat(g.hearts)}</b></span>`:`<span>ВРЕМЯ <b class="match-clock" aria-label="Время игры">${clockText(matchTime(g))}</b></span>`}</div>`;
if(g.done)return out+`<div class="complete"><div class="mega">${g.mode==='wordSnake'&&!g.hearts?'再试一次':'完成'}</div><h4>${g.mode==='wordSnake'&&!g.hearts?'Змейка отдохнёт':'Все слова пройдены!'}</h4><p>Собрано: ${g.found.length}/${bank(l).length} · Лучшее комбо: ${g.best} · Очки: ${g.points}${g.mode==='hanziMatch'?' · Время: '+clockText(matchTime(g)):''}</p>${btn('restart','НОВАЯ ИГРА')}</div>`;
if(!w)return out;
const audio=g.index%3===2;
out+=`<div class="wordarc-prompt"><span>${audio?'ЗАДАНИЕ НА СЛУХ':'СОБЕРИ СЛОВО'}</span><strong>${audio?'Что прозвучало?':e(w.ru)}</strong>${say(w.hanzi)}<small>${char(w.hanzi).length} иерогл.</small></div>`;
if(g.mode==='hanziMatch'){
out+=`<div class="wordarc-selection" aria-live="polite">${g.selected.length?e(g.selected.map(i=>g.board[i]).join('')):'Соедини иероглифы по порядку'}</div><div class="wordarc-match ${g.clockPaused?'match-paused':''}" role="group" aria-label="Поле иероглифов">${g.board.map((c,i)=>`<button type="button" class="wordarc-tile ${g.selected.includes(i)?'picked':''} ${g.fall.includes(i)?'fall':''}" data-action="wordarc-tile" data-value="${i}" ${g.clockPaused?'disabled':''} style="--delay:${i%N*12}ms">${e(c)}</button>`).join('')}</div>`;
out+=`<div class="match-last-word" role="status">${g.lastWord?`<span class="match-last-label">${g.lastWord.bonus?'БОНУСНОЕ СЛОВО':'СОБРАНО'}</span><div class="match-last-main"><strong lang="zh-CN">${e(g.lastWord.hanzi)}</strong><span>${e(g.lastWord.pinyin||'')}</span>${say(g.lastWord.hanzi,'◖')}</div><p>${e(g.lastWord.ru)}</p>`:'<span class="match-last-label">Здесь появится последнее собранное слово.</span>'}</div>`;
out+=`<div class="wordarc-controls match-controls">${btn('pause',g.clockPaused?'ПРОДОЛЖИТЬ':'ПАУЗА','','secondary')}${btn('clear','СБРОС','','secondary')}${btn('hint','ПОДСКАЗКА','','secondary')}${btn('shuffle','ПЕРЕМЕШАТЬ','','secondary')}</div>`;
}else{
const fmap=new Map(g.food.map(f=>[f.pos,f.c])),body=new Set(g.body);
out+=`<div class="wordarc-selection">${e(char(w.hanzi).slice(0,g.part).join(''))}${'□'.repeat(Math.max(0,char(w.hanzi).length-g.part))}</div><div class="wordarc-snake" id="wordarc-snake-board" tabindex="0" role="group" aria-label="Поле змейки">${Array.from({length:S*S},(_,i)=>`<div class="snake-cell ${i===g.body[0]?'snake-head':body.has(i)?'snake-body':''} ${fmap.has(i)?'snake-food':''}" ${i===g.body[0]?`data-dir="${g.dir}"`:''}>${fmap.has(i)?e(fmap.get(i)):i===g.body[0]?'••':''}</div>`).join('')}</div>`;
if(g.result)out+=`<div class="feedback"><b>${e(w.hanzi)} · ${e(w.pinyin||'')}</b><p>${e(w.ru)}</p>${say(w.hanzi)}${btn('next','СЛЕДУЮЩЕЕ СЛОВО')}</div>`;
else out+=`<div class="wordarc-controls">${btn('pause',g.paused?'СТАРТ / ПРОДОЛЖИТЬ':'ПАУЗА')}${btn('slow',g.slow?'УСКОРИТЬ':'ЗАМЕДЛИТЬ','','secondary')}</div><div class="snake-dpad">${btn('dir','↑','up','secondary')}${btn('dir','←','left','secondary')}${btn('dir','↓','down','secondary')}${btn('dir','→','right','secondary')}</div>`;
}
if(!g.result)out+=`<p class="audio-note wordarc-status" role="status">${e(g.feedback||'')}</p>`;
return out;
}
global.ChineseLabWordArcade=Object.freeze({modes,init,action,render,pathFor,get,matchTime,clockText,syncMatchClock,stopMatchClock,resumeMatch});
})(window);
