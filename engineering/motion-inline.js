/* Embedded examples only. Navigation, lesson titles, the textbook and exam bank stay with the host. */
window.MotionInline = (() => {
  'use strict';
  const {units,idList,fmt,same,parse}=window.MotionCourse;
  const P=window.MotionPractice, S=window.MotionScenes;
  const node=(tag,text,cls='')=>{
    const n=document.createElement(tag);
    if(text!==undefined)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  };
  const button=(text,handler,cls='')=>{
    const b=node('button',text,cls);
    b.type='button';
    b.onclick=handler;
    return b;
  };
  function details(text){
    const d=node('details');
    d.append(node('summary',text));
    return d;
  }
  function focus(n,block='nearest'){
    n.tabIndex=-1;
    n.focus({preventScroll:true});
    n.scrollIntoView({block});
  }
  function status(){
    const n=node('div',undefined,'mc-note');
    n.setAttribute('role','status');
    return n;
  }
  function safeAttempt(a){
    return {raw:typeof a?.raw==='string'?a.raw.slice(0,16):'',assisted:!!a?.assisted,
      misses:Number.isInteger(a?.misses)?a.misses:0,passed:a?.passed===true};
  }
  function explanation(u){
    const [label,intro,equation,...parts]=u.theory;
    const d=details(label);
    d.className='mc-explain';
    d.append(node('p',intro),node('div',equation,'mc-equation'));
    for(const text of parts)d.append(node('p',text));
    d.append(node('small',u.refs));
    return d;
  }

  // This form is shared by the lesson, the next-day recall and the applied problem.
  function ask(host,q,a,save,pass){
    const form=node('form',undefined,'mc-form'), label=node('label',q.text);
    const input=node('input'), row=node('span',undefined,'mc-answer');
    const note=status();
    input.type='text';input.inputMode='decimal';input.maxLength=16;
    input.autocomplete='off';input.value=a.raw;
    input.placeholder='Ответ';
    input.setAttribute('aria-label',q.text+' Единица измерения — '+q.unit);
    const sign=button('±',()=>{
      const v=input.value.trim();
      input.value=/^[−–-]/.test(v)?v.slice(1):'−'+v.replace(/^\+/,'');
      input.oninput();input.focus();
    },'mc-sign');
    sign.setAttribute('aria-label','Поставить или убрать знак минус');
    const check=node('button','Проверить','primary');
    check.type='submit';
    const hint=details('Подсказка'), solve=details('Посмотреть решение');
    hint.append(node('p',q.hint));solve.append(node('p',q.solution));
    solve.hidden=a.misses<2;
    input.oninput=()=>{a.raw=input.value;note.textContent='';save()};
    for(const d of [hint,solve])d.ontoggle=()=>{
      if(d.open && d.isConnected && !a.passed){a.assisted=true;save()}
    };
    row.append(input,node('b',q.unit),sign);
    // Keep the sign control outside the label so a tap cannot trigger two controls.
    const name='mc-value-'+(++ask.seq);
    input.id=name;label.htmlFor=name;
    form.append(label,row,check,note,hint,solve);
    form.onsubmit=e=>{
      e.preventDefault();
      if(a.passed)return;
      const n=parse(input.value);
      a.raw=input.value;
      if(!Number.isFinite(n)){
        note.textContent='Введи число без единиц. Для дробной части подойдёт запятая или точка.';
        return;
      }
      if(same(n,q.value)){
        a.assisted ||= hint.open || solve.open;
        a.passed=true;
        input.disabled=true;check.disabled=true;
        pass();
        return;
      }
      a.misses++;a.assisted=true;
      note.textContent=q.mistakes[n] || (q.value!==0 && same(n,-q.value)?
        'Модуль верный. Проверь направление оси и знак ответа.':q.hint);
      solve.hidden=a.misses<2;
      save();
    };
    host.append(form);
  }
  ask.seq=0;

  function create({open,bank,warning=()=>{},clock=P.day}){
    const data=P.load(key=>localStorage.getItem(key));
    let unavailable=false;
    const save=()=>{
      try{localStorage.setItem(P.key,JSON.stringify(data))}
      catch{if(!unavailable){unavailable=true;warning()}}
    };
    if(!data.lessons.mech3){
      try{
        const old=JSON.parse(localStorage.getItem('engineering-pursuit-v1'));
        if([1,2,3].includes(old?.step)){
          data.lessons.mech3=old;
          if(old.done)P.finish(data,'mech3',clock());
          else data.last='mech3';
          save();
        }
      }catch{}
    }
    const due=()=>P.due(data.cards,clock());
    const knows=id=>idList.includes(id);
    const count=()=>Object.keys(data.cards).length;
    const planned=()=>{
      const first=due()[0];
      if(data.recall && first && due().includes(data.recall.id))return data.recall.id;
      return first;
    };
    function rowHint(id){
      if(!knows(id))return '';
      if(due().includes(id))return 'Время повторить';
      if(data.cards[id])return '✓ Опыт пройден';
      if(data.lessons[id])return 'Шаг '+data.lessons[id].step+' из 3';
      return '';
    }
    function resumeButton(){
      const next=P.upcoming(data),review=planned();
      const incomplete=next && data.lessons[next];
      const target=incomplete?next:review||next||'mech5';
      const intent=incomplete?'continue':review?'recall':next?'start':'bonus';
      const text=intent==='continue'?'Продолжить · '+units[target].name:
        intent==='recall'?'Вспомнить за минуту · '+units[target].name:
        intent==='start'?(count()?'Следующий опыт · ':'Начать · ')+units[target].name:
        (data.bonus && data.bonus.index<3?'Продолжить расчёт · два робота':'Новые условия · тормозной путь');
      const b=button('',()=>open(target,intent),'pu-entry');
      const s=node('span',text);
      let caption=intent==='recall'?'Короткий вопрос в уроке':intent==='bonus'?'Задача с тремя расчётами':
        incomplete?'Шаг '+incomplete.step+' из 3':units[target].topic+' · ≈ '+units[target].minutes+' мин';
      if(count()) caption+=' · Опыты '+count()+' из '+idList.length;
      s.append(node('small',caption));
      b.append(s,node('b','→'));
      return b;
    }

    // One optional question inside the current lesson. No due date is moved until it is solved.
    function recall(host,expand){
      const id=planned();
      if(!id)return;
      const card=data.cards[id];
      const d=details('Вспомнить за минуту · '+units[id].name);
      d.className='mc-recall';
      const a=safeAttempt(data.recall?.id===id?data.recall.attempt:null);
      a.passed=false;
      const q=P.review(id,card.reviews);
      const saveRecall=()=>{data.recall={id,attempt:a};save()};
      ask(d,q,a,saveRecall,()=>{
        data.cards[id]=P.grade(card,a.assisted,clock());
        data.recall=null;save();
        const delay=data.cards[id].due-clock();
        d.replaceChildren(node('summary','✓ '+units[id].name+' · повторено'),
          node('p',q.solution),node('small',delay===1?'Вернёмся к этой теме завтра.':'Следующая проверка через '+delay+' дн.'));
        const next=P.upcoming(data);
        if(next && next!==host.dataset.unit)d.append(button('Дальше · '+units[next].name,()=>open(next),'mc-sub'));
        d.open=true;
        focus(d);
      });
      d.open=!!expand || !!a.raw;
      host.append(d);
      return d;
    }
    function bonus(host,expand=false){
      if(expand && data.bonus?.index===3){
        data.runs++;data.bonus=null;save();
      }
      const d=details('Сложнее · два робота и задержка сигнала');
      d.className='mc-bonus';
      function draw(move=false){
        const s=data.bonus || {number:data.runs,index:0,current:{}};
        const pack=P.challenge(s.number), q=pack.tasks[s.index];
        const store=()=>{data.bonus=s;save()};
        d.replaceChildren(node('summary','Сложнее · два робота и задержка сигнала'),node('p',pack.situation));
        for(const done of pack.tasks.slice(0,s.index))d.append(node('p',done.solution,'mc-solved'));
        if(q){
          d.append(node('small','Расчёт '+(s.index+1)+' из 3'));
          s.current=safeAttempt(s.current);
          ask(d,q,s.current,store,()=>{s.index++;s.current={};store();draw(true)});
        }else{
          d.append(node('p',pack.verdict,'mc-note'),button('Изменить условия',()=>{
            data.runs++;data.bonus=null;save();draw(true);
          },'mc-sub'));
        }
        if(move)focus(d);
      }
      draw();
      d.open=expand || !!(data.bonus && data.bonus.index<3);
      host.append(d);
      return d;
    }

    function solved(host,id,again){
      const u=units[id], i=idList.indexOf(id);
      const next=idList.slice(i+1).find(k=>!data.cards[k]) || P.upcoming(data);
      const n=node('div',undefined,'mc-done');
      n.append(node('strong','✓ Опыт пройден · '+count()+' из '+idList.length),node('p','Ты проверил, как '+u.skill[0].toLowerCase()+u.skill.slice(1)));
      if(data.cards[id]?.due===clock()+1)n.append(node('small','Завтра в учебнике появится короткий вопрос по этой теме.'));
      if(id!=='mech3'){
        const [variant,task]=u.task.split('-');
        const a=node('a','ЕГЭ · вариант '+variant+', № '+task+' →','mc-exam');
        a.href=bank(u.task);
        n.append(a,node('small',u.taskTip));
      }
      if(next){
        if(idList[i+1]===next)n.append(node('p',u.next));
        n.append(button('Дальше · '+units[next].name+' →',()=>open(next),'primary'));
      }else if(id!=='mech5'){
        n.append(node('p','В шести опытах ты прошёл от координаты до ускорения. Теперь собери эти расчёты в одной задаче.'),
          button('Рассчитать остановку робота →',()=>open('mech5','bonus'),'primary'));
      }
      if(again)n.append(button('Пройти опыт ещё раз',again,'mc-sub'));
      host.append(n);
    }

    function attach(parent,id,intent){
      if(!knows(id))return;
      const u=units[id], host=node('div',undefined,'mc-inline');
      host.dataset.unit=id;
      const heading=parent.querySelector('h2');
      const intro=heading?.nextElementSibling?.tagName==='P'?heading.nextElementSibling:heading;
      if(intro)intro.after(host);else parent.prepend(host);
      const textStart=parent.querySelector('h3') || parent.nextElementSibling?.querySelector('h3');
      if(textStart)host.append(button('К тексту урока ↓',()=>focus(textStart,'start'),'mc-link mc-read'));
      const reminder=recall(host,intent==='recall');
      const body=node('div',undefined,'mc-body');
      host.append(body);
      function remember(d){
        data.lessons[id]=d;
        if(!d.done && intent!=='recall' && intent!=='bonus')data.last=id;
        if(d.done)P.finish(data,id,clock());
        save();
      }
      if(id==='mech3'){
        const tail=node('div');
        host.append(tail);
        window.pursuitLesson(body,data.lessons[id],d=>{
          remember(d);tail.replaceChildren();
          if(d.done && d.step===3)solved(tail,id);
        },{bank,back:()=>open('functions'),next:()=>open('mech4'),embedded:true});
      }else{
        experiment(body,id,data.lessons[id],remember,solved);
      }
      if(id==='mech5')signedArea(host,bank);
      const extra=id==='mech5'?bonus(host,intent==='bonus'):null;
      if(intent==='recall' && reminder)focus(reminder,'start');
      if(intent==='bonus' && extra)focus(extra,'start');
    }
    return {attach,resumeButton,rowHint,knows};
  }

  // Optional transfer experiment: kept outside the saved three-step assessment.
  function signedArea(host,bank){
    const d=details('Ещё один опыт · разворот и площадь со знаком');
    d.className='mc-bonus';
    d.append(node('p','На горизонтальной дорожке робот стартует с отметки 0 м, едет вправо со скоростью 4 м/с. Двигатель создаёт постоянное ускорение −2 м/с² все 3 с, даже после остановки. Предскажи: путь за 3 с будет больше перемещения, меньше или равен ему?'));
    const controls=node('div',undefined,'mc-controls'), feedback=status();
    const experimentBox=node('div');experimentBox.hidden=true;
    const picks=['Больше','Меньше','Равен'];
    picks.forEach((s,i)=>controls.append(button(s,()=>{
      feedback.textContent=i===0?'Верно: после разворота каждый метр добавляется к пути, но отнимается от координаты.':'Путь всегда накапливается. Если робот развернулся, проекция перемещения уменьшится, а путь продолжит расти.';
      experimentBox.hidden=false;
      [...controls.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    },'mc-pick')));
    const panel=node('div',undefined,'mc-panel'),graphic=node('div',undefined,'mc-graphic'),metrics=node('div',undefined,'mc-values');
    const slider=node('input'),time=node('strong'),label=node('label','Момент времени: ','mc-knob');
    panel.style.maxWidth=label.style.maxWidth='510px';
    panel.style.marginInline=label.style.marginInline='auto';
    slider.type='range';slider.min=0;slider.max=3;slider.step=0.25;slider.value=0;
    slider.setAttribute('aria-label','Время опыта разворота, с');
    label.append(time,slider);panel.append(graphic,metrics);
    const explanation=node('p','');
    function paint(){
      const t=+slider.value,v=4-2*t,x=4*t-t*t, tp=Math.min(t,2), positive=4*tp-tp*tp,negative=t>2?(t-2)**2:0;
      const X=s=>43+84*s,Y=v=>132-24*v;
      const x0=X(0),xt=X(t),xp=X(tp),yt=Y(v),yp=Y(4-2*tp);
      graphic.innerHTML=`<svg viewBox="0 0 320 246" role="img" aria-label="График проекции скорости от плюс четырёх до минус двух метров в секунду, остановка при двух секундах. Синий участок над осью, оранжевый под осью.">
        <g stroke="#cfdad4" stroke-width="1">${[0,1,2,3].map(s=>'<line x1="'+X(s)+'" y1="30" x2="'+X(s)+'" y2="188"/>').join('')}${[-2,2,4].map(n=>'<line x1="43" y1="'+Y(n)+'" x2="295" y2="'+Y(n)+'"/>').join('')}</g>
        <polygon points="${x0},132 ${x0},36 ${xp},${yp} ${xp},132" fill="#a5d6e0"/>
        ${t>2?`<polygon points="${X(2)},132 ${xt},${yt} ${xt},132" fill="#f3c08e"/>`:''}
        <g stroke="#263b36" stroke-width="1.5"><path d="M43 25V188 M36 132H307" fill="none"/><path d="M43 36L295 180" stroke="#284ed4" stroke-width="2.5"/><path d="M${xt} 132V${yt}" stroke-dasharray="4 3"/></g>
        <circle cx="${xt}" cy="${yt}" r="4" fill="#284ed4"/>
        <g fill="#263b36" font-size="12" font-family="system-ui,sans-serif"><text x="8" y="18">vₓ, м/с</text><text x="277" y="117">t, с</text>${[-2,0,2,4].map(n=>'<text x="14" y="'+(Y(n)+4)+'">'+fmt(n)+'</text>').join('')}${[0,1,2,3].map(s=>'<text x="'+(X(s)-3)+'" y="203">'+s+'</text>').join('')}
        <text x="46" y="226">Синий: +</text><text x="173" y="226">Оранжевый: −</text></g></svg>`;
      time.textContent=fmt(t)+' с';slider.setAttribute('aria-valuetext',time.textContent);
      metrics.replaceChildren();
      for(const [k,val] of [['Скорость',fmt(v)+' м/с'],['Перемещение',fmt(x)+' м'],['Путь',fmt(positive+negative)+' м']]){
        const m=node('div');m.append(node('small',k),node('strong',val));metrics.append(m);
      }
      explanation.textContent=t<2?'Робот движется вправо. Положительная площадь: '+fmt(positive)+' м. Путь и проекция перемещения совпадают.':t===2?'Разворот: скорость 0, координата +4 м. Ускорение всё ещё −2 м/с².': 'Робот движется влево. Площади: +4 м и −'+fmt(negative)+' м. Перемещение: 4 − '+fmt(negative)+' = '+fmt(x)+' м; путь: 4 + '+fmt(negative)+' = '+fmt(positive+negative)+' м.';
    }
    slider.oninput=paint;paint();
    experimentBox.append(node('p','Доведи ползунок до 2 с, затем до 3 с. Следи за двумя площадями и за показаниями пути и перемещения.'),panel,label,explanation,
      node('p','Проверка алгеброй: x(t) = 4t − t² = 4 − (t − 2)². При t = 2 с координата максимальна (4 м), а при t = 3 с она равна 3 м. Робот проехал 4 + 1 = 5 м. Средняя путевая скорость равна 5/3 м/с, средняя проекция скорости — 3/3 = 1 м/с.'));
    const a=node('a','Проверь знак площади · ЕГЭ 4–1 →','mc-exam');a.href=bank('4-1');
    const b=node('a','Найди путь по графику модуля скорости · ЕГЭ 5–1 →','mc-exam');b.href=bank('5-1');
    experimentBox.append(a,b);
    d.append(controls,feedback,experimentBox);
    host.append(d);
  }

  function experiment(host,id,old,remember,finish){
    const u=units[id], [label,unit,min,max,step,initial]=u.knob;
    const valid=Number.isInteger(old?.value) && old.value>=min && old.value<=max;
    const d={
      step:old?.step||1,
      pick:Number.isInteger(old?.pick) && u.picks[old.pick]?old.pick:null,
      value:valid?old.value:initial,
      time:Number.isFinite(old?.time)?Math.max(0,old.time):S.views[id].focus,
      onboard:!!old?.onboard, matched:!!old?.matched,
      answer:u.assessment.map((_,i)=>safeAttempt(old?.answer?.[i])),done:old?.done===true
    };
    const persist=()=>remember(d);
    let frame;
    function page(n,scroll=true){
      cancelAnimationFrame(frame);
      d.step=n;
      const guess=n===1,lab=n===2;
      host.replaceChildren();
      const eyebrow=node('div',undefined,'mc-eyebrow');
      const title=node('h3',guess?u.title:lab?u.goal:d.done?'Проверка расчёта':'Проверь на новых данных');
      eyebrow.append(node('small',u.name+' · '+n+' из 3'));
      if(n>1)eyebrow.append(button(n===2?'← К прогнозу':'← К опыту',()=>page(n-1),'mc-link'));
      host.append(eyebrow,title);
      if(guess || lab){
        const hidden=guess && d.pick===null;
        const text=node('p',guess?u.lead:u.try);
        const area=node('div',undefined,'mc-grid'), left=node('div',undefined,'mc-view'), right=node('div',undefined,'mc-controls');
        host.append(text,area);
        area.append(left,right);

        const fixed=({mech2:-1,functions:2,mech4:-6,mech5:2,mech6:15})[id];
        const param=()=>guess?fixed:d.value;
        const end=()=>S.cap(id,param());
        const initialTime=()=>Math.min(end(),S.views[id].focus);
        let t=guess?(hidden?({functions:3,mech6:1.5})[id]||0:({mech2:1,functions:3,mech4:2,mech5:4,mech6:1.5})[id]):Math.min(end(),d.time);
        let running=false;
        const panel=node('div',undefined,'mc-panel'), caption=node('div',undefined,'mc-caption');
        const svg=node('div',undefined,'mc-graphic'),metrics=node('div',undefined,'mc-values');
        panel.append(caption,svg,metrics);left.append(panel);
        const playRow=node('div',undefined,'mc-play'),time=node('input'),shown=node('b');
        const play=button('Пуск',()=>running?stop():run(),'mc-play-button');
        time.type='range';time.min=0;time.step='0.05';time.setAttribute('aria-label','Время, с');
        time.oninput=()=>{stop();t=+time.value;paint();recordTime()};
        playRow.append(play,time,shown);
        if(!hidden)left.append(playRow);
        function recordTime(){if(lab){d.time=t;persist()}}
        function paint(){
          t=Math.max(0,Math.min(end(),t));
          const scene=S.render(id,param(),t,{onboard:lab&&d.onboard,blind:hidden,forecast:guess});
          caption.textContent=scene.title;
          svg.innerHTML=scene.svg;metrics.replaceChildren();
          for(const [k,v] of scene.metrics){
            const m=node('div');
            m.append(node('small',k),node('strong',v));
            metrics.append(m);
          }
          time.max=end();time.value=t;shown.textContent=fmt(t)+' с';
          time.setAttribute('aria-valuetext',shown.textContent);
          play.textContent=running?'Пауза':same(t,end())?'Повтор':'Пуск';
        }
        function stop(){
          cancelAnimationFrame(frame);running=false;
          play.textContent=same(t,end())?'Повтор':'Пуск';
          recordTime();
        }
        function run(){
          if(t>=end())t=0;
          running=true;
          const start=performance.now()-1000*t;
          function tick(now){
            if(!host.isConnected || !area.isConnected)return;
            t=Math.min(end(),Math.max(0,Math.round((now-start)/50)*0.05));
            paint();
            if(t>=end())stop();else frame=requestAnimationFrame(tick);
          }
          frame=requestAnimationFrame(tick);
        }
        const note=status();
        if(guess){
          for(let j=0;j<u.picks.length;j++){
            const pick=button(u.picks[j],()=>{
              d.pick=j;page(1,false);
              focus(host.querySelector('.mc-note'));
            },'mc-pick');
            pick.setAttribute('aria-pressed',String(j===d.pick));
            if(!hidden && j===u.correct)pick.textContent='✓ '+pick.textContent;
            if(!hidden)pick.disabled=true;
            right.append(pick);
          }
          if(!hidden){
            note.textContent=(d.pick===u.correct?'Верно. ':'Сверим прогноз. ')+u.reveal;
            right.append(note,button('Проверить в опыте →',()=>page(2),'primary'));
          }
        }else{
          if(id==='mech2'){
            const cam=button('',()=>{d.onboard=!d.onboard;persist();rename();paint()},'mc-sub');
            function rename(){cam.textContent=d.onboard?'Смотреть с рельсов':'Смотреть с платформы'}
            rename();right.append(cam);
          }
          const input=node('input'), range=node('label',label,'mc-knob'), val=node('strong');
          input.type='range';input.min=min;input.max=max;input.step=step;input.value=d.value;
          input.setAttribute('aria-label',label+', '+unit);
          const say=()=>{val.textContent=fmt(d.value)+' '+unit;input.setAttribute('aria-valuetext',val.textContent)};
          say();range.append(val,input);
          const verify=button('Проверить настройку',()=>{
            stop();t=initialTime();recordTime();paint();
            d.matched=d.value===u.target;persist();
            note.textContent=d.matched?u.win:u.diagnose(d.value);
            next.hidden=!d.matched;
            focus(note);
          },'primary');
          const next=button('К расчёту →',()=>page(3),'primary');
          next.hidden=!d.matched;
          input.oninput=()=>{
            stop();d.value=+input.value;t=initialTime();
            d.matched=false;next.hidden=true;note.textContent='';
            say();recordTime();paint();
          };
          if(d.matched)note.textContent=u.win;
          right.append(range,verify,note,next);
        }
        paint();
      }else{
        const i=d.answer.findIndex(a=>!a.passed);
        for(let j=0;j<(i===-1?d.answer.length:i);j++){
          const q=u.assessment[j];
          const answer=details('✓ '+fmt(q.value)+' '+q.unit+' · расчёт '+(j+1));
          answer.append(node('p',q.text),node('p',q.solution));
          answer.open=i===-1?j===d.answer.length-1:j===i-1;
          host.append(answer);
        }
        if(i!==-1){
          host.append(node('small','Расчёт '+(i+1)+' из '+u.assessment.length));
          ask(host,u.assessment[i],d.answer[i],persist,()=>{
            d.done=d.answer.every(a=>a.passed);page(3);
          });
        }else{
          d.done=true;persist();
          finish(host,id,()=>{
            Object.assign(d,{pick:null,matched:false,done:false,value:initial,time:S.views[id].focus,
              onboard:false,answer:u.assessment.map(()=>safeAttempt())});
            page(1);
          });
        }
      }
      host.append(explanation(u));
      persist();
      if(scroll)focus(host,'start');
    }
    page(d.step,false);
  }
  return {create};
})();
