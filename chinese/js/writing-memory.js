/* Writing memory — independent character review, using existing course data. */
(function(global){
'use strict';
const day=86400000, han=/^[\u3400-\u9fff]$/u;
const groups=[
['请情清晴睛精','青 — общая часть; слева различаются речь, сердце, вода, солнце, глаз и рис.'],
['很跟根','艮 — общая часть; 彳, 足 (⻊) и 木 различают знаки.'],
['问间闻','Внутри 门: 口, 日 или 耳.'],
['休体','Справа 木 или 本 (дополнительная черта).'],
['买卖','У 卖 сверху есть 十.'],
['未末','У 未 верхняя черта короче, у 末 — длиннее.'],
['土士','У 土 нижняя черта длиннее, у 士 — верхняя.'],
['人入八','Сравни наклон и соединение двух черт.'],
['日目白','Сравни число внутренних черт и верхнюю часть.'],
['己已巳','Различается степень замыкания верхней части.'],
['大太犬','Различается наличие и положение точки.'],
['王主玉','Сравни положение дополнительной точки.'],
['他她它','Слева 亻 или 女; у 它 другая структура.'],
['妈吗马','马 — общая часть; 女 и 口 различают знаки.'],
['抱跑泡饱','包 — общая часть; слева рука, нога, вода или пища.'],
['住往注','主 — общая часть; слева 亻, 彳 или 氵.'],
['河何可','可 — общая часть; 氵 или 亻 слева.'],
['时诗寺','时 = 日 + 寸, 诗 = 讠 + 寺. Сравни правые части.'],
['站战','Общая часть 占; сравни 立 и 戈.'],
['做作','做 = 亻 + 故; 作 = 亻 + 乍.'],
['在再','Сравни структуру: 在 — место, 再 — снова.'],
['左右','Внизу 工 или 口.'],
['近进','辶 — общая часть; внутри 斤 или 井.'],
['认让','Слева 讠; справа 人 или 上.'],
['渴喝','曷 — общая часть; 氵 или 口 слева.'],
['找我','Сравни левую часть и пересекающиеся черты.'],
['牛午','У 牛 вертикальная черта выступает выше верхней горизонтальной.'],
['千干','Сравни верхнюю черту: наклонная или горизонтальная.'],
['明朋','Слева 日 или 月.'],
['林森','Два или три 木.'],
['部陪','咅 — общая часть; 阝 расположена с разных сторон.']
];
const manual=Object.fromEntries(Object.entries({
清:'⿰氵青',晴:'⿰日青',睛:'⿰目青',很:'⿰彳艮',跟:'⿰⻊艮',根:'⿰木艮',问:'⿵门口',休:'⿰亻木',妈:'⿰女马',吗:'⿰口马',他:'⿰亻也',她:'⿰女也',你:'⿰亻尔',们:'⿰亻门',好:'⿰女子',明:'⿰日月',朋:'⿰月月',林:'⿰木木',森:'⿱木林',抱:'⿰扌包',跑:'⿰⻊包',泡:'⿰氵包',饱:'⿰饣包',住:'⿰亻主',往:'⿰彳主',注:'⿰氵主',河:'⿰氵可',何:'⿰亻可',喝:'⿰口曷',渴:'⿰氵曷',认:'⿰讠人',让:'⿰讠上',近:'⿺辶斤',进:'⿺辶井',校:'⿰木交',想:'⿱相心',思:'⿱田心',忘:'⿱亡心',忙:'⿰忄亡',怕:'⿰忄白',吃:'⿰口乞',叫:'⿰口丩',听:'⿰口斤',唱:'⿰口昌',说:'⿰讠兑',读:'⿰讠卖',话:'⿰讠舌',词:'⿰讠司',记:'⿰讠己',姐:'⿰女且',妹:'⿰女未',姓:'⿰女生',洗:'⿰氵先',海:'⿰氵每',沙:'⿰氵少',油:'⿰氵由',洋:'⿰氵羊',湖:'⿰氵胡',游:'⿰氵斿',站:'⿰立占',战:'⿰占戈',作:'⿰亻乍',做:'⿰亻故',时:'⿰日寸',诗:'⿰讠寺',饭:'⿰饣反',馆:'⿰饣官',狗:'⿰犭句',猫:'⿰犭苗',校:'⿰木交',桌:'⿱卓木',椅:'⿰木奇',树:'⿰木对',桥:'⿰木乔',纸:'⿰纟氏',给:'⿰纟合',绿:'⿰纟录',红:'⿰纟工',级:'⿰纟及',脸:'⿰月佥',腿:'⿰月退',脚:'⿰月却',脑:'⿰月㐫',眼:'⿰目艮',睡:'⿰目垂',睛:'⿰目青',骑:'⿰马奇',姓:'⿰女生',种:'⿰禾中',秋:'⿰禾火',秒:'⿰禾少',和:'⿰禾口',甜:'⿰舌甘',忙:'⿰忄亡',快:'⿰忄夬',慢:'⿰忄曼',懂:'⿰忄董',情:'⿰忄青',请:'⿰讠青',体:'⿰亻本',间:'⿵门日',闻:'⿵门耳',精:'⿰米青',部:'⿰咅阝',陪:'⿰阝咅',站:'⿰立占',坐:'⿻从土',男:'⿱田力',看:'⿸龵目',雪:'⿱雨彐',字:'⿱宀子',家:'⿱宀豕',安:'⿱宀女',客:'⿱宀各',室:'⿱宀至',空:'⿱穴工',穿:'⿱穴牙',窗:'⿱穴囱',觉:'⿱𰃮见',学:'⿱𰃮子'
}).map(([c,decomposition])=>[c,{decomposition}]));
// Only unambiguous, directly displayed components; nested IDS are omitted.
const positions={'⿰':['слева','справа'],'⿱':['сверху','снизу'],'⿵':['рамка','внутри'],'⿴':['рамка','внутри'],'⿺':['снизу слева','внутри'],'⿸':['сверху слева','внутри'],'⿲':['слева','в центре','справа'],'⿳':['сверху','в центре','снизу']};
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
let ctx,data={};
const p=()=>ctx.state.progress;
function store(){const m=p().writingMemory||(p().writingMemory={});m.records||={};m.mode||='components';m.scope||='all';m.maxLesson=Number(m.maxLesson)||Math.min(20,Math.max(1,ctx.state.lessonId<=20?ctx.state.lessonId:4));return m;}
function pool(){
 const m=store(), map=new Map(), gloss=new Map();
 for(const w of [...(ctx.state.contextWords||[]),...(ctx.state.extraWords||[]),...ctx.state.lessons.flatMap(l=>l.words||[])])if(w.ru)gloss.set(w.hanzi,w);
 function add(w,source){if(!w?.hanzi)return;for(const c of [...w.hanzi])if(han.test(c)){const old=map.get(c);if(!old||(!old.word.ru&&w.ru)||(w.ru&&w.hanzi===c&&old.word.hanzi!==c))map.set(c,{c,word:w,source:old?.source||source});}}
 if(m.scope==='all'||m.scope==='base')for(const w of global.ChineseLabHSK3Base||[])add(gloss.get(w)||{hanzi:w},'HSK 1–3');
 if(m.scope==='all'||m.scope==='course')for(const l of ctx.state.lessons)if(l.id<=m.maxLesson)addLesson(l,'HSK 4');
 if(m.scope==='all'||m.scope==='personal'){for(const l of ctx.state.lessons)if(l.id===109)addLesson(l,'italki');for(const w of Object.values(p().saved||{}))add(w,'Мой словарь');}
 function addLesson(l,source){for(const w of l.words||[])add(w,source);}
 return [...map.values()];
}
function parts(c){const info=manual[c]||data[c];const a=[...(info?.decomposition||'')], pos=positions[a[0]];if(!pos||a.length!==pos.length+1||a.slice(1).some(x=>x==='？'||x==='𰃮'||/[⿰-⿻]/u.test(x)))return null;return {pieces:a.slice(1),pos};}
function group(c){return groups.find(([g])=>g.includes(c));}
function rank(x,mode){const r=store().records[x.c]?.[mode];return !r?1:(r.due<=Date.now()?0:2);}
const cues={'清':'Представь прозрачную воду сине-зелёного цвета.','情':'Сердце и чувства.','请':'Речь и вежливая просьба.','晴':'Солнце и ясное небо.','睛':'Глаз и знакомый звуковой компонент.','休':'Человек отдыхает у дерева.','明':'Солнце и луна — два источника света.','林':'Два дерева образуют рощу.','森':'Три дерева — густой лес.','好':'Женщина и ребёнок — образ для запоминания формы.','问':'Рот внутри ворот: кто-то задаёт вопрос.','间':'Солнце между створками ворот.','闻':'Ухо у ворот: прислушайся.','妈':'Женщина + лошадь как звуковая подсказка.','吗':'Рот + лошадь как звуковая подсказка.','忘':'Сердце и исчезновение: забыть.','安':'Женщина под крышей — образ спокойствия.','字':'Ребёнок под крышей — образ для запоминания знака.','男':'Поле и сила — мнемоника формы.','跑':'Нога и свёрток: бежишь с пакетом.','抱':'Рука и свёрток: обнять, держать.','泡':'Вода и свёрток: пузырьки.','饱':'Пища и свёрток: наесться досыта.','喝':'Рот — пить.','渴':'Вода — испытывать жажду.','看':'Рука над глазом: всматриваешься вдаль.'};
const names={'氵':'вода','忄':'сердце / чувства','讠':'речь','扌':'рука','亻':'человек','女':'женщина','木':'дерево','日':'солнце / день','月':'луна / месяц','口':'рот','目':'глаз','饣':'пища','宀':'крыша','辶':'движение','纟':'нить','犭':'животное','艹':'растения','心':'сердце','门':'ворота','⻊':'нога','禾':'злаки'};
function association(q){return cues[q.c]||q.pieces.map((c,i)=>names[c]?q.pos[i]+': '+names[c]:null).filter(Boolean).join('; ');}
function question(x,mode,variantIndex=0){
 const {c,word,source}=x, prompt={c,word,source};
 if(mode==='components'){const a=parts(c);if(!a)return null;const related=[...(group(c)?.[0]||'')].filter(k=>k!==c).map(k=>({c:k,p:parts(k)})).filter(k=>k.p);
 const wrong=[...new Set([...shuffle(related.flatMap(k=>k.p.pieces)),...shuffle(['亻','氵','忄','讠','扌','木','日','月','口','女','土','目','青','心','子','门','艮','马'])])].filter(k=>!a.pieces.includes(k)).slice(0,6);
 const q={...prompt,...a,options:shuffle([...a.pieces,...wrong]),picked:[],variant:'meaning'};
 const near=related.find(k=>k.p.pos.join()===a.pos.join()&&k.p.pieces.filter((v,i)=>v!==a.pieces[i]).length===1);
 const variants=['meaning','audio'];if(word.hanzi.length>1)variants.push('context');if(association(q))variants.push('association');if(near)variants.push('repair');
 q.variant=variants[variantIndex%variants.length];if(q.variant==='repair')q.decoy=near.c;
 return q;}
 if(mode==='similar'){const g=group(c);if(!g)return null;return {...prompt,options:shuffle([...g[0]]),hint:g[1]};}
 return prompt;
}
function start(){const m=store(), mode=m.mode;let candidates=pool().filter(x=>mode==='memory'||(mode==='components'?parts(x.c):group(x.c)));
// Random within priority bands; do not advance future reviews ahead of due ones.
 candidates=shuffle(candidates).sort((a,b)=>rank(a,mode)-rank(b,mode));
 const ready=candidates.filter(x=>rank(x,mode)<2);if(ready.length)candidates=ready;else candidates=[];
 const queue=candidates.slice(0,10).map((x,i)=>question(x,mode,i+(m.records[x.c]?.[mode]?.streak||0))).filter(Boolean);
 m.session={mode,queue,index:0,correct:0};ctx.save();render();}
const e=x=>ctx.esc(x??'');
const btn=(label,act,val='',on=false)=>'<button type="button" class="writing-choice'+(on?' is-on':'')+'" data-action="writing-memory-'+act+'" data-value="'+e(val)+'">'+e(label)+'</button>';
function tabs(m){return '<div class="writing-choices">'+[['components','Конструктор'],['similar','Похожие'],['memory','По памяти'],['copy','Прописи']].map(([k,v])=>btn(v,'mode',k,m.mode===k)).join('')+'</div>';}
function home(m){const a=pool(),n=a.filter(x=>m.mode==='components'?parts(x.c):m.mode==='similar'?group(x.c):true).length;return '<h3>Письменная память</h3><p>Выбери источник. Пройденные уроки можно указать вручную.</p><div class="writing-choices">'+[['all','Все изученные'],['base','HSK 1–3'],['course','HSK 4'],['personal','italki / словарь']].map(([k,v])=>btn(v,'scope',k,m.scope===k)).join('')+'</div><p>HSK 4: уроки 1–'+m.maxLesson+' '+btn('−','lesson',-1)+btn('+','lesson',1)+'</p><p>Доступно в этом режиме: '+n+' знаков из '+a.length+'.</p>'+btn('Начать · 10 заданий','start');}
function prompt(q,mode){const word=q.word||{},mask=[...(word.hanzi||q.c)].map(c=>c===q.c?'□':c).join('');if(mode==='components'){
 const v=q.variant||'meaning', meaning=e(word.ru||'Прослушай слово'), py=e(word.pinyin||'');
 const listen=btn('Прослушать','speak');
 const target=word.hanzi?.length>1?'<div class="writing-large-word">'+e(mask)+'</div>':'';
 if(v==='audio')return '<h3>Собери на слух</h3>'+target+listen;
 if(v==='association')return '<h3>Собери по ассоциации</h3><p>'+e(association(q))+'</p><p>'+meaning+'</p>'+target+listen;
 if(v==='repair'&&q.decoy)return '<h3>Исправь знак</h3><div class="writing-large-word">'+e(q.decoy)+'</div><p>'+meaning+' · '+py+'</p>'+target+listen;
 return '<h3>'+(v==='context'?'Восстанови знак в слове':'Вспомни форму')+'</h3><p>'+meaning+' · '+py+'</p>'+target+listen;
 }return '<p>'+e(word.ru||'Прослушай слово')+' · '+e(word.pinyin||'')+'</p><div class="writing-large-word">'+e(mask)+'</div>'+btn('Прослушать','speak');}
function render(){if(!ctx||ctx.state.mode!=='writing')return;const m=store(),s=m.session;let body='';
 if(!s||s.mode!==m.mode)body=home(m);
 else if(s.index>=s.queue.length)body=s.queue.length?'<h3>Раунд завершён</h3><p>Без ошибки: '+s.correct+' / '+s.queue.length+'</p>'+btn('Новый раунд','start')+btn('Настройки','exit'):'<h3>На сегодня всё</h3><p>Нет доступных заданий к повторению.</p>'+btn('Настройки','exit');
 else{const q=s.queue[s.index],done=q.result!==undefined;body='<p>'+e(q.source)+' · '+(s.index+1)+' / '+s.queue.length+'</p>'+prompt(q,s.mode);
 if(s.mode==='components'){body+='<div class="writing-choices">'+q.pos.map((v,i)=>'<div style="text-align:center;min-width:72px"><small>'+e(v)+'</small><div class="writing-large-word" style="font-size:36px">'+e(q.picked[i]??'□')+'</div></div>').join('')+'</div>';if(!done)body+='<div class="writing-choices">'+q.options.map((x,i)=>btn(x,'pick',i,q.used?.includes(i))).join('')+'</div>'+btn('Очистить','clear')+btn('Проверить','check');}
 if(s.mode==='similar'&&!done)body+='<div class="writing-choices">'+q.options.map(x=>btn(x,'similar',x)).join('')+'</div>';
 if(s.mode==='memory'&&!done)body+='<p>Напиши знак на бумаге, не глядя на образец. Затем сравни.</p>'+(!q.reveal?btn('Показать ответ','reveal'):'<div class="writing-large-word">'+e(q.c)+'</div>'+btn('Написала верно','rate',1)+btn('Ошибка / не вспомнила','rate',0));
 if(done)body+='<div class="writing-feedback">'+(q.result?(q.help?'Верно с подсказкой':'Верно'):'Повтори')+' · '+e(q.c)+(q.pieces?' = '+e(q.pieces.join(' + ')):'')+'</div>'+(q.hint?'<p>'+e(q.hint)+'</p>':'')+(s.mode==='components'&&association(q)?'<p>Подсказка для памяти (не этимология): '+e(association(q))+'</p>':'')+btn('Дальше','next');
 else if(s.mode!=='memory')body+=(s.mode==='components'?btn('Ассоциация / подсказка','hint')+(q.help?'<p>'+e(association(q)||'Посмотри на расположение частей.')+'</p>':''):'')+btn('Не знаю','skip');
 body+=btn('Выйти из раунда','exit');
 }
 document.getElementById('game-panel').innerHTML='<div class="writing-root">'+tabs(m)+body+'</div>';
}
function grade(q,ok){const m=store(),s=m.session;if(q.result!==undefined)return;q.result=ok;s.correct+=Number(ok&&!q.help);const r=(m.records[q.c]||={}),old=r[s.mode]||{},streak=ok&&!q.help?(old.streak||0)+1:0;r[s.mode]={streak,due:Date.now()+day*(ok&&!q.help?[1,3,7,14,30][Math.min(streak-1,4)]:0),last:Date.now(),errors:(old.errors||0)+Number(!ok)};}
function action(a,b){const m=store(),s=m.session,q=s?.queue[s.index],v=b.dataset.value;
 if(a==='mode'){m.mode=v;ctx.save();return;}
 if(a==='scope'){m.scope=v;delete m.session;}
 else if(a==='lesson'){m.maxLesson=Math.max(1,Math.min(20,m.maxLesson+Number(v)));delete m.session;}
 else if(a==='start'){start();return;}
 else if(a==='exit'){delete m.session;}
 else if(q){
 if(a==='speak'){ctx.speech(q.word.hanzi||q.c);return;}
 if(a==='next'&&q.result!==undefined)s.index++;
 else if(q.result===undefined){
 if(a==='pick'){q.used||=[];const i=Number(v);if(!q.used.includes(i)&&q.picked.length<q.pieces.length){q.used.push(i);q.picked.push(q.options[i]);}}
 if(a==='clear'){q.picked=[];q.used=[];}
 if(a==='check'&&q.picked.length===q.pieces.length)grade(q,q.picked.every((x,i)=>x===q.pieces[i]));
 if(a==='similar')grade(q,v===q.c);
 if(a==='hint')q.help=true;
 if(a==='skip')grade(q,false);
 if(a==='reveal')q.reveal=true;
 if(a==='rate'&&q.reveal)grade(q,v==='1');
 }}
 ctx.save();render();}
global.ChineseLabWritingMemory={mount(c,d){ctx=c;data=d||{};render();},action,mode(c){ctx=c;return store().mode;},tabs(c){ctx=c;return tabs(store());}};
})(window);
