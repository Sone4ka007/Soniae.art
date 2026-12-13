(function adventureModule(global) {
  'use strict';
  const modes=['rogue','recall','synonyms','restoreStory','conversation'];
  const norm=s=>String(s||'').toLowerCase().trim().replace(/u:|v/g,'ü').normalize('NFD').replace(/\u0300|\u0301|\u0304|\u030c/g,'').normalize('NFC').replace(/[\s1-5'’·，。！？、,.!?-]/g,'');
  const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  const unique=a=>[...new Set(a)];
  const synonyms=[
    {text:'我想知道我的___会是什么样子。',ru:'Хочу знать, каким будет моё будущее.',answer:['未来','将来'],opts:['未来','将来','以后'],why:'未来 и 将来 могут обозначать будущее; 以后 чаще обозначает время после некоторого момента.'},
    {text:'下课___，我们一起去吃饭吧。',ru:'После урока пойдём поедим.',answer:['以后'],opts:['未来','将来','以后'],why:'以后 после события: 下课以后. 将来 и 未来 не присоединяются так к 下课.'},
    {text:'___，您好！',ru:'Здравствуйте! Так обращаются и к преподавателю, и к профессору.',answer:['老师','教授'],opts:['教师','老师','教授'],why:'老师 и 教授 оба годятся как обращение. 教师 называет профессию, так к человеку не обращаются.'},
    {text:'王___在大学教书。',ru:'Ван преподаёт в университете.',answer:['教授','老师'],opts:['教师','老师','教授'],why:'И 教授, и 老师 естественно звучат про человека, который преподаёт в университете. 教师 — название профессии, не часть имени.'},
    {text:'请你___一下这位画家。',ru:'Пожалуйста, представь этого художника.',answer:['介绍'],opts:['介绍','简介','建议'],why:'介绍 — глагол «представлять»; 简介 обычно краткое описание, 建议 — совет.'},
    {text:'请先看看这位画家的___。',ru:'Сначала прочитай краткую биографию художника.',answer:['简介','介绍'],opts:['简介','介绍','建议'],why:'简介 означает краткое описание; 介绍 как существительное тоже возможно, хотя не обязательно краткое.'},
    {text:'这间房子的主人是___。',ru:'Хозяин этой квартиры — арендодатель.',answer:['房东'],opts:['房客','房东','租房子的人'],why:'房东 сдаёт жильё, 房客 и 租房子的人 его снимают.'},
    {text:'这位___每个月都付房租。',ru:'Этот квартиросъёмщик каждый месяц платит аренду.',answer:['房客','租房子的人'],opts:['房东','房客','租房子的人'],why:'Оба выражения обозначают арендатора, 房客 короче.'}
  ];
  const stories=[
    {title:'Кошка в новой квартире',intro:'小林最近搬家了。',lines:[
      ['她找到了一个新地方，但是___不喜欢动物。','房东','Она нашла новое жильё, но хозяин не любит животных.'],
      ['她在路上看见了一只___。','流浪猫','На улице она увидела бездомную кошку.'],
      ['她想___这只猫。','收养','Она хочет приютить эту кошку.'],
      ['朋友给了她一个___：先跟房东说一说。','建议','Друг дал совет: сначала поговорить с хозяином.'],
      ['最后，房东同意她___。','养宠物','В итоге хозяин разрешил ей держать питомцев.']]},
    {title:'Новая жизнь художницы',intro:'小雨很喜欢画画。',lines:[
      ['她想___，不想再去公司了。','辞职','Она хочет уволиться и больше не ходить в офис.'],
      ['她___想成为一名画家。','将来','В будущем она хочет стать художницей.'],
      ['她的朋友是一位___，常常给她建议。','画家','Её друг — художник и часто даёт ей советы.'],
      ['她准备在柏林办一个___。','画展','Она собирается провести выставку в Берлине.'],
      ['如果她能把画___，就可以继续画画。','卖出去','Если она сможет продать картины, то продолжит рисовать.']]},
    {title:'Занятие китайским',intro:'今天我们有一节中文课。',lines:[
      ['我的___很有意思，我很喜欢跟她聊天。','老师','Мой преподаватель интересный человек, люблю с ней общаться.'],
      ['今天的___是我们以后的生活。','话题','Тема сегодня — наша будущая жизнь.'],
      ['我们还谈到了对不同国家的___。','刻板印象','Мы также поговорили о стереотипах о разных странах.'],
      ['我告诉她，我已经___了HSK三级考试。','通过','Я сказала, что уже сдала HSK 3.'],
      ['她说，我可以在___多听中文。','空闲时间','Она сказала, что в свободное время можно больше слушать китайский.']]}
  ];
  const dialogs=[
    {title:'Снять квартиру',goal:'Узнай, можно ли жить с кошкой.',turns:[
      ['你好！你想租这间房子吗？','Скажи, что хочешь снять квартиру.',['我想租这间房子。','我想租房子。','我想租这套房子。'],'房客',['我想租这间房子。','我想辞职。','我想办画展。']],
      ['你有什么问题吗？','Спроси, можно ли держать питомца.',['这里可以养宠物吗？','我可以养宠物吗？','可以养宠物吗？','这里能养宠物吗？'],'养宠物',['这里可以养宠物吗？','你通过考试了吗？','你是教授吗？']],
      ['可以。你想养什么？','Скажи, что хочешь приютить бездомную кошку.',['我想收养一只流浪猫。','我想收养流浪猫。'],'收养',['我想收养一只流浪猫。','我想搬到农村。','我想打乒乓球。']]
    ]},
    {title:'Разговор с преподавателем',goal:'Расскажи о своих планах.',turns:[
      ['你现在做什么工作？','Скажи, что работаешь онлайн.',['我在网上工作。','我现在在网上工作。'],'在网上工作',['我在网上工作。','我住在农村。','我是教授。']],
      ['你将来想做什么？','Скажи, что в будущем хочешь стать художницей.',['我将来想当画家。','我将来想成为画家。','我想成为画家。','以后我想当画家。','将来我想当画家。','我以后想当画家。'],'画家',['我将来想当画家。','我想收养一只猫。','我通过了考试。']],
      ['你空闲的时候喜欢做什么？','Скажи, что любишь играть в настольный теннис.',['我喜欢打乒乓球。','我空闲的时候喜欢打乒乓球。','我空闲时间喜欢打乒乓球。'],'打乒乓球',['我喜欢打乒乓球。','我喜欢辞职。','我喜欢搬家。']]
    ]}
  ];
  const bank=l=>[...new Map((l.words||[]).filter(w=>w.hanzi&&w.ru).map(w=>[w.hanzi,w])).values()];
  const ordered=(l,p)=>bank(l).map(w=>({w,score:Math.random()*2+Math.min(5,p.weak?.[w.hanzi]||0)+(p.srs?.[w.hanzi]?.due<=Date.now()?2:0)})).sort((a,b)=>b.score-a.score).map(x=>x.w.hanzi);
  function init(l,mode,p){
    const deck=ordered(l,p);
    const g={adventure:1,mode,deck,index:0,correct:0,mistakes:{},hint:0,result:null,done:false,round:0,hp:100,enemyHp:60,enemy:0,relic:'',chooseRelic:false,turn:0,options:[],story:0,dialog:0};
    if(mode==='synonyms')g.deck=shuffle(synonyms.map((_,i)=>i));
    if(mode==='restoreStory'){g.story=Math.floor(Math.random()*stories.length);g.deck=stories[g.story].lines.map((_,i)=>i);}
    if(mode==='conversation'){g.dialog=Math.floor(Math.random()*dialogs.length);g.deck=dialogs[g.dialog].turns.map((_,i)=>i);}
    if(mode==='rogue'&&!deck.length)g.done=true;
    prepare(g,l);return g;
  }
  function current(g,l){
    const id=g.deck[g.index];
    const by=new Map(bank(l).map(w=>[w.hanzi,w]));
    if(g.mode==='synonyms'){const q=synonyms[id];return q&&{...q,kind:'synonym',word:q.answer[0],choices:q.opts,answer:q.answer,why:q.why};}
    if(g.mode==='restoreStory'){const q=stories[g.story].lines[id];if(!q)return;const [text,word,ru]=q;const accepted=[word];if(word==='将来')accepted.push('以后','未来');if(word==='老师')accepted.push('教师');return {kind:'story',text,word,ru,answer:accepted,choices:[]};}
    if(g.mode==='conversation'){const q=dialogs[g.dialog].turns[id];if(!q)return;const [text,ru,answer,word,choices]=q;return {kind:'dialog',text,ru,answer,word,choices};}
    const w=by.get(id);if(!w)return;
    const kind=g.mode==='recall'?'recall':g.turn%4===2?'audio':g.turn%4===3?'recall':'translate';
    return {kind,word:w.hanzi,text:w.hanzi,ru:w.ru,pinyin:w.pinyin,answer:[w.hanzi],choices:[]};
  }
  function prepare(g,l){
    g.hint=0;g.result=null;const q=current(g,l);
    if(!q){g.done=true;return;}
    if(q.kind==='translate'||q.kind==='audio'){
      const list=bank(l).filter(w=>w.hanzi!==q.word&&w.ru!==q.ru);g.options=shuffle([q.ru,...unique(shuffle(list).map(w=>w.ru)).slice(0,3)]);
    }else if(q.choices.length){g.options=shuffle(q.choices);}
    else if(q.kind==='story'){const excluded=new Set(q.answer);g.options=shuffle([q.word,...shuffle(bank(l).map(w=>w.hanzi).filter(w=>!excluded.has(w))).slice(0,3)]);}
    else g.options=[];
  }
  function speakPrompt(g,l,api){const q=current(g,l);if(!q||g.done||g.chooseRelic||g.result)return;if(q.kind==='audio')api.speech(q.word,true);else if(['translate','dialog'].includes(q.kind))api.speech(q.text,false);}
  function evaluate(g,l,value){
    const q=current(g,l);if(!q||g.result||!String(value||'').trim())return null;
    const v=norm(value);let ok;
    if(q.kind==='translate'||q.kind==='audio')ok=value===q.ru;
    else if(q.kind==='recall')ok=v===norm(q.word)||!!q.pinyin&&v===norm(q.pinyin);
    else ok=q.answer.some(a=>norm(a)===v);
    return {ok,word:q.word,answer:q.kind==='translate'||q.kind==='audio'?q.ru:q.answer.join(' / '),value:String(value),hint:g.hint,why:q.why||''};
  }
  function advance(g,l){
    if(!g.result)return;
    const r=g.result;
    if(g.mode==='rogue'){
      if(r.ok){g.enemyHp=Math.max(0,g.enemyHp-(g.hint?10:g.relic==='sword'?30:20));}
      else {g.hp=Math.max(0,g.hp-(g.relic==='shield'?10:20));}
      if(!r.ok||r.hint)g.deck.splice(Math.min(g.deck.length,g.index+3),0,r.word);
      if(g.hp<=0){g.done=true;return;}
      if(g.enemyHp===0){g.enemy++;if(g.enemy>=3){g.done=true;return;}g.chooseRelic=true;g.enemyHp=60+g.enemy*20;}
    }else if(!r.ok||r.hint){
      // A missed item is presented again after the initial pass, at most twice.
      const k=String(g.deck[g.index]);if((g.mistakes[k]||0)<3)g.deck.push(g.deck[g.index]);
    }
    g.index++;g.turn++;
    if(g.mode==='rogue'&&g.index>=g.deck.length)g.deck.push(...shuffle(bank(l).map(w=>w.hanzi)));
    if(g.index>=g.deck.length){g.done=true;return;}prepare(g,l);
  }
  const title={rogue:'Словесный рогалик',recall:'Вспомни без подсказки',synonyms:'Ловушка синонимов',restoreStory:'Восстанови историю',conversation:'Разговорный симулятор'};
  function render(g,l,a){
    const e=a.esc;
    const button=(act,label,value='',cls='')=>`<button type="button" class="action-btn ${cls}" data-action="adventure-${act}" data-value="${e(value)}">${e(label)}</button>`;
    const say=(zh,label='Послушать')=>`<button type="button" class="quest-reveal" data-speak="${e(zh)}">◖)) ${e(label)}</button>`;
    const bar=(n,max)=>`<div class="progress-track"><div style="width:${Math.max(0,Math.min(100,n/max*100))}%"></div></div>`;
    let out=a.header(title[g.mode],g.mode==='rogue'?'Три противника. Слова с ошибками возвращаются в следующих ходах.':'Вспоминай слово самостоятельно; подсказки доступны по запросу.','ИГРЫ / ПРАКТИКА');
    if(g.done)return out+`<div class="complete"><div class="mega">${g.mode==='rogue'?(g.hp>0?'胜利':'加油'):'完成'}</div><h4>${g.mode==='rogue'?(g.hp>0?'Подземелье пройдено':'Попытка закончилась'):'Раунд завершён'}</h4><p>Верных ответов: ${g.correct} · Ошибок и ответов с подсказкой: ${Object.values(g.mistakes).reduce((x,y)=>x+y,0)}</p>${button('restart','НОВАЯ ИГРА')}</div>`;
    if(g.mode==='rogue'){
      const enemyNames=['Каменный страж','Чернильный дух','Хранитель слов'];
      out+=`<div class="adv-battle"><div><b>Ты · ${g.hp}/100 HP</b>${bar(g.hp,100)}<svg viewBox="0 0 100 80" aria-hidden="true"><g fill="currentColor"><rect x="37" y="12" width="25" height="23"/><rect x="31" y="36" width="37" height="25"/><rect x="35" y="62" width="10" height="15"/><rect x="54" y="62" width="10" height="15"/><path d="M66 45L91 12L96 16L74 50Z"/></g><path stroke="var(--white,#fff)" stroke-width="3" d="M43 22h3m8 0h3"/></svg></div><div><b>${enemyNames[g.enemy]} · ${g.enemyHp} HP</b>${bar(g.enemyHp,60+g.enemy*20)}<svg viewBox="0 0 100 80" aria-hidden="true"><g fill="currentColor"><path d="M20 70V21H30V8H43V21H58V8H71V21H81V70Z"/><rect x="13" y="44" width="12" height="20"/><rect x="77" y="44" width="12" height="20"/></g><path stroke="var(--white,#fff)" stroke-width="5" d="M34 36h9m15 0h9M42 54h17"/></svg></div></div><p class="audio-note">Бой ${g.enemy+1}/3 · ${g.relic?({'sword':'Меч: +10 к атаке','shield':'Щит: меньше урона','heal':'Лечение: +40 HP'}[g.relic]||''):'Без артефакта'}</p>`;
      if(g.chooseRelic)return out+`<div class="feedback"><h4>Выбери награду за победу</h4><div class="adv-actions">${button('relic','Меч · +10 урона','sword')}${button('relic','Щит · защита','shield')}${button('relic','Зелье · +40 HP','heal')}</div></div>`;
    }else out+=`<p class="audio-note">Задание ${g.index+1} из ${g.deck.length} · Верно: ${g.correct}</p>${bar(g.index,g.deck.length)}`;
    const q=current(g,l);if(!q)return out;
    if(g.mode==='restoreStory'){
      const st=stories[g.story];out+=`<h4>${e(st.title)}</h4><p>${e(st.intro)} ${say(st.intro)}</p>`+st.lines.slice(0,Math.min(g.deck[g.index],st.lines.length)).map(([t,w])=>`<p class="adv-context" lang="zh-CN">${e(t.replace('___',w))}</p>`).join('');
    }
    if(g.mode==='conversation'){const d=dialogs[g.dialog];out+=`<h4>${e(d.title)}</h4><p>${e(d.goal)}</p>`+d.turns.slice(0,g.deck[g.index]).map(t=>`<p class="adv-context">${e(t[0])}<br>${e(t[2][0])}</p>`).join('');}
    let prompt=q.kind==='recall'?q.ru:q.kind==='audio'?'Что ты услышала?':q.text;
    out+=`<div class="adv-prompt"><div class="${q.kind==='recall'||q.kind==='audio'?'adv-russian':'adv-chinese'}">${e(prompt)}</div>${q.kind==='audio'?say(q.word,'Слушать слово'):['translate','dialog'].includes(q.kind)?say(q.text):''}${q.kind==='dialog'?`<p>${e(q.ru)}</p>`:''}${(q.kind==='story'&&g.hint||q.kind==='synonym')?`<p>${e(q.ru)}</p>`:''}</div>`;
    if(g.result){const r=g.result;const full=q.kind==='story'||q.kind==='synonym'?q.text.replace('___',q.answer[0]):q.kind==='dialog'?q.answer[0]:q.word;return out+`<div class="feedback ${r.ok?'':'is-error'}"><b>${r.ok?(r.hint?'Верно с подсказкой':'Верно'):'Нужно повторить'}</b><p>${e(r.answer)}</p>${q.kind==='audio'?`<p class="adv-chinese">${e(q.word)}</p>`:''}${q.pinyin?`<p>${e(q.pinyin)}</p>`:''}${q.ru?`<p>${e(q.ru)}</p>`:''}${r.why?`<p>${e(r.why)}</p>`:''}${say(full,'Послушать ответ')}${button('next','ДАЛЬШЕ →')}</div>`;}
    const typed=['recall','story','dialog'].includes(q.kind);
    if(typed)out+=`<form class="adv-form"><label for="adv-answer">${q.kind==='recall'?'Введи иероглифы или пиньинь':'Введи ответ по-китайски'}</label><input id="adv-answer" autocomplete="off" placeholder="Ответ…"><button type="submit" class="action-btn">ПРОВЕРИТЬ</button></form>`;
    if(!typed||g.hint>=2&&g.options.length)out+=`<div class="adv-options">${g.options.map(v=>button('answer',v,v,'secondary')).join('')}</div>`;
    if(g.hint>=1&&q.kind==='recall')out+=`<p class="audio-note">Первый иероглиф: ${e([...q.word][0])} · ${[...q.word].length} зн.</p>`;
    if(g.hint>=2&&q.kind==='recall')out+=`<p>${e(q.pinyin)} ${say(q.word)}</p>`;
    out+=`<div class="adv-actions">${button('hint','ПОДСКАЗКА','','secondary')}${button('skip','НЕ ПОМНЮ','','secondary')}</div>`;
    return out;
  }
  function action(g,l,act,value,a){
    if(act==='restart')return init(l,g.mode,a.progress);
    if(act==='relic'&&g.chooseRelic&&['sword','shield','heal'].includes(value)){g.relic=value;g.chooseRelic=false;if(value==='heal')g.hp=Math.min(100,g.hp+40);speakPrompt(g,l,a);return g;}
    if(g.done||g.chooseRelic)return g;
    if(act==='next'){advance(g,l);speakPrompt(g,l,a);return g;}
    if(g.result)return g;
    if(act==='hint'){g.hint=Math.min(2,g.hint+1);return g;}
    if(act==='answer'||act==='skip'){
      const q=current(g,l);if(!q)return g;
      const r=act==='skip'?{ok:false,word:q.word,answer:q.kind==='translate'||q.kind==='audio'?q.ru:q.answer.join(' / '),hint:g.hint,why:q.why||''}:evaluate(g,l,value);
      if(!r)return g;
      g.result=r;
      if(r.ok&&!r.hint){g.correct++;a.award(12,'СЛОВО');}
      else {const k=g.mode==='rogue'?r.word:String(g.deck[g.index]);g.mistakes[k]=(g.mistakes[k]||0)+1;a.miss(r.word);}
      const full=q.kind==='story'||q.kind==='synonym'?q.text.replace('___',q.answer[0]):q.kind==='dialog'?q.answer[0]:q.word;
      a.speech(full,false);
    }
    return g;
  }
  global.ChineseLabAdventure=Object.freeze({modes,init,render,action,speakPrompt,evaluate,current,advance});
})(window);
