/* Writing memory — independent character review, using existing course data. */
(function(global){
'use strict';
const tr=(key,params)=>global.ChineseLabI18n.t(key,params);
const day=86400000, han=/^[\u3400-\u9fff]$/u;
const groups=[
['请情清晴睛精',tr('writingMemory.1')],
['很跟根',tr('writingMemory.2')],
['问间闻',tr('writingMemory.3')],
['休体',tr('writingMemory.4')],
['买卖',tr('writingMemory.5')],
['未末',tr('writingMemory.6')],
['土士',tr('writingMemory.7')],
['人入八',tr('writingMemory.8')],
['日目白',tr('writingMemory.9')],
['己已巳',tr('writingMemory.10')],
['大太犬',tr('writingMemory.11')],
['王主玉',tr('writingMemory.12')],
['他她它',tr('writingMemory.13')],
['妈吗马',tr('writingMemory.14')],
['抱跑泡饱',tr('writingMemory.15')],
['住往注',tr('writingMemory.16')],
['河何可',tr('writingMemory.17')],
['时诗寺',tr('writingMemory.18')],
['站战',tr('writingMemory.19')],
['做作','做 = 亻 + 故; 作 = 亻 + 乍.'],
['在再',tr('writingMemory.20')],
['左右',tr('writingMemory.21')],
['近进',tr('writingMemory.22')],
['认让',tr('writingMemory.23')],
['渴喝',tr('writingMemory.24')],
['找我',tr('writingMemory.25')],
['牛午',tr('writingMemory.26')],
['千干',tr('writingMemory.27')],
['明朋',tr('writingMemory.28')],
['林森',tr('writingMemory.29')],
['部陪',tr('writingMemory.30')]
];
const manual=Object.fromEntries(Object.entries({
清:'⿰氵青',晴:'⿰日青',睛:'⿰目青',很:'⿰彳艮',跟:'⿰⻊艮',根:'⿰木艮',问:'⿵门口',休:'⿰亻木',妈:'⿰女马',吗:'⿰口马',他:'⿰亻也',她:'⿰女也',你:'⿰亻尔',们:'⿰亻门',好:'⿰女子',明:'⿰日月',朋:'⿰月月',林:'⿰木木',森:'⿱木林',抱:'⿰扌包',跑:'⿰⻊包',泡:'⿰氵包',饱:'⿰饣包',住:'⿰亻主',往:'⿰彳主',注:'⿰氵主',河:'⿰氵可',何:'⿰亻可',喝:'⿰口曷',渴:'⿰氵曷',认:'⿰讠人',让:'⿰讠上',近:'⿺辶斤',进:'⿺辶井',校:'⿰木交',想:'⿱相心',思:'⿱田心',忘:'⿱亡心',忙:'⿰忄亡',怕:'⿰忄白',吃:'⿰口乞',叫:'⿰口丩',听:'⿰口斤',唱:'⿰口昌',说:'⿰讠兑',读:'⿰讠卖',话:'⿰讠舌',词:'⿰讠司',记:'⿰讠己',姐:'⿰女且',妹:'⿰女未',姓:'⿰女生',洗:'⿰氵先',海:'⿰氵每',沙:'⿰氵少',油:'⿰氵由',洋:'⿰氵羊',湖:'⿰氵胡',游:'⿰氵斿',站:'⿰立占',战:'⿰占戈',作:'⿰亻乍',做:'⿰亻故',时:'⿰日寸',诗:'⿰讠寺',饭:'⿰饣反',馆:'⿰饣官',狗:'⿰犭句',猫:'⿰犭苗',校:'⿰木交',桌:'⿱卓木',椅:'⿰木奇',树:'⿰木对',桥:'⿰木乔',纸:'⿰纟氏',给:'⿰纟合',绿:'⿰纟录',红:'⿰纟工',级:'⿰纟及',脸:'⿰月佥',腿:'⿰月退',脚:'⿰月却',脑:'⿰月㐫',眼:'⿰目艮',睡:'⿰目垂',睛:'⿰目青',骑:'⿰马奇',姓:'⿰女生',种:'⿰禾中',秋:'⿰禾火',秒:'⿰禾少',和:'⿰禾口',甜:'⿰舌甘',忙:'⿰忄亡',快:'⿰忄夬',慢:'⿰忄曼',懂:'⿰忄董',情:'⿰忄青',请:'⿰讠青',体:'⿰亻本',间:'⿵门日',闻:'⿵门耳',精:'⿰米青',部:'⿰咅阝',陪:'⿰阝咅',站:'⿰立占',坐:'⿻从土',男:'⿱田力',看:'⿸龵目',雪:'⿱雨彐',字:'⿱宀子',家:'⿱宀豕',安:'⿱宀女',客:'⿱宀各',室:'⿱宀至',空:'⿱穴工',穿:'⿱穴牙',窗:'⿱穴囱',觉:'⿱𰃮见',学:'⿱𰃮子'
}).map(([c,decomposition])=>[c,{decomposition}]));
// Only unambiguous, directly displayed components; nested IDS are omitted.
const positions={'⿰':[tr('writingMemory.31'),tr('writingMemory.32')],'⿱':[tr('writingMemory.33'),tr('writingMemory.34')],'⿵':[tr('writingMemory.35'),tr('writingMemory.36')],'⿴':[tr('writingMemory.37'),tr('writingMemory.38')],'⿺':[tr('writingMemory.39'),tr('writingMemory.40')],'⿸':[tr('writingMemory.41'),tr('writingMemory.42')],'⿲':[tr('writingMemory.43'),tr('writingMemory.44'),tr('writingMemory.45')],'⿳':[tr('writingMemory.46'),tr('writingMemory.47'),tr('writingMemory.48')]};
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
 if(m.scope==='all'||m.scope==='personal'){for(const l of ctx.state.lessons)if(l.id===109)addLesson(l,'italki');for(const w of Object.values(p().saved||{}))add(w,tr('writingMemory.49'));}
 function addLesson(l,source){for(const w of l.words||[])add(w,source);}
 return [...map.values()];
}
function parts(c){const info=manual[c]||data[c];const a=[...(info?.decomposition||'')], pos=positions[a[0]];if(!pos||a.length!==pos.length+1||a.slice(1).some(x=>x==='？'||x==='𰃮'||/[⿰-⿻]/u.test(x)))return null;return {pieces:a.slice(1),pos};}
function group(c){return groups.find(([g])=>g.includes(c));}
function rank(x,mode){const r=store().records[x.c]?.[mode];return !r?1:(r.due<=Date.now()?0:2);}
const cues={'清':tr('writingMemory.50'),'情':tr('writingMemory.51'),'请':tr('writingMemory.52'),'晴':tr('writingMemory.53'),'睛':tr('writingMemory.54'),'休':tr('writingMemory.55'),'明':tr('writingMemory.56'),'林':tr('writingMemory.57'),'森':tr('writingMemory.58'),'好':tr('writingMemory.59'),'问':tr('writingMemory.60'),'间':tr('writingMemory.61'),'闻':tr('writingMemory.62'),'妈':tr('writingMemory.63'),'吗':tr('writingMemory.64'),'忘':tr('writingMemory.65'),'安':tr('writingMemory.66'),'字':tr('writingMemory.67'),'男':tr('writingMemory.68'),'跑':tr('writingMemory.69'),'抱':tr('writingMemory.70'),'泡':tr('writingMemory.71'),'饱':tr('writingMemory.72'),'喝':tr('writingMemory.73'),'渴':tr('writingMemory.74'),'看':tr('writingMemory.75')};
const names={'氵':tr('writingMemory.76'),'忄':tr('writingMemory.77'),'讠':tr('writingMemory.78'),'扌':tr('writingMemory.79'),'亻':tr('writingMemory.80'),'女':tr('writingMemory.81'),'木':tr('writingMemory.82'),'日':tr('writingMemory.83'),'月':tr('writingMemory.84'),'口':tr('writingMemory.85'),'目':tr('writingMemory.86'),'饣':tr('writingMemory.87'),'宀':tr('writingMemory.88'),'辶':tr('writingMemory.89'),'纟':tr('writingMemory.90'),'犭':tr('writingMemory.91'),'艹':tr('writingMemory.92'),'心':tr('writingMemory.93'),'门':tr('writingMemory.94'),'⻊':tr('writingMemory.95'),'禾':tr('writingMemory.96')};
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
function tabs(m){return '<div class="writing-choices">'+[['components',tr('writingMemory.97')],['similar',tr('writingMemory.98')],['memory',tr('writingMemory.99')],['copy',tr('writingMemory.100')]].map(([k,v])=>btn(v,'mode',k,m.mode===k)).join('')+'</div>';}
function home(m){const a=pool(),n=a.filter(x=>m.mode==='components'?parts(x.c):m.mode==='similar'?group(x.c):true).length;return '<h3>'+tr('writingMemory.101')+'</h3><p>'+tr('writingMemory.102')+'</p><div class="writing-choices">'+[['all',tr('writingMemory.103')],['base','HSK 1–3'],['course','HSK 4'],['personal',tr('writingMemory.104')]].map(([k,v])=>btn(v,'scope',k,m.scope===k)).join('')+'</div><p>HSK 4: '+tr('writingMemory.105')+''+m.maxLesson+' '+btn('−','lesson',-1)+btn('+','lesson',1)+'</p><p>'+tr('writingMemory.106')+''+n+tr('writingMemory.107')+a.length+'.</p>'+btn(tr('writingMemory.108'),'start');}
function prompt(q,mode){const word=q.word||{},mask=[...(word.hanzi||q.c)].map(c=>c===q.c?'□':c).join('');if(mode==='components'){
 const v=q.variant||'meaning', meaning=e(word.ru||tr('writingMemory.109')), py=e(word.pinyin||'');
 const listen=btn(tr('writingMemory.110'),'speak');
 const target=word.hanzi?.length>1?'<div class="writing-large-word">'+e(mask)+'</div>':'';
 if(v==='audio')return '<h3>'+tr('writingMemory.111')+'</h3>'+target+listen;
 if(v==='association')return '<h3>'+tr('writingMemory.112')+'</h3><p>'+e(association(q))+'</p><p>'+meaning+'</p>'+target+listen;
 if(v==='repair'&&q.decoy)return '<h3>'+tr('writingMemory.113')+'</h3><div class="writing-large-word">'+e(q.decoy)+'</div><p>'+meaning+' · '+py+'</p>'+target+listen;
 return '<h3>'+(v==='context'?tr('writingMemory.114'):tr('writingMemory.115'))+'</h3><p>'+meaning+' · '+py+'</p>'+target+listen;
 }return '<p>'+e(word.ru||tr('writingMemory.116'))+' · '+e(word.pinyin||'')+'</p><div class="writing-large-word">'+e(mask)+'</div>'+btn(tr('writingMemory.117'),'speak');}
function render(){if(!ctx||ctx.state.mode!=='writing')return;const m=store(),s=m.session;let body='';
 if(!s||s.mode!==m.mode)body=home(m);
 else if(s.index>=s.queue.length)body=s.queue.length?'<h3>'+tr('writingMemory.118')+'</h3><p>'+tr('writingMemory.119')+''+s.correct+' / '+s.queue.length+'</p>'+btn(tr('writingMemory.120'),'start')+btn(tr('writingMemory.121'),'exit'):'<h3>'+tr('writingMemory.122')+'</h3><p>'+tr('writingMemory.123')+'</p>'+btn(tr('writingMemory.124'),'exit');
 else{const q=s.queue[s.index],done=q.result!==undefined;body='<p>'+e(q.source)+' · '+(s.index+1)+' / '+s.queue.length+'</p>'+prompt(q,s.mode);
 if(s.mode==='components'){body+='<div class="writing-choices">'+q.pos.map((v,i)=>'<div style="text-align:center;min-width:72px"><small>'+e(v)+'</small><div class="writing-large-word" style="font-size:36px">'+e(q.picked[i]??'□')+'</div></div>').join('')+'</div>';if(!done)body+='<div class="writing-choices">'+q.options.map((x,i)=>btn(x,'pick',i,q.used?.includes(i))).join('')+'</div>'+btn(tr('writingMemory.125'),'clear')+btn(tr('writingMemory.126'),'check');}
 if(s.mode==='similar'&&!done)body+='<div class="writing-choices">'+q.options.map(x=>btn(x,'similar',x)).join('')+'</div>';
 if(s.mode==='memory'&&!done)body+='<p>'+tr('writingMemory.127')+'</p>'+(!q.reveal?btn(tr('writingMemory.128'),'reveal'):'<div class="writing-large-word">'+e(q.c)+'</div>'+btn(tr('writingMemory.129'),'rate',1)+btn(tr('writingMemory.130'),'rate',0));
 if(done)body+='<div class="writing-feedback">'+(q.result?(q.help?tr('writingMemory.131'):tr('writingMemory.132')):tr('writingMemory.133'))+' · '+e(q.c)+(q.pieces?' = '+e(q.pieces.join(' + ')):'')+'</div>'+(q.hint?'<p>'+e(q.hint)+'</p>':'')+(s.mode==='components'&&association(q)?'<p>'+tr('writingMemory.134')+''+e(association(q))+'</p>':'')+btn(tr('writingMemory.135'),'next');
 else if(s.mode!=='memory')body+=(s.mode==='components'?btn(tr('writingMemory.136'),'hint')+(q.help?'<p>'+e(association(q)||tr('writingMemory.137'))+'</p>':''):'')+btn(tr('writingMemory.138'),'skip');
 body+=btn(tr('writingMemory.139'),'exit');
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
