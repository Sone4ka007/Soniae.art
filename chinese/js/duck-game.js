(function duckGame(global){
  'use strict';
  const shuffle=items=>{const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  const words=l=>[...new Map((l.words||[]).filter(w=>w.hanzi&&w.ru).map(w=>[w.hanzi,w])).values()];
  const get=(g,l)=>words(l).find(w=>w.hanzi===g.queue[g.index]?.id);
  const label=(w,type)=>type==='reverse'?w.hanzi:w.ru;
  function prepare(g,l){
    const w=get(g,l);g.result=null;
    if(!w){g.done=true;g.options=[];return;}
    const task=g.queue[g.index];
    const seen=new Set([label(w,task.type)]);
    const pool=shuffle(words(l).filter(x=>x.hanzi!==w.hanzi)).filter(x=>{const k=label(x,task.type);if(seen.has(k))return false;seen.add(k);return true;});
    g.options=shuffle([w,...pool.slice(0,3)]).map(x=>({id:x.hanzi,label:label(x,task.type)}));
  }
  function init(l,p){
    const all=words(l);
    const priorities=all.map(w=>({w,score:Math.random()*4+Math.min(5,p.weak?.[w.hanzi]||0)+(p.srs?.[w.hanzi]?.due<=Date.now()?2:0)})).sort((a,b)=>b.score-a.score).map(x=>x.w);
    const queue=priorities.map((w,i)=>({id:w.hanzi,type:['translate','reverse','audio'][i%3],attempt:0}));
    const g={duckGame:1,queue,index:0,options:[],result:null,done:false,paused:false,slow:false,combo:0,best:0,points:0,caught:[],wrong:0,skips:0};
    prepare(g,l);return g;
  }
  function speakPrompt(g,l,a){
    const w=get(g,l),task=g.queue[g.index];
    if(w&&!g.result&&!g.done&&(task.type==='audio'||task.type==='translate'))a.speech(w.hanzi,false);
  }
  function answer(g,l,id,a,skip=false){
    if(g.done||g.result)return;
    const w=get(g,l),task=g.queue[g.index];if(!w||(!skip&&!g.options.some(o=>o.id===id)))return;
    const ok=!skip&&id===w.hanzi;
    const gain=ok?10+Math.min(5,g.combo)*2:0;
    g.result={ok,id:skip?'':id,correct:w.hanzi,gain,skip};
    if(ok){
      g.combo++;g.best=Math.max(g.best,g.combo);g.points+=gain;
      if(!g.caught.includes(w.hanzi))g.caught.push(w.hanzi);
      a.award(gain,'УТЁНОК СПАСЁН');
    }else{
      g.combo=0;if(skip)g.skips++;else g.wrong++;
      a.miss(w.hanzi);
      if(task.attempt<2){
        const type=task.type==='reverse'?'translate':'reverse';
        g.queue.splice(Math.min(g.queue.length,g.index+3),0,{id:w.hanzi,type,attempt:task.attempt+1});
      }
    }
    a.speech(w.hanzi,false);
  }
  function action(g,l,act,value,a){
    if(act==='restart')return init(l,a.progress);
    if(act==='pause')g.paused=!g.paused;
    else if(act==='slow')g.slow=!g.slow;
    else if(act==='catch')answer(g,l,value,a);
    else if(act==='skip')answer(g,l,'',a,true);
    else if(act==='next'&&g.result&&!g.done){g.index++;prepare(g,l);speakPrompt(g,l,a);}
    return g;
  }
  const duck=(small=false)=>`<svg class="${small?'duck-mini':'duck-art'}" viewBox="0 0 96 65" aria-hidden="true"><path class="duck-wake" d="M4 55q18 5 35 0m-28 7q16 4 30 0" fill="none" stroke="#226b7d" stroke-width="2.5" stroke-linecap="round"/><g stroke="#252525" stroke-width="2.2" stroke-linejoin="round"><path fill="#f3d54c" d="M12 37Q8 31 4 27Q16 28 24 33Q34 25 48 32L58 34Q48 14 62 8Q78 2 85 17Q91 32 73 38Q82 51 62 56Q24 65 12 37Z"/><path fill="#f8a84a" d="M83 19L95 23L83 28Z"/><path fill="#eabf35" d="M29 36Q43 30 56 41Q44 52 30 44Z"/></g><circle cx="76" cy="17" r="2.8" fill="#222"/><circle cx="72" cy="28" r="3" fill="#ef9867"/></svg>`;
  function render(g,l,a){
    const e=a.esc;
    const b=(act,label,value='',cls='')=>`<button type="button" class="action-btn ${cls}" data-action="duck-${act}" data-value="${e(value)}">${e(label)}</button>`;
    const say=zh=>`<button type="button" class="quest-reveal duck-audio" data-speak="${e(zh)}">◖)) ПОСЛУШАТЬ</button>`;
    const all=words(l),total=all.length;
    let out=a.header('УТИНЫЙ ПАТРУЛЬ · 鸭子','Лови нужных утят, собирай стаю и набирай комбо. Утята плывут, но времени на ответ сколько угодно.','АРКАДА / СО ЗВУКОМ');
    out+=`<div class="duck-hud"><div><strong>${g.points}</strong><span>ОЧКИ</span></div><div><strong>×${g.combo}</strong><span>КОМБО</span></div><div><strong>${g.caught.length}/${total}</strong><span>СТАЯ</span></div></div><div class="duck-flock" aria-label="Собрано утят: ${g.caught.length}">${g.caught.slice(0,12).map(()=>duck(true)).join('')}${g.caught.length>12?`<span>+${g.caught.length-12}</span>`:''}${!g.caught.length?'<span>Здесь появятся спасённые утята.</span>':''}</div>`;
    if(g.done)return out+`<div class="complete duck-finish"><div class="duck-celebrate">${duck()}${duck()}${duck()}</div><h4>ПРУД ПРОЙДЕН!</h4><p>Спасено ${g.caught.length} из ${total} · Лучшее комбо: ${g.best} · Ошибок: ${g.wrong} · Пропусков: ${g.skips}</p>${b('restart','НОВЫЙ ЗАПЛЫВ')}</div>`;
    const w=get(g,l),task=g.queue[g.index];if(!w)return out;
    const prompt=task.type==='audio'?'Какое слово прозвучало?':task.type==='reverse'?w.ru:w.hanzi;
    const instruction=task.type==='audio'?'Поймай утёнка с переводом услышанного слова.':task.type==='reverse'?'Поймай утёнка с нужными иероглифами.':'Поймай утёнка с правильным переводом.';
    out+=`<div class="duck-prompt"><p>${e(instruction)}</p><strong class="${task.type==='translate'?'duck-hanzi':''}">${e(prompt)}</strong>${task.type!=='reverse'?say(w.hanzi):''}</div><div class="duck-controls">${b('pause',g.paused?'ДВИЖЕНИЕ ВКЛ.':'ПАУЗА ДВИЖЕНИЯ','','secondary')}${b('slow',g.slow?'ОБЫЧНАЯ СКОРОСТЬ':'МЕДЛЕННЕЕ','','secondary')}</div>`;
    out+=`<div class="duck-pond ${g.paused||g.result?'duck-paused':''} ${g.slow?'duck-slow':''}" aria-label="Пруд с вариантами ответа">${g.options.map((o,i)=>{
      const right=g.result&&o.id===w.hanzi,wrong=g.result&&!g.result.ok&&o.id===g.result.id;
      return `<div class="duck-lane" style="--lane:${i};--duration:${5+i*1.3}s"><button type="button" class="duck-target ${right?'duck-correct':''} ${wrong?'duck-wrong':''}" data-action="duck-catch" data-value="${e(o.id)}" ${g.result?'disabled':''}>${duck()}<span lang="${task.type==='reverse'?'zh-CN':'ru'}">${e(o.label)}</span>${right?'<i class="duck-splash" aria-hidden="true">✦ ✧ ✦</i>':''}</button></div>`;
    }).join('')}</div>`;
    if(g.result)out+=`<div class="feedback ${g.result.ok?'':'is-error'}" role="status"><b>${g.result.ok?'Утёнок спасён! +'+g.result.gain:'Этот утёнок оказался хитрым.'}</b><p><strong lang="zh-CN">${e(w.hanzi)}</strong> · ${e(w.pinyin||'')} · ${e(w.ru)}</p>${!g.result.ok?'<p>Это слово встретится снова, если остались повторные попытки.</p>':''}${say(w.hanzi)}${b('next','СЛЕДУЮЩИЙ ЗАПЛЫВ →')}</div>`;
    else out+=`<div class="duck-controls">${b('skip','НЕ ПОМНЮ','','secondary')}</div>`;
    return out;
  }
  global.ChineseLabDuckGame=Object.freeze({init,action,render,speakPrompt,get});
})(window);
