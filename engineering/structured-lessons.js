/* Structured textbook pilot. Drafts are explicitly labelled. */
(function(){
const root=document.getElementById('app');
const el=(tag,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n};
const button=(t,f)=>{const b=el('button',t);b.type='button';b.onclick=f;return b};
const card=()=>{const n=el('article');n.className='card';return n};
const get=async p=>{const r=await fetch('./content/'+p+'?v='+(['lessons/gm-lesson-reference.json','lessons/gm-lesson-functions.json'].includes(p)?'064':'062'));if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
function inline(parent,line){for(const [i,part] of line.split('$').entries()){if(i%2){const m=el('span');if(window.katex){try{window.katex.render(part,m,{throwOnError:true,trust:false,displayMode:line.trim()==='$'+part+'$'})}catch(e){m.textContent=part;m.title='Ошибка отображения формулы'}}else{m.textContent=part;m.title='Математический модуль не загрузился'}parent.append(m)}else parent.append(document.createTextNode(part))}}
function prose(parent,s){let table=null;for(const line of s.split(/\n+/)){if(line.startsWith('|')){const first=!table;if(first){table=el('table');table.style.width='100%';table.style.borderCollapse='collapse';parent.append(table)}const row=el('tr');for(const part of line.slice(1,-1).split('|')){const cell=el(first?'th':'td');cell.style.padding='8px';cell.style.borderBottom='1px solid #d5ded8';cell.style.textAlign='left';inline(cell,part.trim());row.append(cell)}table.append(row)}else{table=null;const p=el('p');inline(p,line);parent.append(p)}}}
function pythagoras(parent){
const cv=el('canvas');cv.width=640;cv.height=530;cv.style.width='100%';cv.style.height='auto';cv.setAttribute('aria-label','Квадраты на сторонах прямоугольного треугольника');const g=cv.getContext('2d'),out=el('div'),v=[4,3];parent.append(cv);
function draw(){g.clearRect(0,0,640,530);const k=135/Math.max(...v),a=v[0]*k,b=v[1]*k,A=[280-a/2,300],C=[280+a/2,300],B=[C[0],300-b];function poly(points,color){g.beginPath();points.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.fillStyle=color;g.fill();g.strokeStyle='#34483e';g.lineWidth=2;g.stroke()}function square(P,Q,dx,dy,color,label){const R=[Q[0]+dx,Q[1]+dy],S=[P[0]+dx,P[1]+dy];poly([P,Q,R,S],color);g.fillStyle='#192525';g.font='bold 20px sans-serif';g.textAlign='center';g.fillText(label,(P[0]+R[0])/2,(P[1]+R[1])/2+7)}square(A,C,0,a,'#dbeafe',v[0]**2+' м²');square(C,B,b,0,'#ffedd5',v[1]**2+' м²');square(A,B,-b,-a,'#dcfce7',v[0]**2+v[1]**2+' м²');poly([A,C,B],'#ffffff');g.beginPath();g.moveTo(C[0]-12,C[1]);g.lineTo(C[0]-12,C[1]-12);g.lineTo(C[0],C[1]-12);g.stroke();out.replaceChildren();prose(out,'$'+v[0]+'^2+'+v[1]+'^2='+ (v[0]**2+v[1]**2)+'$');prose(out,'$AB=\\sqrt{'+(v[0]**2+v[1]**2)+'}\\approx '+Math.hypot(...v).toFixed(2)+'\\text{ м}$')}
v.forEach((n,i)=>{const l=el('label',i?'Вертикальный катет: ':'Горизонтальный катет: '),val=el('strong',n+' м'),input=el('input');input.type='range';input.min=2;input.max=6;input.value=n;input.style.width='100%';input.oninput=()=>{v[i]=Number(input.value);val.textContent=v[i]+' м';draw()};l.append(val,input);parent.append(l)});parent.append(out);draw()}
function model(parent,id){
const axis=id==='gm-number-line',distance=id==='gm-plane-distance';if(!axis&&!distance&&id!=='gm-coordinate-plane')return;
const v=axis?[3,0]:distance?[1,1,5,4]:[0,-5],labels=axis?['Положение робота','Положение начала отсчёта']:distance?['A: x','A: y','B: x','B: y']:['x','y'];
const canvas=el('canvas');canvas.width=640;canvas.height=axis?180:520;canvas.style.width='100%';canvas.style.height='auto';canvas.setAttribute('aria-label','Координатная модель');const out=el('p');out.setAttribute('aria-live','polite');parent.append(canvas);
const ctx=canvas.getContext('2d');function draw(){const w=640,h=canvas.height,cx=320,cy=h/2,k=40;ctx.clearRect(0,0,w,h);ctx.fillStyle='#f8faf7';ctx.fillRect(0,0,w,h);ctx.font='16px sans-serif';ctx.strokeStyle='#a5b3aa';ctx.fillStyle='#263e35';function line(a,b,c,d){ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke()}function dot(x,y,name,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.fill();ctx.fillText(name,x+12,y-12)}
if(axis){line(30,cy,610,cy);for(let n=-6;n<=6;n++){let x=cx+n*k;line(x,cy-5,x,cy+5);ctx.fillText(String(n-v[1]),x-8,cy+25)}dot(cx+v[1]*k,cy,'O','#a56b20');dot(cx+v[0]*k,cy-25,'Робот','#28785e');out.textContent='Координата: '+(v[0]-v[1])+' м; расстояние: '+Math.abs(v[0]-v[1])+' м'}else{for(let n=-5;n<=5;n++){ctx.strokeStyle='#d5ded8';line(cx+n*k,cy-200,cx+n*k,cy+200);line(cx-200,cy+n*k,cx+200,cy+n*k);if(n){ctx.fillStyle='#263e35';ctx.fillText(n,cx+n*k,cy+18);ctx.fillText(n,cx-22,cy-n*k)}}ctx.strokeStyle='#263e35';line(cx-220,cy,cx+220,cy);line(cx,cy-220,cx,cy+220);ctx.fillText('x, м',cx+225,cy);ctx.fillText('y, м',cx+8,cy-220);let a=distance?[v[0],v[1]]:[0,0],b=distance?[v[2],v[3]]:v;let x=cx+a[0]*k,y=cy-a[1]*k,X=cx+b[0]*k,Y=cy-b[1]*k;ctx.strokeStyle='#a56b20';ctx.setLineDash([6,4]);line(x,y,X,y);line(X,y,X,Y);ctx.setLineDash([]);ctx.strokeStyle='#28785e';line(x,y,X,Y);dot(x,y,distance?'A':'O','#28785e');dot(X,Y,distance?'B':'Робот','#a56b20');out.textContent='По прямой: '+Math.hypot(b[0]-a[0],b[1]-a[1]).toFixed(2).replace('.',',')+' м; вдоль осей: '+(Math.abs(b[0]-a[0])+Math.abs(b[1]-a[1]))+' м'}}
v.forEach((n,i)=>{const l=el('label',labels[i]+': '),val=el('span',String(n)),r=el('input');r.type='range';r.min=-5;r.max=5;r.step=1;r.value=n;r.style.width='100%';l.append(val,r);r.oninput=()=>{v[i]=Number(r.value);val.textContent=r.value;draw()};parent.append(l)});parent.append(out);draw()}
async function open(){sectionStart('learn','Положение тела и координаты');root.replaceChildren(el('p','Загрузка урока…'));const marker=root.firstChild;try{const [lesson,tasks]=await Promise.all([get('lessons/gm-lesson-coordinates.json'),get('tasks/gm-coordinates.json')]);if(root.firstChild!==marker)return;root.replaceChildren();const head=card();head.append(el('h2',lesson.title),el('p','Глава «Графики и движение» · 10 класс · Математика + физика · 30–40 минут'));root.append(head);for(const s of lesson.sections){const c=card();c.append(el('h3',s.title));if(s.modelId)model(c,s.modelId);if(s.id==='plane-distance'){const parts=s.markdown.split('Шаг 2.');prose(c,parts[0]);prose(c,'Робот может проехать 4 метра вправо и 3 метра вверх. Эти отрезки — катеты прямоугольного треугольника, а прямой путь AB — его гипотенуза. Площадь квадрата на гипотенузе равна сумме площадей квадратов на катетах. Изменяй длины катетов и сравни площади.');pythagoras(c);prose(c,'Шаг 2.'+parts[1])}else prose(c,s.markdown);if(s.id==='routes'){const o=el('p');c.append(button('Проверить гипотезу',()=>{o.textContent='Длины совпадают, если x или y у обеих точек одинаковы, в том числе когда точки совпадают.'}),o)}if(s.id==='engineering'){const cv=el('canvas');cv.width=640;cv.height=500;cv.style.width='100%';cv.style.height='auto';cv.setAttribute('aria-label','Робот и три зарядные станции');const g=cv.getContext('2d'),X=x=>240+40*x,Y=y=>420-40*y;g.fillStyle='#f8faf7';g.fillRect(0,0,640,500);g.font='17px sans-serif';for(let x=-5;x<=7;x++){g.strokeStyle=x===0?'#34483e':'#d5ded8';g.beginPath();g.moveTo(X(x),Y(-1));g.lineTo(X(x),Y(9));g.stroke();g.fillStyle='#34483e';g.fillText(x,X(x),Y(0)+20)}for(let y=-1;y<=9;y++){g.strokeStyle=y===0?'#34483e':'#d5ded8';g.beginPath();g.moveTo(X(-5),Y(y));g.lineTo(X(7),Y(y));g.stroke();g.fillStyle='#34483e';g.fillText(y,X(0)-22,Y(y))}for(const [name,x,y] of [['R',2,1],['A',5,5],['B',-3,1],['C',2,8]]){g.fillStyle=name==='R'?'#28785e':'#a56b20';g.beginPath();g.arc(X(x),Y(y),8,0,Math.PI*2);g.fill();g.fillText(name+' ('+x+';'+y+')',X(x)+10,Y(y)-10)}const picks=['A','B','C'].map(name=>{const l=el('label'),i=el('input');i.type='checkbox';l.append(i,document.createTextNode(' Станция '+name));c.append(l);return i});const feedback=el('p');feedback.setAttribute('aria-live','polite');c.append(button('Проверить решение',()=>{feedback.textContent=picks[0].checked&&picks[1].checked&&!picks[2].checked?'Верно: A и B.':'Проверь расстояния до каждой станции.'}),feedback,el('p','Дополнительная задача: если робот может двигаться только вдоль координатных осей, какую станцию ему следует выбрать?'));const detail=el('details');detail.append(el('summary','Посмотреть решение'));prose(detail,'По прямой: $RA=5$ м, $RB=5$ м, $RC=7$ м. Доступны A и B.\nВдоль осей: 7, 5 и 7 м соответственно. Доступна только B.');c.insertBefore(cv,picks[0].parentNode);c.append(detail)}root.append(c);if(s.kind==='self-check'){root.append(el('h3','Уровень I. Понимание'));for(const [question,options,correct,explanation] of [['Координата робота равна −7 м. Каково расстояние до начала отсчёта?',['−7 м','7 м','0 м'],1,'Расстояние равно модулю координаты.'],['Робот не двигался, но начало отсчёта перенесли. Может ли измениться его координата?',['Да','Нет'],0,'Координата зависит от начала отсчёта.'],['В какой четверти находится точка (−3; 5)?',['I','II','III','IV'],1,'x отрицателен, y положителен.'],['Можно ли определить положение точки на плоскости, зная только расстояние до начала отсчёта?',['Да','Нет'],1,'В общем случае все точки окружности с данным радиусом имеют одинаковое расстояние до начала.']]){const q=card(),out=el('p');out.setAttribute('aria-live','polite');q.append(el('h3',question));options.forEach((option,i)=>q.append(button(option,()=>{out.textContent=(i===correct?'Верно. ':'Неверно. ')+explanation})));q.append(out);root.append(q)}root.append(el('h3','Уровень II. Расчёты'));for(const t of tasks.filter(t=>s.taskIds.includes(t.id))){const q=card(),i=el('input'),o=el('p');i.type='text';i.inputMode='decimal';i.placeholder='Числовой ответ';o.setAttribute('aria-live','polite');q.append(el('p',t.question),i,button('Проверить',()=>{const n=parseStudentNumber(i.value);o.textContent=!Number.isFinite(n)?'Введите число.':(Math.abs(n-t.answer)<1e-8?'Верно. ':'Неверно. ')+t.explanation}),o);root.append(q)}}}root.append(button('Следующий урок: механическое движение',reference))}catch(e){if(root.firstChild===marker){root.replaceChildren(el('p','Не удалось загрузить урок.'),button('Повторить',open),button('← Учебник',routeResources))}}}

function motionPractice(kind){
 const c=card();c.append(el('h3',kind==='displacement'?'От графика к перемещению и пути':'От графика к скорости'));
 c.append(el('p','Самостоятельная авторская задача. Испытательный робот движется вдоль оси Ox. График один и тот же в двух уроках.'));
 const pts=[[0,-6],[3,-6],[7,6],[11,-2]], svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 380 240');svg.setAttribute('role','img');svg.setAttribute('aria-label','График x(t): координата −6 м до 3 с, затем растёт до 6 м к 7 с, затем снижается до −2 м к 11 с.');svg.style.width='100%';svg.style.maxWidth='560px';svg.style.height='auto';svg.style.display='block';
 const X=t=>49+t*25,Y=x=>111-x*12;
 function shape(tag,attrs,txt){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(txt!==undefined)n.textContent=txt;svg.append(n);return n}
 const line=(a,b,d,e,color,w=1)=>shape('line',{x1:a,y1:b,x2:d,y2:e,stroke:color,'stroke-width':w});
 const lab=(x,y,v,anchor='middle')=>shape('text',{x,y,'font-size':12,fill:'#263e35','text-anchor':anchor},v);
 for(let t=0;t<=11;t++){line(X(t),Y(6),X(t),Y(-6),'#d5ded8');lab(X(t),Y(-6)+17,t)}
 for(let x=-6;x<=6;x+=2){line(X(0),Y(x),X(11),Y(x),'#d5ded8');lab(X(0)-8,Y(x)+4,x,'end')}
 line(X(0),Y(-6),X(0),Y(6)-7,'#34483e',1.5);line(X(0),Y(0),X(11)+10,Y(0),'#34483e',1.5);lab(19,19,'x, м','start');lab(350,Y(-6)+33,'t, с','end');
 shape('polyline',{points:pts.map(([t,x])=>X(t)+','+Y(x)).join(' '),fill:'none',stroke:'#28785e','stroke-width':3,'stroke-linejoin':'round'});
 for(const [t,x] of pts)shape('circle',{cx:X(t),cy:Y(x),r:3.7,fill:'#28785e'});
 c.append(svg);
 function exercise(id,question,expected,hint,solution,diagnose,unit){
  const q=el('div'),form=el('form'),label=el('label',question),i=el('input'),sign=button('±',()=>{i.value=/^[-−]/.test(i.value.trim())?i.value.trim().slice(1):'−'+i.value.trim().replace(/^\+/,'');i.focus()}),check=el('button','Проверить'),out=el('p'),details=el('details'),sol=el('details');
  i.id='motion-'+id;i.type='text';i.inputMode='decimal';i.autocomplete='off';i.placeholder='Ответ, '+unit;i.style.maxWidth='12em';label.htmlFor=i.id;sign.setAttribute('aria-label','Поставить или убрать знак минус');check.type='submit';out.setAttribute('aria-live','polite');
  form.append(label,el('br'),i,sign,check);details.append(el('summary','Подсказка'),el('p',hint));sol.append(el('summary','Разбор'),el('p',solution));q.append(form,out,details,sol);c.append(q);
  const key='engineering-motion-practice-'+id;
  try{if(localStorage.getItem(key)==='ok')out.textContent='Упражнение уже решено.'}catch{}
  form.onsubmit=e=>{e.preventDefault();const raw=i.value.trim().replace(/[−–]/g,'-').replace(',','.');if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)){out.textContent='Введи число без единицы измерения.';return}const n=Number(raw);if(!Number.isFinite(n)){out.textContent='Введи число.';return}if(Math.abs(n-expected)<1e-8){out.textContent='Верно! '+solution;try{localStorage.setItem(key,'ok')}catch{}}else{out.textContent=diagnose(n)}};
 }
 if(kind==='displacement'){
  exercise('dx','1. Найди проекцию перемещения за 0–11 с.',4,'Вычти начальную координату из конечной, учитывая знаки.','Δx = −2 − (−6) = +4 м.',n=>n===20?'Ты нашёл путь, а здесь нужно перемещение.':n===-4?'Проверь порядок вычитания: конечная минус начальная.':'Прочти x(0) и x(11) на графике.','м');
  exercise('path','2. Найди полный путь за 0–11 с.',20,'Раздели движение на участки покоя, движения вперёд и назад.','s = 0 + 12 + 8 = 20 м.',n=>n===4?'Это проекция перемещения. Путь учитывает весь маршрут.':'Сложи модули изменений координаты на трёх участках.','м');
 }else{
  c.append(el('p','На прямом участке графика x(t) скорость постоянна. Проекция скорости равна изменению координаты, делённому на время: vₓ = Δx/Δt. Наклон вниз означает отрицательную проекцию, а не отрицательный модуль скорости.'));
  exercise('velocity','Найди vₓ на участке от 7 до 11 с.',-2,'Прочти координаты на концах выбранного участка. Найди Δx и Δt.','vₓ = (−2 − 6)/(11 − 7) = −2 м/с.',n=>n===2?'Модуль верен, но тело движется против оси Ox: учти знак.':n===-8?'Это изменение координаты. Раздели его на время.':'Проверь две точки и длительность интервала.','м/с');
 }
 const a=el('a',kind==='displacement'?'Решить задачу ЕГЭ: вариант 29, № 1 →':'Решить задачу ЕГЭ: вариант 30, № 1 →');
 a.href='./physics-daily/?v=14&task='+(kind==='displacement'?'29-1':'30-1');a.style.display='inline-block';a.style.marginTop='12px';a.style.fontWeight='700';
 c.append(el('p','Теперь перенеси навык на проверенную задачу в банке ЕГЭ. Вход не требуется.'),a);
 root.append(c);
}

function referenceModel(parent,walk){const cv=el('canvas');cv.width=640;cv.height=250;cv.style.width='100%';cv.style.height='auto';const g=cv.getContext('2d'),out=el('div'),label=el('label','Время: '),val=el('strong','0 с'),slider=el('input');slider.type='range';slider.min=0;slider.max=walk?9:5;slider.step=0.1;slider.value=0;slider.style.width='100%';let frame=0;function draw(){const t=Number(slider.value),x=walk?(t<=6?2+t:14-t):3,train=10*t;val.textContent=t.toFixed(1)+' с';g.clearRect(0,0,640,250);g.fillStyle='#f8faf7';g.fillRect(0,0,640,250);const k=walk?42:8,base=walk?70:60,origin=frame&&!walk?train:0;const X=n=>base+(n-origin)*k;g.strokeStyle='#34483e';g.beginPath();g.moveTo(20,185);g.lineTo(620,185);g.stroke();g.font='17px sans-serif';g.fillStyle='#34483e';for(let n=0;n<=(walk?12:65);n+=walk?1:10){const p=base+n*k;g.fillText(n,p,210);g.beginPath();g.moveTo(p,180);g.lineTo(p,190);g.stroke()}const start=walk?0:train;g.fillStyle='#dbeafe';g.fillRect(X(start),65,10*k,90);g.strokeRect(X(start),65,10*k,90);g.fillStyle='#28785e';g.beginPath();g.arc(X(start+x),110,10,0,Math.PI*2);g.fill();g.fillStyle='#192525';g.fillText('Пассажир',Math.min(530,Math.max(10,X(start+x)-35)),45);out.textContent=walk?'Координата: '+x.toFixed(1)+' м; путь: '+t.toFixed(1)+' м; перемещение: '+(x-2).toFixed(1)+' м':'Система: '+(frame?'вагон':'станция')+'; координата: '+(frame?x:train+x).toFixed(1)+' м'}parent.append(cv);if(!walk)parent.append(button('Относительно станции',()=>{frame=0;draw()}),button('Относительно вагона',()=>{frame=1;draw()}));label.append(val,slider);parent.append(label,out);slider.oninput=draw;draw()}
async function reference(){sectionStart('learn','Механическое движение');root.replaceChildren(el('p','Загрузка урока…'));const marker=root.firstChild;try{const [lesson,tasks]=await Promise.all([get('lessons/gm-lesson-reference.json'),get('tasks/gm-reference.json')]);if(root.firstChild!==marker)return;root.replaceChildren();const h=card();h.append(el('h2','2. '+lesson.title),el('p','Глава «Графики и движение» · 10 класс · 30–40 минут'),button('Повторить координаты — урок 1',open));root.append(h);for(const section of lesson.sections){const c=card();c.append(el('h3',section.title));prose(c,section.markdown);if(section.id==='model')referenceModel(c,false);if(section.id==='example')referenceModel(c,true);if(section.id==='check'){for(const t of tasks){const q=el('div'),o=el('p');q.append(el('p',t.question));if(typeof t.answer==='number'){const i=el('input');i.type='text';i.inputMode='decimal';q.append(i,button('Проверить',()=>{const n=parseStudentNumber(i.value);o.textContent=!Number.isFinite(n)?'Введите число.':(Math.abs(n-t.answer)<1e-8?'Верно. ':'Неверно. ')+t.explanation}))}else{const opts=t.id==='gm-ref-01'?['Относительно вагона','Относительно станции']:['Да','Нет'];for(const opt of opts)q.append(button(opt,()=>{o.textContent=(opt===t.answer?'Верно. ':'Неверно. ')+t.explanation}))}q.append(o);c.append(q)}}root.append(c)}motionPractice('displacement');root.append(button('← Урок 1. Координаты',open),button('Следующий урок: функции и графики',functionsLesson))}catch(e){if(root.firstChild===marker)root.replaceChildren(el('p','Не удалось загрузить урок.'),button('Повторить',reference))}}
function functionModel(parent,measured=false){const cv=el('canvas');cv.width=640;cv.height=measured?390:480;cv.style.width='100%';cv.style.height='auto';cv.setAttribute('aria-label','График координаты от времени');const g=cv.getContext('2d'),out=el('p'),v=el('input'),target=el('input');v.type=target.type='range';v.min=0;v.max=6;v.step=.1;v.value=1;target.min=0;target.max=7;target.step=.5;target.value=4;const x=t=>t<=2?2+2*t:t<=4?6:14-2*t;function draw(){const t=Number(v.value),z=Number(target.value),X=t=>65+t*85,Y=n=>330-n*(measured?15:38);g.clearRect(0,0,640,cv.height);g.fillStyle='#f8faf7';g.fillRect(0,0,640,cv.height);g.font='17px sans-serif';function line(a,b,c,d,color,w=1){g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()}for(let i=0;i<=6;i++){line(X(i),25,X(i),330,'#d5ded8');g.fillStyle='#34483e';g.fillText(i,X(i)-5,352)}for(let i=0;i<=(measured?18:8);i+=measured?2:1){line(65,Y(i),575,Y(i),'#d5ded8');g.fillText(i,30,Y(i)+5)}line(65,25,65,330,'#34483e',2);line(65,330,590,330,'#34483e',2);g.fillText('x, м',12,20);g.fillText('t, с',580,355);function dot(a,b,color){g.fillStyle=color;g.beginPath();g.arc(X(a),Y(b),6,0,Math.PI*2);g.fill()}if(measured){[2,3,5,8,12,17].forEach((n,i)=>dot(i,n,'#28785e'));return}for(const [a,b] of [[0,2],[2,4],[4,6]])line(X(a),Y(x(a)),X(b),Y(x(b)),'#28785e',4);line(X(0),Y(z),X(6),Y(z),'#b45309',2);line(X(t),330,X(t),Y(x(t)),'#2563eb',2);line(65,Y(x(t)),X(t),Y(x(t)),'#2563eb',2);dot(t,x(t),'#2563eb');if(z>=2&&z<6){dot((z-2)/2,z,'#b45309');dot((14-z)/2,z,'#b45309')}if(z===6)line(X(2),Y(6),X(4),Y(6),'#b45309',5);line(65,420,575,420,'#34483e',2);for(let n=0;n<=7;n++){const p=65+n*70;line(p,415,p,425,'#34483e');g.fillStyle='#34483e';g.fillText(n,p,448)}g.fillStyle='#2563eb';g.fillRect(65+x(t)*70-12,388,24,28);g.fillText('Прямая траектория робота',65,380);out.textContent='t = '+t.toFixed(1)+' с; x = '+x(t).toFixed(1)+' м. Координата '+z+' м: '+(z===6?'весь интервал 2–4 с':z>=2&&z<6?'t = '+((z-2)/2)+' и '+((14-z)/2)+' с':'не достигается')}parent.append(cv);if(!measured){const l=el('label','Момент времени, с'),l2=el('label','Найти моменты достижения координаты, м');v.style.width=target.style.width='100%';l.append(v);l2.append(target);parent.append(l,l2,out);v.oninput=target.oninput=draw}draw()}
async function functionsLesson(){sectionStart('learn','Функции, графики и скорость');root.replaceChildren(el('p','Загрузка урока…'));const marker=root.firstChild;try{const [lesson,tasks]=await Promise.all([get('lessons/gm-lesson-functions.json'),get('tasks/gm-functions.json')]);if(root.firstChild!==marker)return;root.replaceChildren();const h=card();h.append(el('h2','3. '+lesson.title),el('p','Глава «Графики и движение» · 10 класс · Математика + физика · 30–40 минут'),button('Повторить системы отсчёта — урок 2',reference));root.append(h);for(const section of lesson.sections){const c=card();c.append(el('h3',section.title));prose(c,section.markdown);if(section.id==='intro')functionModel(c,true);if(section.id==='model'||section.id==='check')functionModel(c);if(section.id==='check')for(const t of tasks){const q=el('div'),i=el('input'),o=el('p');i.type='text';i.inputMode='decimal';i.placeholder='Числовой ответ';q.append(el('p',t.question),i,button('Проверить',()=>{const n=parseStudentNumber(i.value);o.textContent=!Number.isFinite(n)?'Введите число.':(Math.abs(n-t.answer)<1e-8?'Верно. ':'Неверно. ')+t.explanation}),o);c.append(q)}root.append(c)}motionPractice('velocity');root.append(button('← Урок 2. Системы отсчёта',reference),button('Дальше · равномерное движение и погоня',()=>microOpen('mech3')),button('Квадратичная функция',()=>openBookEntry({id:'quadratic',micro:false})))}catch(e){if(root.firstChild===marker)root.replaceChildren(el('p','Не удалось загрузить урок.'),button('Повторить',functionsLesson))}}
function accelerationLesson(){
 sectionStart('learn','Ускорение: скорость изменения скорости');root.replaceChildren();
 const add=(title,body)=>{const c=card();c.append(el('h3',title));prose(c,body);root.append(c);return c};
 const h=card();h.append(el('h2','Ускорение: скорость изменения скорости'),el('p','Глава «Графики и движение» · 10 класс · Математика + физика · 20–30 минут'),button('Повторить наклон графика x(t)',functionsLesson));root.append(h);
 const pred=add('1. Кто быстрее меняет скорость?','На прямой дорожке ты катишь тележку А из состояния покоя. За 2 с она набирает 4 м/с. Рядом тележка В за те же 2 с замедляется с 8 до 4 м/с. Обе едут вправо, скорость каждой меняется равномерно. У какой тележки за секунду сильнее меняется показание спидометра? Выбери ответ и проверь его по показаниям через секунду.');
 const feedback=el('p');feedback.setAttribute('aria-live','polite');for(const [label,msg] of [['А','Не совсем: сравни изменения скоростей, а не их значения.'],['В','Большая скорость не означает большее ускорение. Сравни изменения за 2 с.'],['Одинаковый','Верно! Изменения +4 и −4 м/с за одинаковые 2 с дают равные модули.']])pred.append(button(label,()=>{feedback.textContent=msg}));pred.append(feedback);
 const theory=add('2. От изменения к формуле','Запиши три показания через равные интервалы в 1 с. Для А это 0, 2, 4 м/с. Для В — 8, 6, 4 м/с. В середине опыта В движется втрое быстрее, но показания меняются одинаково сильно. Как записать различие между разгоном и торможением?\nНаправим ось вправо. Вычтем начальное значение из конечного. Для А получим 4 − 0 = +4 м/с, для В получим 4 − 8 = −4 м/с. Разделим каждое изменение на 2 с. За секунду у А прибавляется 2 м/с, у В столько же убывает. Эти числа со знаком, +2 и −2 м/с², и есть проекции ускорения тележек.\nСкорость — вектор: он имеет модуль и направление. Ускорение характеризует изменение этого вектора. Если машина поворачивает, вектор скорости меняется даже при неизменном показании спидометра.\nНа прямой выберем ось Ox. Знак vₓ говорит о направлении движения, знак aₓ — о направлении изменения скорости.\nСредняя проекция ускорения на интервале от t₁ до t₂: $a_{x,\\text{ср}}=\\frac{v_{2x}-v_{1x}}{t_2-t_1}$. При постоянном ускорении это также его значение в каждый момент.\nЕдиница: (м/с)/с = м/с². Если aₓ = +2 м/с², каждую секунду проекция скорости растёт на 2 м/с; при aₓ = −2 м/с² она уменьшается на 2 м/с.\nВ предыдущем уроке наклон x(t) давал vₓ. Теперь наклон vₓ(t) даёт aₓ. Высота линии — скорость, а наклон — ускорение. Пусть отсчёт начинается при t = 0. Умножим обе части aₓ = (vₓ − v₀ₓ)/t на время t. Получим vₓ − v₀ₓ = aₓt. Прибавим начальную проекцию скорости v₀ₓ к обеим частям и получим $v_x(t)=v_{0x}+a_xt$ (при t₀ = 0). Это линейная функция: начальная скорость задаёт свободный член, ускорение — коэффициент наклона.');
 const compare=add('3. Сравни два графика','Предскажи, чему будет равно ускорение В, если за те же 2 с она замедлится с 8 до 2 м/с. Изменяй конечную скорость тележки В. Линии построены на одной шкале, поэтому наклоны можно сравнивать. Перемести ползунок времени и проверь, что скорость тележки А и её ускорение — разные величины.');
 const graph=document.createElementNS('http://www.w3.org/2000/svg','svg');graph.setAttribute('viewBox','0 0 360 260');graph.setAttribute('role','img');graph.setAttribute('aria-label','Два графика проекции скорости от времени');graph.style.width='100%';graph.style.maxWidth='560px';compare.append(graph);
 const end=el('input'),time=el('input'),endLabel=el('label','Конечная скорость В: '),timeLabel=el('label','Момент времени: '),endValue=el('strong'),timeValue=el('strong'),read=el('p');end.type=time.type='range';end.id='accel-end';time.id='accel-time';endLabel.htmlFor=end.id;timeLabel.htmlFor=time.id;end.min=-8;end.max=12;end.step=1;end.value=4;time.min=0;time.max=2;time.step=.25;time.value=1;end.style.width=time.style.width='100%';read.setAttribute('aria-live','polite');endLabel.append(endValue,end);timeLabel.append(timeValue,time);compare.append(endLabel,timeLabel,read);
 const fmt=n=>Number(n.toFixed(2)).toLocaleString('ru-RU');function draw(){const e=Number(end.value),t=Number(time.value),a=(e-8)/2;endValue.textContent=fmt(e)+' м/с';timeValue.textContent=fmt(t)+' с';drawFreeGraph(graph,{lines:[{pts:[[0,0],[2,4]]},{pts:[[0,8],[2,e]]}],bounds:[0,2,-8,12],mark:null},['','','','','','','','t, с','vₓ, м/с']);const X=48+298*t/2,Y=v=>217-201*(v+8)/20;const cursor=document.createElementNS('http://www.w3.org/2000/svg','path');cursor.setAttribute('d','M'+X+' 16V217');cursor.setAttribute('stroke','#43574e');cursor.setAttribute('stroke-dasharray','4 3');graph.append(cursor);for(const [v,color] of [[2*t,'#215c49'],[8+a*t,'#c58235']]){const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');dot.setAttribute('cx',X);dot.setAttribute('cy',Y(v));dot.setAttribute('r','5');dot.setAttribute('fill',color);dot.setAttribute('stroke','white');graph.append(dot)}read.textContent='Зелёная А: vₓ = '+fmt(2*t)+' м/с, aₓ = +2 м/с². Оранжевая В: vₓ = '+fmt(8+a*t)+' м/с, aₓ = '+fmt(a)+' м/с².'};end.oninput=time.oninput=draw;draw();
 const modelCard=add('4. Опыт: минус не всегда означает торможение','Выбери положительное направление вправо. Запусти тележку, движущуюся влево: v₀ₓ = −2 м/с, v₂ₓ = −6 м/с. Предскажи, становятся ли расстояния между равноотстоящими по времени отметками больше или меньше.\nУскорение отрицательно, но модуль скорости растёт: тележка разгоняется влево. Если знаки vₓ и aₓ одинаковы, модуль скорости растёт; если противоположны — уменьшается до возможной остановки. В момент остановки при постоянном ненулевом ускорении знак aₓ определяет направление последующего движения.');
 const modelBox=el('div');modelBox.className='mechanicsModel';modelCard.append(modelBox);engineeringMotion('a',[-2,-6],modelBox);
 const practice=add('5. Самостоятельная практика','Это авторские задачи. Вводи проекцию ускорения со знаком, без единицы измерения.');
 function check(id,prompt,answer,hint,solution){const form=el('form'),l=el('label',prompt),i=el('input'),sign=button('±',()=>{i.value=/^[-−]/.test(i.value.trim())?i.value.trim().slice(1):'−'+i.value.trim().replace(/^\+/,'');i.focus()}),b=el('button','Проверить'),o=el('p'),d=el('details');i.id='accel-'+id;i.type='text';i.inputMode='decimal';i.autocomplete='off';i.placeholder='Ответ, м/с²';i.style.maxWidth='12em';l.htmlFor=i.id;b.type='submit';sign.setAttribute('aria-label','Поставить или убрать знак минус');o.setAttribute('aria-live','polite');d.append(el('summary','Подсказка'),el('p',hint));form.append(l,el('br'),i,sign,b);practice.append(form,o,d);const key='engineering-accel-'+id;try{if(localStorage.getItem(key)==='ok')o.textContent='Упражнение уже решено.'}catch{}form.onsubmit=e=>{e.preventDefault();const raw=i.value.trim().replace(/[−–]/g,'-').replace(',','.');if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)){o.textContent='Введи число без единицы измерения.';return}const n=Number(raw);if(Math.abs(n-answer)<1e-8){o.textContent='Верно! '+solution;try{localStorage.setItem(key,'ok')}catch{}}else o.textContent=n===-answer&&answer!==0?'Модуль верен. Теперь проверь знак: конечная проекция минус начальная.':'Проверь изменение проекции скорости и раздели на время.'}}
 check('negative','Тележка движется влево: v₀ₓ = −1 м/с, через 4 с vₓ = −7 м/с. Найди aₓ.',-1.5,'Вычти −1 из −7, затем раздели на 4.','(−7 − (−1))/4 = −1,5 м/с². Модуль скорости растёт.');
 check('fast','По прямой движется поезд с постоянной скоростью 30 м/с. Найди aₓ за 5 с.',0,'Скорость не меняется.','(30 − 30)/5 = 0 м/с².');
 const transfer=add('6. Перенос в ЕГЭ','Прежде чем считать, прочти подпись вертикальной оси. Если отложена координата, наклон даёт проекцию скорости. В этой задаче отложена сама проекция скорости. Какую величину теперь показывает наклон?');
 const link=el('a','Решить задачу ЕГЭ: вариант 2, № 1 →');link.href='./physics-daily/?v=14&task=2-1';link.style.fontWeight='700';transfer.append(link);const source=add('Источники','П. Г. Хьюитт, Conceptual Physics, 12-е изд., гл. 3, §3.4 (сверено по цифровому оригиналу): различие скорости и ускорения.\nГ. Я. Мякишев, Б. Б. Буховцев, Н. Н. Сотский, Физика. 10 класс, 19-е изд., 2010, §§11–13: векторное определение, единицы, линейная зависимость скорости. Примеры и графики этого урока авторские.');
 root.append(button('← Учебник',routeResources),button('Дальше · как рассчитать тормозной путь',()=>openBookEntry({id:'mech5',micro:true})));
}

// One table of contents; updated lessons replace older duplicate entries.
// The same ID-only association index is used by the textbook and bank.
const EGE=window.ENGINEERING_TASK_LINKS||{names:{},byLesson:{}};
let practiceTicket=0;
function appendTopicPractice(id){
 const tasks=EGE.byLesson[id]||[];
 if(!tasks.length)return;
 if(root.querySelector('#ege-topic-practice'))return;
 const c=card();c.id='ege-topic-practice';c.append(el('h3','Задачи ЕГЭ по этой теме'));
 const p=el('p',tasks.length+' '+ruPlural(tasks.length,'задача','задачи','задач')+' из разных вариантов. В тренировке они идут последовательно; можно вернуться к теории и продолжить.');
 const note=el('small','Подборка по связанным темам; часть уроков пока даёт только базу для решения.');
 const a=el('a','Решать все задачи по теме · '+tasks.length+' →');a.href='./physics-daily/?v=14&topic='+encodeURIComponent(id);a.className='primary';a.style.display='block';a.style.textAlign='center';a.style.borderRadius='10px';a.style.padding='12px';a.style.margin='10px 0';a.style.color='white';a.style.background='#183b32';a.style.textDecoration='none';c.append(p,a,note);root.append(c);
}
// Keep each experiment in its own existing lesson and preserve bank return links.
let nextIntent='';
function readMotionLesson(id,intent=''){
 const e=bookEntries().find(entry=>entry.id===id);
 if(!e)return;
 bookChapterOpen=unifiedGroups.findIndex(([,ids])=>ids.includes(id));
 nextIntent=intent;
 try{return openBookEntry(e)}finally{nextIntent=''}
}
window.readMotionLesson=readMotionLesson;
const motion=window.MotionInline?.create({
 open:readMotionLesson,
 bank:task=>'./physics-daily/?v=14&task='+encodeURIComponent(task),
 warning:storageWarning
});
function rememberLessonURL(id){
 try{
   const url=new URL(location.href);
   if(id)url.searchParams.set('lesson',id);
   else url.searchParams.delete('lesson');
   if(url.href!==location.href)history.replaceState(history.state,'',url);
 }catch{}
}
function withTopicPractice(original,idSelector){return function(...args){
 const id=typeof idSelector==='function'?idSelector(...args):idSelector;
 const linked=motion?.knows(id), intent=nextIntent;
 const ownNav=linked && navDepth===0;
 if(ownNav){
   if(!navRestoring){rememberBeforeLeaving();recordNav('readMotionLesson',[id])}
   navDepth++;
 }
 let result;
 try{result=original.apply(this,args)}
 finally{if(ownNav){navDepth--;updateBack()}}
 const ticket=++practiceTicket;
 if(linked)rememberLessonURL(id);
 else if(new URLSearchParams(location.search).has('lesson'))rememberLessonURL(id);
 const append=()=>{
   if(ticket!==practiceTicket || root.textContent.includes('Не удалось загрузить урок'))return;
   if(linked && root.firstElementChild && !root.querySelector('.mc-inline')){
     motion.attach(root.firstElementChild,id,intent);
   }
   appendTopicPractice(id);
 };
 if(result&&typeof result.then==='function')result.then(append);else append();
 return result;
}}
open=withTopicPractice(open,'mech1');reference=withTopicPractice(reference,'mech2');functionsLesson=withTopicPractice(functionsLesson,'functions');accelerationLesson=withTopicPractice(accelerationLesson,'mech4');
microOpen=withTopicPractice(microOpen,id=>id);window.lesson=withTopicPractice(window.lesson,id=>id);
const expandedLessons={
 mech1:{name:'Положение тела и координаты',open},
 mech2:{name:'Механическое движение: путь и перемещение',open:reference},
 functions:{name:'Функции, графики и скорость',open:functionsLesson},
 mech4:{name:'Ускорение: скорость изменения скорости',open:accelerationLesson}
};
const motionIds=unifiedGroups[1][1];
if(motionIds.includes('mech1')&&motionIds.includes('mech2')&&motionIds.includes('functions')){
 const first=['mech1','mech2','functions','mech3','mech4','mech5','mech6'];motionIds.splice(0,motionIds.length,...first,...motionIds.filter(id=>!first.includes(id)));
}
const legacyOpen=openBookEntry;
openBookEntry=function(entry){return expandedLessons[entry.id]?expandedLessons[entry.id].open():legacyOpen(entry)};
const lessonParams=new URLSearchParams(location.search);
const bankTask=lessonParams.get('bankTask'),bankVariant=lessonParams.get('bankVariant'),bankTopic=lessonParams.get('bankTopic');
function bankReturnURL(){
 const p=new URLSearchParams({v:'14'});
 if(bankTopic&&Object.hasOwn(EGE.byLesson,bankTopic))p.set('topic',bankTopic);
 else if(/^(?:[1-9]|[12]\d|30)$/.test(bankVariant||''))p.set('variant',bankVariant);
 else if(lessonParams.get('bankDaily')==='1')p.set('resume','daily');
 else if(/^(?:[1-9]|[12]\d|30)-(?:[1-9]|1\d|2[0-6])$/.test(bankTask||''))p.set('task',bankTask);
 return './physics-daily/?'+p;
}
function openBank(){location.href=bankReturnURL()}
const oldMark=pageMark;
pageMark=function(section,sub=''){practiceTicket++;oldMark(section,sub);const crumb=document.getElementById('breadcrumbs');if(!sub){crumb.replaceChildren();return}const back=button('Учебник',routeResources);crumb.replaceChildren(back,document.createTextNode(' / '+sub))};
unifiedTextbook=function(){
 sectionStart('learn');root.replaceChildren();
 const head=card();head.classList.add('bookHeader');head.append(el('h2','Учебник'),el('p','Математика и физика в одном маршруте. Открой главу или найди урок.'));
 const search=el('input');search.type='search';search.placeholder='Найти урок или тему';search.setAttribute('aria-label','Поиск по учебнику');head.append(search);
 if(motion) {
   const start=motion.resumeButton();
   head.append(start);
   search.addEventListener('input',()=>{start.hidden=!!search.value.trim()});
 }
 if(new URLSearchParams(location.search).has('lesson'))rememberLessonURL('');
 root.append(head);
 const list=el('div');list.className='bookChapters';root.append(list);
 const entries=bookEntries();
 function draw(){
  list.replaceChildren();const q=search.value.trim().toLowerCase();
  for(const [chapter,[group,ids]] of unifiedGroups.entries()){
   const rows=entries.filter(e=>ids.includes(e.id)).map(entry=>{
    const p=entry.id==='mech3'?{name:'Равномерное движение и линейная функция'}:expandedLessons[entry.id],u=entry.micro?mechanicsMicro.find(it=>it.id===entry.id):topics.find(it=>it.id===entry.id);
    const title=p?.name||(entry.micro?u.title:u.name);
    const example=motion?.knows(entry.id)?window.MotionCourse.units[entry.id].name:'';
    return {entry,name:example?title+' · '+example:title,subject:(p||motion?.knows(entry.id))?'Математика + физика':entry.micro?'Физика':u.subject};
   }).filter(row=>!q||[row.name,row.subject,group].some(v=>v.toLowerCase().includes(q)));
   if(!rows.length)continue;
   const d=el('details');d.className='card bookChapter';d.open=!!q||chapter===bookChapterOpen;
   const sum=el('summary'),title=el('span',(chapter+1)+'. '+group),count=el('small',rows.length+' '+ruPlural(rows.length,'урок','урока','уроков'));sum.append(title,count);d.append(sum);
   d.addEventListener('toggle',()=>{if(d.open&&!q){bookChapterOpen=chapter;for(const other of list.querySelectorAll('details'))if(other!==d)other.open=false}});
   for(const row of rows){const btn=button('',()=>{bookChapterOpen=chapter;openBookEntry(row.entry)});btn.className='bookRow bookLessonRow';const n=el('span',String(entries.findIndex(e=>e.id===row.entry.id)+1).padStart(2,'0'));n.className='bookNumber';const label=el('span');label.className='bookLessonLabel';const subject=el('small',row.subject);subject.dataset.subject=row.subject;const status=motion?.rowHint(row.entry.id);if(status)subject.textContent+=' · '+status;label.append(el('span',row.name),subject);btn.append(n,label);d.append(btn)}
   list.append(d);
  }
  if(!list.children.length)list.textContent='Ничего не найдено.';
 }
 search.oninput=draw;draw();
};
routeResources=textbookNavigation;learnMenu=textbookNavigation;knowledge=textbookNavigation;mechanicsCatalog=textbookNavigation;
trainingLanding34=openBank;practiceMenu=openBank;
for(const btn of document.querySelectorAll('#mainNav button')){
 if(btn.dataset.page==='practice'){btn.textContent='Банк заданий';btn.onclick=openBank;btn.removeAttribute('aria-current')}
 else if(btn.dataset.page==='learn'){btn.textContent='Учебник';btn.onclick=routeResources;btn.setAttribute('aria-current','page')}
 else btn.remove();
}
const requestedLesson=lessonParams.get('lesson'),lessonId=({coordinates:'mech1',reference:'mech2',acceleration:'mech4'})[requestedLesson]||requestedLesson;
const entry=bookEntries().find(e=>e.id===lessonId);
if(bankTask&&/^(?:[1-9]|[12]\d|30)-(?:[1-9]|1\d|2[0-6])$/.test(bankTask)){
 const back=el('a','← Вернуться к задаче '+bankTask.replace('-',' · №'));back.href=bankReturnURL();back.style.display='block';back.style.fontWeight='700';back.style.padding='10px 0';root.before(back);
}
if(entry){bookChapterOpen=unifiedGroups.findIndex(([,ids])=>ids.includes(entry.id));openBookEntry(entry)}
else routeResources();
})();
