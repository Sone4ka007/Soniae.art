/* Daily, local-only scheduling. Calendar days avoid a fixed 24-hour wait. */
window.MotionPractice = (() => {
  'use strict';
  const {question:q,fmt:f,idList}=window.MotionCourse;
  function day(date=new Date()){
    return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()) / 86400000;
  }
  const intervals=[1,3,7,14,30];
  function due(cards,today){
    return idList.filter(id=>cards[id]?.due<=today)
      .sort((a,b)=>cards[a].due-cards[b].due || cards[a].level-cards[b].level);
  }
  function finish(data,id,today){
    if(!data.cards[id])data.cards[id]={due:today+1,level:0,reviews:0};
  }
  function grade(card, assisted, today){
    const level=assisted?0:Math.min(card.level+1,intervals.length-1);
    return {level,due:today+intervals[level],reviews:card.reviews+1};
  }
  function review(id,n){
    const k=Math.floor(n/3)%7, mode=n%3;
    switch(id){
      case 'mech2':{
        const speed=k+2, drift=k+4, t=3+k, end=-1-k;
        if(!mode)return q(`Робот проехал по прямой от отметки ${speed} м до ${drift+5} м и вернулся к отметке ${f(end)} м. Найди проекцию перемещения.`,'м',end-speed,
          'Вычти начальную координату из конечной.',`Δx = ${f(end)} − ${speed} = ${f(end-speed)} м. Разворот влияет на путь.`);
        if(mode===1)return q(`Лента идёт вправо со скоростью ${speed} м/с. Робот едет по ней влево со скоростью ${drift} м/с. На сколько метров он сместится за ${t} с относительно пола? Укажи проекцию на ось, направленную вправо.`,'м',-2*t,
          'Сначала сложи скорости со знаками. Затем умножь на время.',`(${speed} − ${drift}) · ${t} = ${f(-2*t)} м.`);
        return q(`Робот проехал по прямой от 0 до ${drift} м и вернулся к отметке 1 м. Найди весь путь.`,'м',2*drift-1,
          'Сложи длины двух участков.',`${drift} + ${drift-1} = ${2*drift-1} м.`);
      }
      case 'functions':{
        const t=k+2, v=k+1.5, x=4*v;
        if(!mode)return q(`Прямой участок графика начинается в точке (${t} с, ${x} м) и заканчивается в точке (${t+4} с, 0 м). Найди проекцию скорости.`,'м/с',-v,
          'Раздели изменение координаты на длительность участка.',`(0 − ${x}) / 4 = ${f(-v)} м/с.`);
        if(mode===1)return q(`Координата робота задана формулой x = ${x} − ${f(v)}t. Здесь метры и секунды. Чему равна координата через 6 с?`,'м',-2*v,
          'Подставь 6 вместо t. Не теряй знак.',`${x} − ${f(v)} · 6 = ${f(-2*v)} м.`);
        return q(`На графике x(t) прямая соединяет точки (${t} с, 0 м) и (${t+6} с, ${x} м). В какой момент координата равна ${x/2} м?`,'с',t+3,
          'Середина отрезка по высоте соответствует середине по времени.',`(${t} + ${t+6}) / 2 = ${t+3} с.`);
      }
      case 'mech3':{
        const v=3+k, t=3+k, gap=3*t;
        if(!mode)return q(`Лидер на ${gap} м впереди и едет со скоростью ${v} м/с. Второй едет за ним со скоростью ${v+3} м/с. Сколько секунд до встречи при постоянных скоростях?`,'с',t,
          'На сколько метров сокращается отставание за секунду?',`${gap} / (${v+3} − ${v}) = ${t} с.`);
        if(mode===1)return q(`Два робота едут навстречу друг другу со скоростями 2 и ${v} м/с. Между ними ${(v+2)*(t+2)} м. Через сколько секунд они встретятся?`,'с',t+2,
          'За каждую секунду расстояние сокращается на сумму путей обоих роботов.',`${(v+2)*(t+2)} / (2 + ${v}) = ${t+2} с.`);
        return q(`Гонщики едут в одну сторону. У первого фора ${gap} м и скорость ${v} м/с. Какая скорость нужна второму, чтобы поравняться через ${t} с?`,'м/с',v+3,
          'Сначала найди нужную разность скоростей.',`${v} + ${gap} / ${t} = ${v+3} м/с.`);
      }
      case 'mech4':{
        const a=k+1.5, t=k+2;
        if(!mode)return q(`За 4 с проекция скорости равномерно изменилась от −2 до ${f(-2-4*a)} м/с. Чему равна проекция ускорения?`,'м/с²',-a,
          'Вычти начальное значение вместе со знаком.',`(${f(-2-4*a)} − (−2)) / 4 = ${f(-a)} м/с².`);
        if(mode===1)return q(`В начале vₓ = −${2*t} м/с. Постоянное ускорение +2 м/с². Через сколько секунд тележка сменит направление?`,'с',t,
          'При развороте скорость проходит через ноль.',`−${2*t} + 2t = 0, откуда t = ${t} с.`);
        return q(`Начальная проекция скорости −3 м/с. Проекция ускорения постоянна и равна ${f(a)} м/с². Найди проекцию скорости через 4 с.`,'м/с',4*a-3,
          'К начальной скорости прибавь изменение за 4 секунды.',`−3 + ${f(a)} · 4 = ${f(4*a-3)} м/с.`);
      }
      case 'mech5':{
        const v=4+2*k,t=v/2;
        if(!mode)return q(`Скорость равномерно падает с ${v} до 0 м/с за ${t} с без разворота. Каков путь?`,'м',v*t/2,
          'Площадь под прямой образует треугольник.',`${v} · ${t} / 2 = ${v*t/2} м.`);
        if(mode===1)return q(`За 4 с проекция скорости равномерно изменилась от −${v} до 0 м/с. Найди проекцию перемещения.`,'м',-2*v,
          'График ниже оси времени. Учти знак площади.',`−${v} · 4 / 2 = −${2*v} м.`);
        return q(`За 3 с проекция скорости равномерно выросла с 2 до ${v} м/с. Чему равно перемещение вдоль оси?`,'м',1.5*(2+v),
          'Используй среднее начальной и конечной скоростей.',`(2 + ${v}) · 3 / 2 = ${1.5*(2+v)} м.`);
      }
      case 'mech6':{
        const v=8+2*k;
        const conditions=' Сопротивлением воздуха пренебреги. Прими g = 10 м/с².';
        if(!mode)return q(`Мяч бросили вверх со скоростью ${v} м/с. Через сколько секунд он окажется в верхней точке?`+conditions,'с',v/10,
          'На вершине скорость на мгновение равна нулю.',`${v} / 10 = ${f(v/10)} с.`);
        if(mode===1)return q(`Мяч падает из покоя в течение ${k+2} с. На сколько метров он опустится?`+conditions,'м',5*(k+2)**2,
          'При старте из покоя h = gt² / 2.',`5 · ${k+2}² = ${5*(k+2)**2} м.`);
        return q(`Скорость броска вверх ${v} м/с. Какова проекция скорости на направленную вверх ось через ${f(v/10+0.5)} с? Мяч ещё в полёте.`+conditions,'м/с',-5,
          'К начальной скорости прибавь изменение −gt.',`${v} − 10 · ${f(v/10+0.5)} = −5 м/с.`);
      }
    }
  }

  // A transfer task with a common clock, changing numbers and a physical check.
  function challenge(n){
    const v=[8,12,10,6][n%4], w=v-[3,4,2][n%3];
    const t=3+n%5, delay=[0.5,1.5,1][n%3], b=[2,2.5,4,2][n%4];
    const x=v*t, distance=v*delay+v*v/(2*b);
    const target=x+distance+[2,-1,0,3,-2][n%5];
    const gap=(v-w)*t;
    const situation=`Два робота едут в одну сторону по параллельным дорожкам. До начала торможения их скорости постоянны. А стартует из нуля со скоростью ${v} м/с, Б уже на ${gap} м впереди и едет со скоростью ${w} м/с. Как только А поравняется с Б, датчик отправит А команду тормозить.`;
    return {
      situation,
      tasks:[
        q('Через сколько секунд после старта А датчик отправит команду?', 'с',t,
          'Разрыв уменьшается со скоростью А относительно Б.',`${gap} / (${v} − ${w}) = ${t} с. В этот момент А на отметке ${x} м.`),
        q(`До начала торможения проходит ещё ${f(delay)} с. Затем скорость А равномерно снижается до нуля с ускорением −${f(b)} м/с². Сколько метров он пройдёт от отправки команды до остановки?`,'м',distance,
          'Разбей путь на два участка. Сначала прямоугольник под графиком скорости, затем треугольник.',`${v} · ${f(delay)} + ${v}² / (2 · ${f(b)}) = ${f(distance)} м.`),
        q(`Контрольная линия на отметке ${f(target)} м. Найди запас пути до неё в момент остановки А. Если он проехал за линию, запиши отрицательное число.`,'м',target-x-distance,
          'Из координаты линии вычти координату остановки. Не забудь путь до встречи.',`Координата остановки равна ${x} + ${f(distance)} = ${f(x+distance)} м. Запас ${f(target)} − ${f(x+distance)} = ${f(target-x-distance)} м.`)
      ],
      verdict:target>x+distance?'А остановится перед линией.':target===x+distance?'А остановится точно на линии.':'А проедет за линию. Команду нужно отправить раньше.'
    };
  }
  const key='engineering-motion-lab-v1';
  function load(read){
    const data={lessons:{},cards:{},last:null,bonus:null,recall:null,runs:0};
    try {
      const raw=JSON.parse(read(key)||'null');
      if(!raw)return data;
      if(idList.includes(raw.last))data.last=raw.last;
      if(Number.isSafeInteger(raw.runs)&&raw.runs>=0)data.runs=raw.runs;
      for(const id of idList){
        const c=raw.cards?.[id], d=raw.lessons?.[id];
        if(c && Number.isSafeInteger(c.due) && intervals[c.level] && Number.isInteger(c.level) &&
            Number.isSafeInteger(c.reviews) && c.reviews>=0) data.cards[id]=c;
        if(d && [1,2,3].includes(d.step))data.lessons[id]=d;
      }
      if(raw.recall && data.cards[raw.recall.id] && idList.includes(raw.recall.id) && typeof raw.recall.attempt==='object') data.recall=raw.recall;
      if(raw.bonus && [0,1,2,3].includes(raw.bonus.index) && raw.bonus.number===data.runs) data.bonus=raw.bonus;
    } catch { /* Missing or malformed optional draft must not disable the book. */ }
    return data;
  }
  function upcoming(data){
    const active=id=>id && data.lessons[id] && !data.lessons[id].done;
    return (active(data.last)&&data.last) || idList.find(active) || idList.find(id=>!data.cards[id]);
  }
  return {key,load,day,intervals,due,grade,finish,review,challenge,upcoming};
})();
