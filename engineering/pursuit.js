// One-dimensional model. Rates in m/s, positions in m, time in s.
function pursuitLesson(host, saved, persist, {bank, next, back, embedded=false}) {
  const number = n => String(+n.toFixed(2)).replace('.', ',');
  const valid = n => Number.isInteger(n) && n >= 2 && n <= 8;
  const s = {
    step: [1,2,3].includes(saved?.step) ? saved.step : 1,
    guess: ['А','Б','Вровень'].includes(saved?.guess) ? saved.guess : '',
    speed: valid(saved?.speed) ? saved.speed : 5,
    solved: saved?.solved === true,
    draft: typeof saved?.draft === 'string' ? saved.draft.slice(0,12) : '',
    done: saved?.done === true
  };
  const save = () => persist({...s});
  const $ = sel => host.querySelector(sel);
  let frame = 0;
  host.classList.add('pursuit');
  function focusResult() {
    const feedback=$('.pu-result');
    feedback.tabIndex=-1;
    feedback.focus({preventScroll:true});
    feedback.scrollIntoView({block:'nearest'});
  }
  function show(step, focus = false) {
    cancelAnimationFrame(frame);
    s.step = step;
    const prediction = step === 1, tuning = step === 2, test = step === 3;
    const title = ['Кто впереди через 5 секунд?', 'Сравняйся с Б ровно через 5 секунд', 'Когда они поравняются?'][step-1];
    const question = [
      'Два велосипедиста едут вправо с постоянными скоростями. А едет быстрее, 5 м/с против 4 м/с у Б. В начале отсчёта А на нулевой отметке, Б на 10 м впереди. Сделай прогноз.',
      'Б по-прежнему едет со скоростью 4 м/с и начинает на 10 м впереди. Подбери постоянную скорость А. Каждый выбор задаёт новый заезд.',
      'В новом заезде А начинает с нулевой отметки, Б снова на 10 м впереди. А едет со скоростью 6 м/с, Б — 2 м/с. Оба едут вправо равномерно. Найди время встречи без графика.'
    ][step-1];
    host.innerHTML = `
      <div class="pu-head"><small>Графики и движение</small><span>Шаг ${step} из 3</span></div>
      <div class="pu-steps" aria-label="Шаги опыта"></div>
      <h2 tabindex="-1">${title}</h2><p>${question}</p>
      <div class="pu-grid">
        <div class="pu-screen">
          <div class="pu-key"><b></b><b></b></div>
          <svg viewBox="0 0 360 102" role="img"></svg>
          <div class="pu-read"><strong></strong><span></span></div>
        </div>
        <div class="pu-panel">
          <div class="pu-choice"></div>
          <div class="pu-tune" hidden>
            <label>Скорость А <strong></strong>
              <input type="range" min="2" max="8" step="1" aria-label="Скорость А, м/с">
            </label>
            <button type="button" class="primary">Проверить заезд</button>
          </div>
          <form hidden>
            <label>Время встречи, с
              <input type="text" inputmode="decimal" autocomplete="off" maxlength="12" placeholder="Ответ в секундах">
            </label>
            <button class="primary">Проверить</button>
          </form>
          <div class="pu-result" role="status"></div>
          <div class="pu-play" hidden>
            <button type="button">Пуск</button>
            <label>Время <input type="range" min="0" max="5" step="0.05" aria-label="Время, с"></label>
          </div>
          <div class="pu-why"></div>
          <div class="pu-actions"></div>
        </div>
      </div>
      <details class="pu-notes"><summary>Почему это линейная функция?</summary>
        <p>Если проекция скорости постоянна, за каждую секунду координата меняется на одно и то же число метров. Из vₓ = (x − x₀)/t при t &gt; 0 получаем x = x₀ + vₓt. При t = 0 эта формула тоже даёт верную начальную координату.</p>
        <p>Сравни с y = kt + b. Здесь t — время, b — начальная координата в метрах, k — проекция скорости в м/с. Наклон вычисляют по двум точкам графика как Δx/Δt. Чем круче идёт вверх прямая при тех же шкалах, тем больше положительная проекция скорости.</p>
        <p>В момент встречи координаты равны. На графике это одна общая точка. На дороге велосипедисты едут рядом по разным дорожкам. Если они начнут тормозить, продолжать прежние прямые уже нельзя.</p>
      </details>
      <details class="pu-notes"><summary>Источники</summary><p>П. Хьюитт, «Концептуальная физика», 12-е изд., гл. 3, §§ 3.1–3.3, с. 40–43. Г. Мякишев, Б. Буховцев, Н. Сотский, «Физика. 10 класс», 2010, §§ 7–8, с. 17–22. Сценарий и задания разработаны для лаборатории.</p></details>`;
    function button(parent, text, action, primary=false) {
      const b = document.createElement('button');
      b.type='button'; b.textContent=text; b.onclick=action;
      if(primary) b.className='primary';
      $(parent).append(b);
      return b;
    }
    const names = ['Прогноз','Заезд','Расчёт'];
    names.forEach((name, i) => {
      const b = button('.pu-steps', name, () => show(i+1,true));
      b.disabled = i === 1 && !s.guess || i === 2 && !s.solved;
      if(i+1 === step) b.setAttribute('aria-current','step');
    });
    let a = prediction ? 5 : tuning ? s.speed : 6;
    const b = test ? 2 : 4;
    const svg = $('svg'), time = $('.pu-play input'), play = $('.pu-play button');
    const result = $('.pu-result'), why = $('.pu-why');
    let t = 0, running = false;
    const blue='#284ed4', red='#a94e22';
    const X = x => 36 + x*7.4, T = x => 36 + x*59.2, Y = x => 286 - x*4;
    function rider(id, color, y) {
      return `<g class="pu-${id}" fill="${color}" stroke="${color}" stroke-width="1.8" stroke-linejoin="round">
        <g fill="none"><circle cx="-8" r="5.6"/><circle cx="8" r="5.6"/>
        <path d="M-8 0L-3 -8L1 0H-8M1 0L6 -8H-3M8 0L5 -11H9"/></g>
        <path d="M-4 -9L-1 -15L5 -11M-4 -9L1 -6L0 0" fill="none" stroke-width="3"/>
        <circle cx="2" cy="-18" r="2.2"/></g>
        <text x="12" y="${y-4}" fill="${color}" font-weight="700">${id}</text>`;
    }
    function plot() {
      const visible = prediction ? !!s.guess : tuning || s.done;
      svg.setAttribute('viewBox','0 0 360 '+(visible?320:102));
      $('.pu-key b').textContent='А · x = '+a+'t';
      $('.pu-key b:last-child').textContent='Б · x = 10 + '+b+'t';
      let drawing = `<path d="M30 33H344M30 68H344" stroke="#a9b5b2"/>
        ${rider('А',blue,26)}${rider('Б',red,61)}
        <path d="M36 72H332" stroke="#657775"/>`;
      for(let x=0;x<=40;x+=10) {
        drawing += `<path d="M${X(x)} 69v7" stroke="#657775"/><text x="${X(x)}" y="91" text-anchor="middle">${x}</text>`;
      }
      drawing += '<text x="352" y="58" text-anchor="end">м</text>';
      if(visible) {
        for(let i=0;i<=5;i++) {
          drawing += `<path d="M${T(i)} 126V286" stroke="#d4dcd9"/><text x="${T(i)}" y="305" text-anchor="middle">${i}</text>`;
        }
        for(let x=0;x<=40;x+=10) {
          drawing += `<path d="M36 ${Y(x)}H332" stroke="#d4dcd9"/><text x="29" y="${Y(x)+4}" text-anchor="end">${x}</text>`;
        }
        drawing += `<path d="M36 118V286H340" stroke="#657775" fill="none"/>
          <text x="8" y="111">x, м</text><text x="352" y="314" text-anchor="end">t, с</text>
          <path d="M36 286L332 ${Y(5*a)}" stroke="${blue}" stroke-width="3"/>
          <path d="M36 246L332 ${Y(10+5*b)}" stroke="${red}" stroke-dasharray="7 4" stroke-width="3"/>
          <path class="pu-cursor" d="M0 121V286" stroke="#344543" stroke-dasharray="3 3"/>
          <circle class="pu-dot-a" r="6" fill="${blue}" stroke="white" stroke-width="1.5"/>
          <rect class="pu-dot-b" x="-4" y="-4" width="8" height="8" fill="${red}" stroke="white"/>`;
      }
      svg.innerHTML = drawing;
      $('.pu-play').hidden = !visible;
      $('.pu-tune strong').textContent = a+' м/с';
      draw(t);
    }
    function draw(value) {
      t = Math.round(value*20)/20;
      time.value = t;
      const xa = a*t, xb = 10+b*t;
      function move(sel,x,y) { $(sel).setAttribute('transform', 'translate('+x+' '+y+')') }
      move('.pu-А', X(xa),26); move('.pu-Б',X(xb),61);
      if($('.pu-cursor')) {
        move('.pu-cursor',T(t),0); move('.pu-dot-a',T(t),Y(xa)); move('.pu-dot-b',T(t),Y(xb));
      }
      const gap = Math.abs(xa-xb);
      const lead = gap < 1e-8 ? 'Вровень на '+number(xa)+' м' : (xa>xb?'А':'Б')+' впереди на '+number(gap)+' м';
      $('.pu-read strong').textContent = number(t)+' с';
      $('.pu-read span').textContent = lead;
      svg.setAttribute('aria-label', 'Время '+number(t)+' с. А на '+number(xa)+' м, Б на '+number(xb)+' м. '+lead);
      time.setAttribute('aria-valuetext', number(t)+' с. '+lead);
    }
    function stop() {
      cancelAnimationFrame(frame);
      running = false;
      play.textContent = t===5 ? 'Повторить' : 'Пуск';
    }
    function start() {
      if(running) return stop();
      if(t===5) draw(0);
      const begin = performance.now()-1000*t;
      running=true; play.textContent='Пауза';
      function tick(now) {
        if(!host.isConnected) return stop();
        draw(Math.min(5,Math.max(0,(now-begin)/1000)));
        if(t===5) stop(); else frame=requestAnimationFrame(tick);
      }
      frame=requestAnimationFrame(tick);
    }
    play.onclick=start;
    time.oninput=()=>{draw(+time.value);stop()};
    $('.pu-tune').hidden=!tuning;
    $('form').hidden=!test;
    if(prediction) {
      for(const choice of ['А','Б','Вровень']) {
        const option=button('.pu-choice',choice,()=>{
          s.guess=choice;
          show(1);
          focusResult();
        });
        option.setAttribute('aria-pressed',String(choice===s.guess));
      }
      if(s.guess) {
        t=5;
        result.textContent = (s.guess==='Б'?'Верно. ':s.guess==='А'?'А быстрее, но у Б есть фора. ':'Сравни их координаты. ')+'За 5 с А проедет 25 м, а Б — 20 м. Б начал с отметки 10 м и окажется на 30 м. Осталось 5 м разрыва.';
        why.textContent='Запусти повтор. Каждую секунду А отыгрывает 1 м. Синяя прямая круче, но за эти 5 с она ещё не пересекает пунктир.';
        button('.pu-actions','Подобрать скорость →',()=>show(2,true),true);
      }
    }
    if(tuning) {
      const slider = $('.pu-tune input');
      slider.value=a;
      const continueButton=button('.pu-actions','Рассчитать встречу →',()=>show(3,true),true);
      continueButton.hidden=!s.solved;
      slider.oninput=()=>{
        s.speed=a=+slider.value;
        t=5; plot(); stop(); save();
        result.textContent='';
        why.textContent='Следи за правым краем графика. Что меняется при выборе другой скорости А — начальная точка или наклон?';
      };
      function check() {
        if(a===6) {
          s.solved=true;save();
          $('.pu-steps button:last-child').disabled=false;
          result.textContent='Оба на отметке 30 м! Координаты совпали, хотя скорости разные.';
          why.textContent='В точке пересечения 6t = 10 + 4t. Вычти 4t с обеих сторон. Получится 2t = 10, то есть t = 5 с. Разность скоростей показывает, на сколько метров за секунду сокращается разрыв.';
          continueButton.hidden=false;
          return;
        }
        result.textContent = a<4?'Б едет быстрее. Разрыв растёт. Попробуй сделать синюю прямую круче.':
          a===4?'Прямые параллельны. При одинаковых скоростях 10 м форы сохранятся сколько угодно долго.':
          a<6?'А отыгрывает только 1 м за секунду. Сколько нужно отыгрывать, чтобы за 5 с закрыть 10 м?':
          'А обогнал Б раньше срока. Через 5 с он уже на '+(5*a-30)+' м впереди. Уменьши скорость.';
        why.textContent='';
      }
      $('.pu-tune button').onclick=()=>{draw(5);stop();check();focusResult()};
      t=5;
      if(s.solved && a===6) check();
      else why.textContent='Сначала выбери 4 м/с и нажми «Проверить заезд». Что стало с расстоянием между велосипедистами? Затем попробуй догнать Б за 5 с.';
    }
    if(test) {
      const input=$('form input');
      input.value=s.draft;
      input.oninput=()=>{s.draft=input.value;save();result.textContent=''};
      const hint=document.createElement('details');
      hint.innerHTML='<summary>Подсказка</summary><p>За секунду А проезжает 6 м, но Б тоже сдвигается на 2 м. Раздели фору на выигрыш за секунду.</p>';
      why.append(hint);
      $('form').onsubmit=e=>{
        e.preventDefault();
        const raw=input.value.trim().replace(',','.');
        const n=/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)?Number(raw):NaN;
        if(n===2.5) {
          s.draft=input.value;s.done=true;show(3);
          focusResult();
        } else result.textContent= !Number.isFinite(n)?'Введи число в секундах. Можно с запятой.':
          n===1.25?'Сумма скоростей подошла бы при движении навстречу. Здесь оба едут вправо.':
          n===4?'Это скорость сближения в м/с. Сколько секунд нужно на 10 м?':
          n===15?'Это координата встречи в метрах. Нужен момент времени.':
          n<2.5?'Ещё рано. Проверь, успеет ли А за это время отыграть 10 м.':'К этому времени А уже впереди. Приравняй 6t и 10 + 2t.';
      };
      if(s.done) {
        t=2.5;
        $('form').hidden=true;
        result.textContent='Верно! За 2,5 с оба окажутся на отметке 15 м. А проехал 15 м, Б — только 5 м.';
        why.innerHTML='<p>6t = 10 + 2t → 4t = 10 → t = 2,5 с. На графике встреча даёт сразу два ответа. Внизу читаем время, слева — координату.</p><h3>Теперь в ЕГЭ</h3><p>В № 1 найди скорость по наклону. Если линия идёт вниз, проверь знак ответа.</p>';
        function link(id,text,primary=false) {
          const a=document.createElement('a');
          a.textContent=text; a.href=bank(id);
          if(primary) a.className='primary';
          $('.pu-actions').append(a);
        }
        link('30-1','Вариант 30 · № 1 →',true);
        link('5-5','Сложнее · вариант 5, № 5 →');
        $('.pu-actions').append(Object.assign(document.createElement('small'),{textContent:'В № 5 сравни два графика. Для части утверждений понадобятся ускорение и кинетическая энергия.'}));
        if(!embedded){
          $('.pu-actions').append(Object.assign(document.createElement('p'),{textContent:'А если Б начнёт тормозить? На следующем опыте проверь, могут ли разгон и торможение дать одинаковый модуль ускорения.'}));
          button('.pu-actions','Дальше · ускорение →',next);
        }
        button('.pu-actions','Пройти опыт заново',()=>{
          Object.assign(s,{guess:'',speed:5,solved:false,draft:'',done:false});
          show(1,true);
        });
      }
    }
    plot();stop();
    if(back) button('.pu-actions','← Как читать график',back);
    if(focus) {
      $('h2').focus({preventScroll:true});
      host.scrollIntoView({block:'start'});
    }
    save();
  }
  show(s.step);
}
