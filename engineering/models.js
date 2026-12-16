// Shared SVG and interactive lesson models. Runtime helpers are supplied by app.js.
function drawFreeGraph(svg,data,def){let W=360,H=260,L=48,R=14,T=16,B=43,w=W-L-R,h=H-T-B;let pts=data.lines.flatMap(s=>s.pts),xmin=Math.min(...pts.map(p=>p[0])),xmax=Math.max(...pts.map(p=>p[0])),ymin=Math.min(0,...pts.map(p=>p[1])),ymax=Math.max(0,...pts.map(p=>p[1]));if(data.bars){xmin-=.5;xmax+=.5}if(xmin===xmax)xmax=xmin+1;if(ymin===ymax)ymax=ymin+1;if(data.equal){let target=(xmax-xmin)*h/w,cy=(ymin+ymax)/2;if(target>ymax-ymin){ymin=cy-target/2;ymax=cy+target/2}else{let cx=(xmin+xmax)/2,range=(ymax-ymin)*w/h;xmin=cx-range/2;xmax=cx+range/2}}let X=x=>L+(x-xmin)/(xmax-xmin)*w,Y=y=>T+h-(y-ymin)/(ymax-ymin)*h;let fmt=n=>Number(n.toPrecision(3));let out='';for(let i=0;i<=4;i++){let x=xmin+(xmax-xmin)*i/4,y=ymin+(ymax-ymin)*i/4;out+='<path d="M'+X(x)+' '+T+'V'+(T+h)+' M'+L+' '+Y(y)+'H'+(L+w)+'" stroke="#d3dfd8" fill="none"/><text x="'+X(x)+'" y="'+(T+h+14)+'" font-size="9" text-anchor="middle" fill="#43574e">'+fmt(x)+'</text><text x="'+(L-5)+'" y="'+(Y(y)+3)+'" font-size="9" text-anchor="end" fill="#43574e">'+fmt(y)+'</text>'}if(xmin<=0&&xmax>=0)out+='<path d="M'+X(0)+' '+T+'V'+(T+h)+'" stroke="#82968a"/>';if(ymin<=0&&ymax>=0)out+='<path d="M'+L+' '+Y(0)+'H'+(L+w)+'" stroke="#82968a"/>';let colors=['#215c49','#c58235','#3260ce'];for(let [i,s] of data.lines.entries()){if(data.bars){for(let [x,y] of s.pts){let width=w/(xmax-xmin)*.72;out+='<rect x="'+(X(x)-width/2)+'" y="'+Y(y)+'" width="'+width+'" height="'+(Y(0)-Y(y))+'" fill="'+(data.mark&&x===data.mark[0]?'#c58235':colors[i])+'"/>'}}else out+='<polyline points="'+s.pts.map(([x,y])=>X(x)+','+Y(y)).join(' ')+'" fill="none" stroke="'+colors[i%colors.length]+'" stroke-width="2.4" stroke-linejoin="round"/>'}if(data.mark&&!data.bars){let mx=X(data.mark[0]),my=Y(data.mark[1]);out+='<path d="M'+L+' '+my+'H'+mx+'V'+(T+h)+'" fill="none" stroke="#c58235" stroke-width="1.4" stroke-dasharray="4 4"/><circle cx="'+mx+'" cy="'+my+'" r="5.5" fill="#c58235" stroke="white" stroke-width="1.5"/>'}out+='<text x="'+(L+w/2)+'" y="252" font-size="11" text-anchor="middle" fill="#233332">'+def[7]+'</text><text transform="translate(11 '+(T+h/2)+') rotate(-90)" text-anchor="middle" font-size="10" fill="#233332">'+def[8]+'</text>';svg.innerHTML=out}
function mechValue(k,a,b){switch(k){case'v':return a+b;case'd':return Math.abs(a+b);case'x':return a+4*b;case'a':return Math.abs(b-a)/2;case's':return a*b*b/2;case'fall':return 5*b*b;case'net':return Math.abs(a-b);case'force':return a/b;case'reaction':return a;case'weight':return a*(10+b);case'spring':case'friction':case'momentum':case'torque':return a*b;case'trig':return a*Math.cos(b*Math.PI/180);case'incline':return 10*Math.sin(b*Math.PI/180);case'linked':return 24/(a+b);case'power':return a/b;case'energy':return a*b*b/2;case'circle':return a*a/b;case'hydraulic':return 10*b/a;case'float':return 10*a}}
const mechLabels={v:['Скорость вагона, м/с','Скорость пассажира относительно вагона, м/с'],d:['Первый участок, м','Второй участок, м'],x:['Начальная координата, м','Скорость, м/с'],a:['Начальная скорость, м/с','Конечная скорость, м/с'],s:['Ускорение, м/с²','Время, с'],fall:['Масса, кг','Время, с'],net:['Сила вправо, Н','Сила влево, Н'],force:['Равнодействующая, Н','Масса, кг'],reaction:['Сила действия, Н','Масса второго тела, кг'],weight:['Масса, кг','Ускорение вверх, м/с²'],spring:['Жёсткость, Н/м','Деформация, м'],friction:['Реакция опоры, Н','Коэффициент трения'],trig:['Сила, Н','Угол, °'],incline:['Масса, кг','Угол, °'],linked:['Масса первой тележки, кг','Масса второй, кг'],momentum:['Масса, кг','Скорость, м/с'],power:['Работа, Дж','Время, с'],energy:['Масса, кг','Скорость, м/с'],circle:['Скорость, м/с','Радиус, м'],torque:['Сила, Н','Плечо, м'],hydraulic:['Площадь малого поршня, см²','Площадь большого поршня, см²'],float:['Вытесненный объём, л','Масса предмета, кг']};
function lessonGraph(k,values,container,metric){let a=values[0],b=values[1],fn,xLabel,yLabel,maxX=1,marker=null;
switch(k){case'v':fn=x=>x*(a+b);xLabel='t, с';yLabel='x, м';maxX=4;break;case'd':fn=x=>x<=1?a*x:a+b*(x-1);xLabel='Этап';yLabel='x, м';maxX=2;break;case'x':fn=x=>a+b*x;xLabel='t, с';yLabel='x, м';maxX=4;break;case'a':fn=x=>a+(b-a)*x/2;xLabel='t, с';yLabel='v, м/с';maxX=2;break;case's':fn=x=>a*x*x/2;xLabel='t, с';yLabel='s, м';maxX=Math.max(4,b);break;case'fall':fn=x=>5*x*x;xLabel='t, с';yLabel='h, м';maxX=Math.max(3,b);break;case'net':fn=x=>Math.abs(a-x);xLabel='F влево, Н';yLabel='|Fрез|, Н';maxX=Math.max(10,b);break;case'force':fn=x=>a/x;xLabel='m, кг';yLabel='a, м/с²';maxX=Math.max(6,b);break;case'reaction':fn=x=>x;xLabel='F действия, Н';yLabel='F ответа, Н';maxX=Math.max(20,a);break;case'weight':fn=x=>a*(10+x);xLabel='a, м/с²';yLabel='N, Н';maxX=5;break;case'spring':fn=x=>a*x;xLabel='x, м';yLabel='F, Н';maxX=Math.max(.1,b);break;case'friction':fn=x=>x*b;xLabel='N, Н';yLabel='Fтр, Н';maxX=Math.max(80,a);break;case'trig':fn=x=>a*Math.cos(x*Math.PI/180);xLabel='α, °';yLabel='Fₓ, Н';maxX=90;break;case'incline':fn=x=>10*Math.sin(x*Math.PI/180);xLabel='α, °';yLabel='a, м/с²';maxX=90;break;case'linked':fn=x=>24/(a+x);xLabel='m₂, кг';yLabel='a, м/с²';maxX=Math.max(8,b);break;case'momentum':fn=x=>a*x;xLabel='v, м/с';yLabel='p, кг·м/с';maxX=Math.max(8,b);break;case'power':fn=x=>a/x;xLabel='t, с';yLabel='P, Вт';maxX=Math.max(6,b);break;case'energy':fn=x=>a*x*x/2;xLabel='v, м/с';yLabel='E, Дж';maxX=Math.max(6,b);break;case'circle':fn=x=>x*x/b;xLabel='v, м/с';yLabel='a, м/с²';maxX=Math.max(6,a);break;case'torque':fn=x=>a*x;xLabel='l, м';yLabel='M, Н·м';maxX=Math.max(.5,b);break;case'hydraulic':fn=x=>10*x/a;xLabel='S₂, см²';yLabel='F₂, Н';maxX=Math.max(12,b);break;case'float':fn=x=>10*x;xLabel='V, л';yLabel='Fₐ, Н';maxX=Math.max(4,a);break}
if(!fn)return;
let currentX=({v:1,d:2,x:4,a:2,s:b,fall:b,net:b,force:b,reaction:a,weight:b,spring:b,friction:a,trig:b,incline:b,linked:b,momentum:b,power:b,energy:b,circle:a,torque:b,hydraulic:b,float:a})[k];
marker=[currentX,fn(currentX)];
engineeringMotion(k,values,container);
if(k==='momentum')labCollision(container,values);
if(['trig','incline','torque','circle'].includes(k))labForces(container,k,values);
let minX=['force','power'].includes(k)?1:k==='weight'?-5:0;minX=Math.min(minX,currentX);maxX=Math.max(maxX,currentX);let points=Array.from({length:61},(_,i)=>{let x=minX+(maxX-minX)*i/60;return [x,fn(x)]});let svg=container.querySelector('.liveMechanicsGraph');if(!svg){svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','liveMechanicsGraph');svg.setAttribute('viewBox','0 0 360 260');svg.setAttribute('role','img');svg.setAttribute('aria-label','График зависимости '+yLabel+' от '+xLabel);container.append(svg)}drawFreeGraph(svg,{lines:[{name:'Зависимость',pts:points}],metrics:[],mark:null,bars:false,equal:false},['','','','','','','',xLabel,yLabel]);let xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(0,...ys),ymax=Math.max(0,...ys);if(ymin===ymax)ymax=ymin+1;let px=48+(marker[0]-xmin)/(xmax-xmin)*298,py=217-(marker[1]-ymin)/(ymax-ymin)*201;let ns='http://www.w3.org/2000/svg';let guides=document.createElementNS(ns,'path');guides.setAttribute('d','M48 '+py+'H'+px+'V217');guides.setAttribute('stroke','#e18122');guides.setAttribute('stroke-width','2');guides.setAttribute('stroke-dasharray','5 3');guides.setAttribute('fill','none');let dot=document.createElementNS(ns,'circle');dot.setAttribute('cx',px);dot.setAttribute('cy',py);dot.setAttribute('r','6');dot.setAttribute('fill','#e18122');dot.setAttribute('stroke','#fff');dot.setAttribute('stroke-width','2');svg.append(guides,dot);let caption=container.querySelector('.graphCurrent');if(!caption){caption=document.createElement('p');caption.className='graphCurrent';container.append(caption)}let fmt=n=>String(Number(n.toFixed(3))).replace('.',',');caption.textContent='● Текущая точка: '+xLabel+' = '+fmt(marker[0])+'; '+yLabel+' = '+fmt(marker[1])+'. '+(k==='incline'?'Масса не влияет на ускорение без трения. При изменении угла точка движется по той же кривой.':k==='fall'?'Масса не влияет на путь свободного падения. Точка показывает выбранное время.':k==='reaction'?'Масса не влияет на модуль ответной силы.':k==='a'?'Точка показывает конечную скорость через 2 с. Ускорение определяется наклоном линии.':k==='d'?'Точка показывает конечную координату, а индикатор выше — модуль перемещения.':'Точка показывает выбранные параметры; форма кривой меняется только при изменении коэффициентов зависимости.')}

/* Animated experiments share the existing lesson parameters; no changes to app.js. */
const engineeringRuns = new WeakMap();
function engineeringMotion(kind, values, container) {
  if (!['x','s','fall','a'].includes(kind)) return;
  let state=engineeringRuns.get(container);
  if (!state) {
    const panel=document.createElement('section'), scene=document.createElementNS('http://www.w3.org/2000/svg','svg');
    panel.className='motionExperiment';
    const prompt=document.createElement('p'), buttons=document.createElement('div'), readout=document.createElement('p');
    prompt.textContent='Предскажи, как изменятся расстояния между отметками. Запусти опыт и сравни движение с графиком.';
    scene.setAttribute('viewBox','0 0 360 150');scene.setAttribute('width','100%');scene.setAttribute('role','img');scene.setAttribute('aria-label','Движение тела и отметки равных промежутков времени');
    const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;buttons.append(b);return b};
    state={panel,scene,readout,t:0,raf:0,last:null};
    const stop=()=>{cancelAnimationFrame(state.raf);state.raf=0;state.last=null};
    const tick=now=>{if(!panel.isConnected){stop();return}if(state.last!==null)state.t=Math.min(state.duration,state.t+Math.min(.1,(now-state.last)/1000));state.last=now;state.draw();if(state.t<state.duration)state.raf=requestAnimationFrame(tick);else stop()};
    button('Пуск',()=>{if(state.raf)return;if(state.t>=state.duration){state.t=0;state.draw()}state.raf=requestAnimationFrame(tick)});
    button('Пауза',stop);
    button('Шаг',()=>{stop();state.t=Math.min(state.duration,state.t+.25);state.draw()});
    button('Сброс',()=>{stop();state.t=0;state.draw()});
    panel.append(prompt,scene,buttons,readout);container.append(panel);engineeringRuns.set(container,state);
    state.stop=stop;
  }
  state.stop();state.t=0;
  const [a,b]=values;
  const duration=kind==='x'?4:kind==='a'?2:Math.max(.25,b);
  const accel=kind==='fall'?10:kind==='s'?a:kind==='a'?(b-a)/2:0;
  const v0=kind==='x'?b:kind==='a'?a:0, x0=kind==='x'?a:0;
  const pos=t=>x0+v0*t+accel*t*t/2, vel=t=>v0+accel*t;
  const samples=Array.from({length:101},(_,i)=>pos(duration*i/100));
  if(accel && -v0/accel>0 && -v0/accel<duration)samples.push(pos(-v0/accel));
  const lo=Math.min(...samples),hi=Math.max(...samples),range=Math.max(1,hi-lo);
  const X=x=>30+300*(x-lo)/range;
  const fmt=n=>Number(n.toFixed(2)).toLocaleString('ru-RU');
  state.duration=duration;
  state.draw=()=>{
    const t=state.t, vertical=kind==='fall', Y=x=>25+100*(x-lo)/range;
    let marks='';
    for(let i=0;i<=8;i++){const tm=duration*i/8;if(tm>t+1e-8)break;const p=pos(tm);marks+=vertical?'<circle cx="180" cy="'+Y(p)+'" r="3" fill="#9aafa0"/>':'<circle cx="'+X(p)+'" cy="82" r="3" fill="#9aafa0"/>'}
    state.scene.innerHTML=(vertical?'<path d="M180 20V135" stroke="#9aafa0" stroke-dasharray="4 4"/><path d="M130 135H230" stroke="#215c49" stroke-width="2"/>':'<path d="M20 95H340" stroke="#215c49" stroke-width="2"/><text x="30" y="115" font-size="10" fill="currentColor">'+fmt(lo)+' м</text><text x="330" y="115" text-anchor="end" font-size="10" fill="currentColor">'+fmt(hi)+' м</text>')+marks+(vertical?'<circle cx="180" cy="'+Y(pos(t))+'" r="8" fill="#3260ce"/>':'<rect x="'+(X(pos(t))-10)+'" y="60" width="20" height="16" rx="4" fill="#3260ce"/>')+'<text x="12" y="14" font-size="11" fill="currentColor">t = '+fmt(t)+' с</text>';
    state.readout.textContent='t = '+fmt(t)+' с; '+(vertical?'h падения':'x')+' = '+fmt(pos(t))+' м; v = '+fmt(vel(t))+' м/с; a = '+fmt(accel)+' м/с². '+(accel===0?'Равные интервалы времени — равные перемещения.':'Скорость изменяется линейно, координата — по квадратному закону.');
  };
  state.draw();
}


/* Additional experiments embedded in existing lessons. */
function labExperiment(parent,title,description,draw) {
  const panel=document.createElement('section'), heading=document.createElement('h4'), intro=document.createElement('p'), controls=document.createElement('div'), scene=document.createElementNS('http://www.w3.org/2000/svg','svg'), readout=document.createElement('p'), graph=document.createElement('div');
  heading.textContent=title;intro.textContent=description;scene.setAttribute('viewBox','0 0 360 200');scene.setAttribute('width','100%');scene.setAttribute('role','img');scene.setAttribute('aria-label',title);
  panel.append(heading,intro,controls,scene,readout,graph);parent.append(panel);
  const fmt=x=>Number(x.toFixed(2)).toLocaleString('ru-RU');
  let t=0,last=null,raf=0,duration=4;
  function paint(){draw({t,scene,readout,graph,fmt})}
  function pause(){cancelAnimationFrame(raf);raf=0;last=null}
  function tick(now){if(!panel.isConnected){pause();return}if(last!==null)t=Math.min(duration,t+Math.min(.1,(now-last)/1000));last=now;paint();if(t<duration)raf=requestAnimationFrame(tick);else pause()}
  function button(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;controls.append(b);return b}
  function reset(){pause();t=0;paint()}
  return {panel,scene,controls,button,reset,paint,pause,setDuration:d=>{duration=d},play:()=>{if(raf)return;if(t>=duration){t=0;paint()}raf=requestAnimationFrame(tick)},step:()=>{pause();t=Math.min(duration,t+.25);paint()}};
}
function labTimeButtons(lab){lab.button('Пуск',lab.play);lab.button('Пауза',lab.pause);lab.button('Шаг 0,25 с',lab.step);lab.button('Сброс',lab.reset)}
function labNumber(lab,label,min,max,step,value,change){
 const l=document.createElement('label'),i=document.createElement('input');l.textContent=label+' ';i.type='number';i.min=min;i.max=max;i.step=step;i.value=value;l.append(i);lab.controls.append(l);
 i.addEventListener('change',()=>{let n=i.valueAsNumber;if(!Number.isFinite(n))n=value;n=Math.max(min,Math.min(max,n));i.value=n;value=n;change(n)});return i;
}
function labProjectile(parent){
 let speed=10,angle=45,previous=null;
 const g=10, calc=()=>{let a=angle*Math.PI/180,u=speed*Math.cos(a),v=speed*Math.sin(a),T=2*v/g;return{u,v,T,R:u*T,H:v*v/(2*g)}};
 const lab=labExperiment(parent,'Бросок мяча: от синуса к параболе','Измени направление броска, сохрани первую траекторию и сравни дальность. Сопротивлением воздуха пренебрегаем; старт и финиш на одной высоте.',({t,scene,readout,graph,fmt})=>{
 const q=calc(),X=x=>25+x*20,Y=y=>173-y*20, point=(p,s)=>[p.u*s,Math.max(0,p.v*s-g*s*s/2)],path=(p,end)=>Array.from({length:61},(_,i)=>point(p,end*i/60)).map(([x,y])=>X(x)+','+Y(y)).join(' ');
 let [x,y]=point(q,Math.min(t,q.T)),vx=q.u,vy=q.v-g*Math.min(t,q.T);
 scene.innerHTML='<path d="M25 14V173H340" fill="none" stroke="#718a79"/>'+Array.from({length:8},(_,i)=>'<path d="M'+(25+i*40)+' 173v4" stroke="#718a79"/><text x="'+(25+i*40)+'" y="188" font-size="9" text-anchor="middle" fill="currentColor">'+i*2+'</text>').join('')+Array.from({length:4},(_,i)=>'<path d="M21 '+(173-i*40)+'h4" stroke="#718a79"/><text x="18" y="'+(176-i*40)+'" font-size="9" text-anchor="end" fill="currentColor">'+i*2+'</text>').join('')+'<text x="350" y="188" font-size="10" fill="currentColor">x, м</text><text x="8" y="12" font-size="10" fill="currentColor">y</text>'+ (previous?'<polyline points="'+path(previous,previous.T)+'" fill="none" stroke="#c58235" stroke-width="2" stroke-dasharray="5 4"/>':'')+'<polyline points="'+path(q,q.T)+'" fill="none" stroke="#9aafa0" stroke-dasharray="3 4"/><polyline points="'+path(q,Math.min(t,q.T))+'" fill="none" stroke="#215c49" stroke-width="2.5"/><circle cx="'+X(x)+'" cy="'+Y(y)+'" r="6" fill="#3260ce"/><path d="M'+X(x)+' '+Y(y)+'l'+vx*1.6+' '+(-vy*1.6)+'" stroke="#3260ce" stroke-width="2"/><text x="25" y="12" font-size="11" fill="currentColor">t = '+fmt(t)+' с</text>';
 readout.textContent='vₓ = '+fmt(vx)+' м/с; vᵧ = '+fmt(vy)+' м/с; дальность = '+fmt(q.R)+' м; высота = '+fmt(q.H)+' м. '+(previous?'Предыдущая дальность: '+fmt(previous.R)+' м. ':'')+' R = v₀² sin(2α)/g.';
 // Range against angle, independent of animation time.
 const signature=speed+':'+angle;if(graph.dataset.signature!==signature){graph.dataset.signature=signature;grade10Graph(graph,[Array.from({length:91},(_,a)=>[a,speed*speed*Math.sin(2*a*Math.PI/180)/g])],'α, °','R, м',[angle,q.R])}
 });
 const refresh=()=>{lab.setDuration(calc().T);lab.reset()};
 labNumber(lab,'Скорость, м/с',2,12,1,speed,n=>{speed=n;refresh()});const ai=labNumber(lab,'Угол, °',5,85,5,angle,n=>{angle=n;refresh()});
 lab.button('Сохранить траекторию',()=>{previous=calc();lab.paint()});lab.button('Убрать сравнение',()=>{previous=null;lab.paint()});
 // Touch or mouse chooses launch direction from the origin.
 lab.scene.style.touchAction='none';lab.scene.addEventListener('pointerdown',e=>{const matrix=lab.scene.getScreenCTM();if(!matrix)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());if(p.x<=25||p.y>=173)return;angle=Math.max(5,Math.min(85,5*Math.round(Math.atan2(173-p.y,p.x-25)*36/Math.PI)));ai.value=angle;refresh()});
 labTimeButtons(lab);refresh();
}
function labCollision(parent,values){
 let old=parent.querySelector('.labCollisionPanel');if(old)old.remove();
 let [m,u]=values,m2=2,elastic=true;
 const outcome=()=>elastic?[(m-m2)*u/(m+m2),2*m*u/(m+m2)]:[m*u/(m+m2),m*u/(m+m2)];
 const lab=labExperiment(parent,'Столкновение двух тележек','Выбери тип столкновения и массу второй тележки. Сравни суммарный импульс и кинетическую энергию до и после. Вторая тележка первоначально неподвижна.',({t,scene,readout,fmt})=>{
 const [v1,v2]=outcome(),s=70/Math.max(1,Math.abs(u),Math.abs(v1),Math.abs(v2)),before=t<1||u===0,dir=u<0?-1:1,center=180,base=center-dir*18,x1=before?base-u*s*(1-t):base+v1*s*(t-1),x2=before?center+dir*18:center+dir*18+v2*s*(t-1),p1=m*(before?u:v1),p2=m2*(before?0:v2);
 const arrow=(x,p,y,color)=>{let end=x+p*48/Math.max(1,Math.abs(m*u),Math.abs(m*v1),Math.abs(m2*v2));return '<path d="M'+x+' '+y+'H'+end+'" stroke="'+color+'" stroke-width="3"/>'+(p?'<path d="M'+(end-Math.sign(p)*6)+' '+(y-4)+'L'+end+' '+y+'L'+(end-Math.sign(p)*6)+' '+(y+4)+'" fill="none" stroke="'+color+'" stroke-width="2"/>':'')};
 scene.innerHTML='<path d="M10 125H350" stroke="#718a79" stroke-width="2"/><rect x="'+(x1-18)+'" y="91" width="36" height="27" rx="4" fill="#3260ce"/><rect x="'+(x2-18)+'" y="91" width="36" height="27" rx="4" fill="#c58235"/>'+arrow(x1,p1,69,'#3260ce')+arrow(x2,p2,45,'#c58235')+'<text x="12" y="16" font-size="11" fill="currentColor">'+(before?'До столкновения':'После столкновения')+'</text><text x="12" y="153" font-size="11" fill="currentColor">p₁ = '+fmt(p1)+'; p₂ = '+fmt(p2)+' кг·м/с</text>';
 readout.textContent='Σp до = '+fmt(m*u)+'; Σp после = '+fmt(m*v1+m2*v2)+' кг·м/с. Eₖ до = '+fmt(m*u*u/2)+' Дж; Eₖ после = '+fmt((m*v1*v1+m2*v2*v2)/2)+' Дж. Скорости после: '+fmt(v1)+' и '+fmt(v2)+' м/с.';
 });
 lab.panel.className='labCollisionPanel';labNumber(lab,'Масса второй, кг',1,8,1,m2,n=>{m2=n;lab.reset()});lab.button('Упругое',()=>{elastic=true;lab.reset()});lab.button('Неупругое (сцепление)',()=>{elastic=false;lab.reset()});labTimeButtons(lab);lab.setDuration(2);lab.reset();
}
function labOscillator(parent,values){
 let old=parent.querySelector('.labOscillatorPanel');if(old)old.remove();const [m,k]=values,w=Math.sqrt(k/m),T=2*Math.PI/w;let A=0.1;
 const lab=labExperiment(parent,'Пружинный маятник в движении','Коснись схемы, чтобы задать амплитуду, или введи её числом. Сравни координату, скорость и обмен энергией.',({t,scene,readout,graph,fmt})=>{
 const x=A*Math.cos(w*t),v=-A*w*Math.sin(w*t),px=180+x*300;
 const spring=Array.from({length:17},(_,i)=>[25+(px-45)*i/16,95+(i===0||i===16?0:i%2?10:-10)]).map(p=>p.join(',')).join(' ');
 scene.innerHTML='<path d="M25 55V135 M180 45V140" stroke="#718a79" stroke-dasharray="4 4"/><polyline points="'+spring+'" stroke="#215c49" stroke-width="2" fill="none"/><rect x="'+(px-20)+'" y="75" width="40" height="40" rx="4" fill="#3260ce"/><path d="M40 135H320" stroke="#718a79"/><text x="180" y="154" text-anchor="middle" font-size="11" fill="currentColor">x = 0</text><text x="12" y="15" font-size="11" fill="currentColor">t = '+fmt(t)+' с</text>';
 readout.textContent='T = '+fmt(T)+' с; x = '+fmt(x)+' м; v = '+fmt(v)+' м/с; Eₖ = '+fmt(m*v*v/2)+' Дж; Eₚ = '+fmt(k*x*x/2)+' Дж. E = '+fmt(k*A*A/2)+' Дж.';
 grade10Graph(graph,[Array.from({length:81},(_,i)=>[2*T*i/80,A*Math.cos(w*2*T*i/80)])],'t, с','x, м',[t,x]);
 });lab.panel.className='labOscillatorPanel';
 const amp=labNumber(lab,'Амплитуда, м',.05,.4,.05,A,n=>{A=n;lab.reset()});
 lab.scene.style.touchAction='none';lab.scene.addEventListener('pointerdown',e=>{const matrix=lab.scene.getScreenCTM();if(!matrix)return;let p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());A=Math.max(.05,Math.min(.4,Math.round(Math.abs(p.x-180)/300*20)/20));amp.value=A;lab.reset()});
 labTimeButtons(lab);lab.setDuration(2*T);lab.reset();
}


function labCircuit(parent,u,r){
 const old=parent.querySelector('.labCircuitPanel');if(old)old.remove();
 let closed=true,parallel=false,r2=6;
 const lab=labExperiment(parent,'Собери электрическую цепь','Замкни ключ, подключи второй резистор последовательно или параллельно. Сравни ток и мощность идеального источника.',({t,scene,readout,graph,fmt})=>{
 const R=parallel?r*r2/(r+r2):r+r2,I=closed?u/R:0,I1=parallel?(closed?u/r:0):I,I2=parallel?(closed?u/r2:0):I;
 const resistor=(x,y,n)=>'<rect x="'+(x-25)+'" y="'+(y-10)+'" width="50" height="20" fill="#dbe6f8" stroke="#3260ce"/><text x="'+x+'" y="'+(y+4)+'" text-anchor="middle" font-size="11" fill="#233332">'+fmt(n)+' Ом</text>';
 scene.innerHTML='<g fill="none" stroke="#718a79" stroke-width="2"><path d="M35 55H90 M120 55H325V155H35V115 M35 85V55 M23 85H47 M29 115H41"/><path d="M90 55L120 '+(closed?55:33)+'" stroke="#215c49" stroke-width="3"/>'+(parallel?'<path d="M155 55V105H295V55"/>':'')+'</g>'+resistor(190,55,r)+resistor(parallel?225:270,parallel?105:55,r2)+'<circle cx="90" cy="55" r="3" fill="#215c49"/><circle cx="120" cy="55" r="3" fill="#215c49"/><text x="54" y="103" font-size="12" fill="currentColor">'+fmt(u)+' В</text><text x="180" y="181" text-anchor="middle" font-size="12" fill="currentColor">'+(closed?'Замкнуто':'Разомкнуто')+' · '+(parallel?'параллельно':'последовательно')+'</text>';
 readout.textContent='Rобщ = '+fmt(R)+' Ом; Iобщ = '+fmt(I)+' А; I₁ = '+fmt(I1)+' А; I₂ = '+fmt(I2)+' А; P = '+fmt(u*I)+' Вт. '+(parallel?'I = I₁ + I₂.':'I₁ = I₂ = I.');
 grade10Graph(graph,[Array.from({length:61},(_,i)=>{let v=i/5;return[v,closed?v/R:0]})],'U, В','I, А',[u,I]);
 });
 lab.panel.className='labCircuitPanel';
 lab.button('Разомкнуть / замкнуть ключ',()=>{closed=!closed;lab.paint()});
 lab.button('Последовательно',()=>{parallel=false;lab.paint()});
 lab.button('Параллельно',()=>{parallel=true;lab.paint()});
 labNumber(lab,'Второй резистор, Ом',1,12,1,r2,n=>{r2=n;lab.paint()});
 lab.paint();
}


function labOptics(parent){
 let d=30,f=10;
 const lab=labExperiment(parent,'Тонкая собирающая линза','Перемести предмет касанием слева от линзы или введи расстояние. Сравни действительное и мнимое изображения. Модель параксиальная.',({scene,readout,graph,fmt})=>{
 const q=Math.abs(d-f)<1e-8?null:f*d/(d-f),h=5,scale=3,X=x=>180+x*scale,Y=y=>100-y*scale;
 const line=(x1,y1,x2,y2,color,dash='')=>'<path d="M'+X(x1)+' '+Y(y1)+'L'+X(x2)+' '+Y(y2)+'" fill="none" stroke="'+color+'" stroke-width="1.7" '+(dash?'stroke-dasharray="4 3"':'')+'/>';
 const arrow=(x,y,color)=>line(x,0,x,y,color)+line(x,y,x-1,y-Math.sign(y)*2,color)+line(x,y,x+1,y-Math.sign(y)*2,color);
 const end=56, slope=-h/f, central=-h/d;
 scene.innerHTML='<svg x="0" y="0" width="360" height="200" viewBox="0 0 360 200" overflow="hidden">'+line(-58,0,58,0,'#718a79')+line(0,-29,0,29,'#3260ce')+arrow(-d,h,'#215c49')+line(-d,h,0,h,'#c58235')+line(0,h,end,h+slope*end,'#c58235')+line(-d,h,end,central*end,'#215c49')+(q!==null&&q<0?line(0,h,Math.max(-58,q),h+slope*Math.max(-58,q),'#c58235','yes'):'')+(q!==null&&Math.abs(q)<=56&&Math.abs(h*q/d)<=30?arrow(q,-h*q/d,'#3260ce'):'')+[-f,f].map(x=>'<circle cx="'+X(x)+'" cy="100" r="3" fill="#3260ce"/><text x="'+X(x)+'" y="114" text-anchor="middle" font-size="10" fill="currentColor">F</text>').join('')+'<text x="180" y="14" text-anchor="middle" font-size="11" fill="currentColor">Линза</text></svg>';
 readout.textContent=q===null?'d = f: выходящие лучи параллельны, конечного изображения нет.':'d = '+fmt(d)+' см; f = '+fmt(f)+' см; расстояние до изображения = '+fmt(q)+' см; увеличение = '+fmt(-q/d)+'. '+(q>0?'Действительное, перевёрнутое.':'Мнимое, прямое.')+(Math.abs(q)>56||Math.abs(h*q/d)>30?' Изображение вне поля чертежа.':'');
 const pts=(a,b)=>Array.from({length:61},(_,i)=>{let x=a+(b-a)*i/60;return[x,f*x/(x-f)]});
 grade10Graph(graph,[pts(2,f-1),pts(f+1,50)],'d, см','q, см',q!==null&&Math.abs(d-f)>=1?[d,q]:null);
 });
 const di=labNumber(lab,'Предмет — линза, см',2,50,1,d,n=>{d=n;lab.paint()});labNumber(lab,'Фокус, см',5,20,1,f,n=>{f=n;lab.paint()});
 lab.button('Предмет в фокусе',()=>{d=f;di.value=d;lab.paint()});lab.button('Предмет за двойным фокусом',()=>{d=2*f+5;di.value=d;lab.paint()});
 lab.scene.style.touchAction='none';lab.scene.addEventListener('pointerdown',e=>{const matrix=lab.scene.getScreenCTM();if(!matrix)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());if(p.x>=180)return;d=Math.max(2,Math.min(50,Math.round((180-p.x)/3)));di.value=d;lab.paint()});lab.paint();
}


function labForces(parent,kind,values){
 const old=parent.querySelector('.labForcesPanel');if(old)old.remove();
 const [a,b]=values;
 const titles={trig:'Разложение силы',incline:'Тележка на наклонной плоскости',torque:'Рычаг и момент силы',circle:'Движение по окружности'};
 const descriptions={trig:'Сравни горизонтальную и вертикальную составляющие одной силы.',incline:'Запусти тележку из покоя. Трения нет; g = 10 м/с².',torque:'Сравни моменты сил по обе стороны опоры. Правая сила равна 10 Н.',circle:'Запусти движение и наблюдай касательную скорость и ускорение к центру.'};
 let right=.2;
 const angle=b*Math.PI/180,acc=10*Math.sin(angle),duration=kind==='incline'?Math.sqrt(4/Math.max(acc,.001)):kind==='circle'?2*Math.PI*b/Math.max(a,.001):4;
 const lab=labExperiment(parent,titles[kind],descriptions[kind],({t,scene,readout,fmt})=>{
 const arrow=(x,y,dx,dy,color,label)=>{let l=Math.hypot(dx,dy),ex=x+dx,ey=y+dy;if(l<.01)return '';let ux=dx/l,uy=dy/l;return '<path d="M'+x+' '+y+'L'+ex+' '+ey+' M'+(ex-7*ux+4*uy)+' '+(ey-7*uy-4*ux)+'L'+ex+' '+ey+'L'+(ex-7*ux-4*uy)+' '+(ey-7*uy+4*ux)+'" stroke="'+color+'" stroke-width="2.5" fill="none"/><text x="'+(ex+5)+'" y="'+(ey-5)+'" font-size="11" fill="currentColor">'+label+'</text>'};
 let s='';
 if(kind==='trig'){
 const x=125*Math.cos(angle),y=-125*Math.sin(angle);
 s='<path d="M45 155H320 M65 165V15" stroke="#718a79"/><path d="M65 155L'+(65+x)+' 155L'+(65+x)+' '+(155+y)+'" stroke="#9aafa0" stroke-dasharray="4 3" fill="none"/>'+arrow(65,155,x,0,'#c58235','Fₓ')+arrow(65,155,0,y,'#215c49','Fᵧ')+arrow(65,155,x,y,'#3260ce','F');
 readout.textContent='α = '+fmt(b)+'°; Fₓ = '+fmt(a*Math.cos(angle))+' Н; Fᵧ = '+fmt(a*Math.sin(angle))+' Н. F² = Fₓ² + Fᵧ².';
 }else if(kind==='incline'){
 const ux=Math.cos(angle),uy=Math.sin(angle),startX=55,startY=35,L=140,dist=Math.min(2,acc*t*t/2),x=startX+ux*L*dist/2,y=startY+uy*L*dist/2;
 s='<path d="M'+startX+' '+startY+'L'+(startX+L*ux)+' '+(startY+L*uy)+'H'+startX+'Z" fill="#dce4de" stroke="#718a79"/><rect x="-12" y="-19" width="24" height="19" rx="3" fill="#3260ce" transform="translate('+x+' '+y+') rotate('+b+')"/>'+arrow(x,y-10,0,42,'#3260ce','mg')+arrow(x,y-10,42*uy*ux,42*uy*uy,'#c58235','mg sin α')+arrow(x,y-10,42*uy*ux,-42*ux*ux,'#215c49','N');
 readout.textContent='a = g sin α = '+fmt(acc)+' м/с²; t = '+fmt(t)+' с; s = '+fmt(dist)+' м; v = '+fmt(acc*t)+' м/с. Масса сокращается в уравнении ma = mg sin α.';
 }else if(kind==='torque'){
 const M=a*b,N=10*right,scale=120/Math.max(b,right,.01),lx=180-b*scale,rx=180+right*scale;
 s='<path d="M180 95L162 135H198Z" fill="#718a79"/><path d="M'+lx+' 95H'+rx+'" stroke="#3260ce" stroke-width="5"/>'+arrow(lx,45,0,45,'#c58235','F₁')+arrow(rx,45,0,45,'#215c49','10 Н');
 readout.textContent='M₁ = '+fmt(M)+' Н·м; M₂ = '+fmt(N)+' Н·м; ΣM = '+fmt(M-N)+' Н·м. '+(Math.abs(M-N)<.001?'Моменты уравновешены.':'Преобладает '+(M>N?'левый':'правый')+' момент.')+' Схема показывает плечи, а не динамику вращения.';
 }else{
 const w=a/b,phi=w*t,x=180+65*Math.cos(phi),y=100-65*Math.sin(phi);
 s='<circle cx="180" cy="100" r="65" fill="none" stroke="#718a79"/><path d="M180 100L'+x+' '+y+'" stroke="#9aafa0" stroke-dasharray="4 3"/><circle cx="'+x+'" cy="'+y+'" r="7" fill="#3260ce"/>'+arrow(x,y,-35*Math.sin(phi),-35*Math.cos(phi),'#3260ce','v')+arrow(x,y,-38*Math.cos(phi),38*Math.sin(phi),'#c58235','a');
 readout.textContent='v = '+fmt(a)+' м/с; r = '+fmt(b)+' м; a = v²/r = '+fmt(a*a/b)+' м/с²; ω = '+fmt(w)+' рад/с. Длины стрелок условные.';
 }
 scene.innerHTML=s;
 });lab.panel.className='labForcesPanel';
 if(kind==='torque'){const ri=labNumber(lab,'Правое плечо, м',.05,Math.max(5,a*b/10),.05,right,n=>{right=n;lab.paint()});lab.button('Уравновесить',()=>{right=a*b/10;ri.value=right;lab.paint()});}
 if(kind==='circle'||kind==='incline'){labTimeButtons(lab);lab.setDuration(kind==='incline'&&acc===0?4:duration);}
 lab.paint();
}


function labGas(parent,T,V){
 const old=parent.querySelector('.labGasPanel');if(old)old.remove();
 let initial=parent.dataset.labGasPressure?Number(parent.dataset.labGasPressure):null;
 const lab=labExperiment(parent,'Газ под поршнем','Сравни нагрев и сжатие одного моля идеального газа. Частицы показывают качественную модель движения, а давление вычисляется по уравнению состояния.',({t,scene,readout,fmt})=>{
 const width=V*12,p=8.314*T/V,rate=Math.sqrt(T/300),bounce=(x,w)=>{let z=((x%(2*w))+2*w)%(2*w);return z>w?2*w-z:z};
 let dots=Array.from({length:28},(_,i)=>{let x=35+bounce(i*37+t*rate*(19+i%7*5)*(i%2?1:-1),width-10),y=45+bounce(i*23+t*rate*(17+i%5*7)*(i%3?1:-1),100);return '<circle cx="'+x+'" cy="'+y+'" r="3" fill="#3260ce"/>'}).join('');
 scene.innerHTML='<path d="M25 35H300 M25 35V155H300" stroke="#718a79" stroke-width="2" fill="none"/><rect x="'+(30+width)+'" y="35" width="12" height="120" fill="#829a88"/><path d="M'+(42+width)+' 95H335" stroke="#718a79" stroke-width="5"/>'+dots+'<text x="25" y="20" font-size="12" fill="currentColor">V = '+fmt(V)+' л</text><text x="25" y="180" font-size="12" fill="currentColor">T = '+fmt(T)+' К; p = '+fmt(p)+' кПа</text>';
 readout.textContent='pV = '+fmt(p*V)+' Дж; νRT = '+fmt(8.314*T)+' Дж. '+(initial?'Отношение давлений p/p₀ = '+fmt(p/initial)+'.':'Сохрани давление для сравнения.');
 });lab.panel.className='labGasPanel';labTimeButtons(lab);lab.setDuration(12);lab.button('Запомнить давление',()=>{initial=8.314*T/V;parent.dataset.labGasPressure=String(initial);lab.paint()});lab.paint();
}
function labHeat(parent,m,delta){
 const old=parent.querySelector('.labHeatPanel');if(old)old.remove();
 let material='water',c={water:4200,aluminium:900,iron:460};
 const lab=labExperiment(parent,'Одинаковая энергия — разный нагрев','Выбери материал. Оба образца имеют одинаковую массу и получают одинаковую энергию без потерь и фазовых переходов.',({t,scene,readout,graph,fmt})=>{
 const Q=4200*m*delta,energy=Q*t/4,dw=energy/(4200*m),dm=energy/(c[material]*m),max=Math.max(1,delta,Q/(c[material]*m));
 const bar=(x,v,color,label)=>'<rect x="'+x+'" y="35" width="40" height="120" rx="8" fill="none" stroke="#718a79"/><rect x="'+(x+5)+'" y="'+(150-v/max*110)+'" width="30" height="'+v/max*110+'" fill="'+color+'"/><text x="'+(x+20)+'" y="24" text-anchor="middle" font-size="11" fill="currentColor">'+fmt(v)+' К</text><text x="'+(x+20)+'" y="174" text-anchor="middle" font-size="11" fill="currentColor">'+label+'</text>';
 scene.innerHTML=bar(75,dw,'#3260ce','Вода')+bar(245,dm,'#c58235',({water:'Вода',aluminium:'Алюминий',iron:'Железо'})[material])+'<text x="180" y="195" text-anchor="middle" font-size="11" fill="currentColor">Q = '+fmt(energy/1000)+' кДж</text>';
 readout.textContent='ΔT воды = '+fmt(dw)+' К; ΔT образца = '+fmt(dm)+' К. ΔT = Q/(cm). При больших изменениях температуры модель постоянной теплоёмкости приближённая.';
 grade10Graph(graph,[[[0,0],[Q/1000,delta]],[[0,0],[Q/1000,Q/(c[material]*m)]]],'Q, кДж','ΔT, К',[energy/1000,dw]);
 });lab.panel.className='labHeatPanel';
 for(const [key,label] of [['water','Вода'],['aluminium','Алюминий'],['iron','Железо']])lab.button(label,()=>{material=key;lab.reset()});
 labTimeButtons(lab);lab.setDuration(4);lab.paint();
}

function grade10Graph(root,lines,xlabel,ylabel,mark){let svg=root.querySelector('svg');if(!svg){svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 360 260');svg.setAttribute('role','img');root.append(svg)}svg.setAttribute('aria-label',ylabel+' от '+xlabel);drawFreeGraph(svg,{lines:lines.map(pts=>({pts})),mark:mark||null,bars:false,equal:false},['','','','','','','',xlabel,ylabel])}
function grade10Model(parent,kind){let box=document.createElement('div');box.className='mechanicsModel';parent.append(box);let controls=document.createElement('div'),visual=document.createElement('div'),result=document.createElement('p');result.className='formula';box.append(controls,visual,result);let params=[],render=()=>{},fmt=x=>String(Number(x.toFixed(3))).replace('.',',');function add(label,min,max,step,value){let l=document.createElement('label'),o=document.createElement('strong'),inp=document.createElement('input');l.textContent=label+' ';l.append(o);inp.type='range';inp.min=min;inp.max=max;inp.step=step;inp.value=value;controls.append(l,inp);params.push({inp,o});inp.oninput=update}function update(){let v=params.map(p=>{p.o.textContent=fmt(Number(p.inp.value));return Number(p.inp.value)});render(...v)}function curve(f,min,max){return Array.from({length:81},(_,i)=>{let x=min+(max-min)*i/80;return [x,f(x)]})}function graph(f,min,max,x,y,at,extra=[]){grade10Graph(visual,[curve(f,min,max),...extra],x,y,[at,f(at)]);result.textContent=y+' = '+fmt(f(at))}
function diagram(markup){visual.innerHTML='<svg viewBox="0 0 340 190" role="img" width="100%">'+markup+'</svg>'}
switch(kind){
case'fraction':add('Число долей',2,12,1,8);add('Взятые доли',0,12,1,4);render=(n,m)=>{m=Math.min(n,m);params[1].inp.max=n;params[1].inp.value=m;params[1].o.textContent=m;diagram(Array.from({length:n},(_,i)=>'<rect x="'+(15+i*310/n)+'" y="55" width="'+(310/n-2)+'" height="75" rx="3" fill="'+(i<m?'#3260ce':'#dce4de')+'"/>').join(''));result.textContent=m+'/'+n+' = '+fmt(m/n)};break;
case'power':add('Основание x',0,4,.1,2);render=x=>{graph(t=>t**3,0,4,'x','x³',x,[curve(t=>t*t,0,4),curve(t=>t,0,4)]);result.textContent='x = '+fmt(x)+'; x² = '+fmt(x*x)+'; x³ = '+fmt(x**3)+' (куб — зелёная, квадрат — оранжевая, прямая — синяя)'};break;
case'balance':add('Масса детали, кг',0,8,.5,2);render=x=>{let dy=Math.max(-28,Math.min(28,(2*x+3-11)*4));diagram('<path d="M170 100L150 155H190Z" fill="#718a79"/><path d="M45 '+(100+dy)+'L295 '+(100-dy)+'" stroke="#3260ce" stroke-width="5"/><rect x="30" y="'+(65+dy)+'" width="75" height="30" fill="#a2b9a8"/><rect x="235" y="'+(65-dy)+'" width="75" height="30" fill="#a2b9a8"/><text x="66" y="'+(57+dy)+'" text-anchor="middle" fill="currentColor">2x+3</text><text x="273" y="'+(57-dy)+'" text-anchor="middle" fill="currentColor">11</text>');result.textContent='Левая чаша: '+fmt(2*x+3)+' кг; правая: 11 кг. '+(x===4?'Равновесие!':'')};break;
case'inequality':add('Число ящиков',0,15,1,5);render=x=>{diagram('<path d="M20 95H320" stroke="currentColor"/><path d="M20 95H220" stroke="#3260ce" stroke-width="5"/>'+Array.from({length:16},(_,i)=>'<text x="'+(20+20*i)+'" y="120" text-anchor="middle" font-size="10" fill="currentColor">'+i+'</text>').join('')+'<circle cx="'+(20+20*x)+'" cy="95" r="7" fill="#c58235"/>');result.textContent='Нагрузка '+(100+30*x)+' кг. '+(x<=10?'Допустимо.':'Превышение!')};break;
case'optics':labOptics(box);return;
case'root':add('Аргумент',0,16,.25,4);render=x=>graph(Math.sqrt,0,16,'x','√x',x);break;
case'linear':add('Наклон k',-3,3,.5,2);add('Начальное значение b',-4,4,.5,1);add('Аргумент x',-4,4,.5,2);render=(k,b,x)=>graph(t=>k*t+b,-4,4,'x','y',x);break;
case'quadratic':labProjectile(box);add('Коэффициент a',-3,3,.5,1);add('Сдвиг c',-5,5,.5,-2);add('Аргумент x',-3,3,.25,1);render=(a,c,x)=>graph(t=>a*t*t+c,-3,3,'x','y',x);break;
case'exponential':add('Основание',.25,3,.25,2);add('Показатель',-3,3,.25,2);render=(a,x)=>graph(t=>a**t,-3,3,'x','aˣ',x);break;
case'log':add('Основание больше 1',1.25,4,.25,2);add('Аргумент',.25,16,.25,4);render=(a,x)=>graph(t=>Math.log(t)/Math.log(a),.25,16,'x','logₐx',x);break;
case'trig':add('Угол, °',0,360,5,30);render=a=>{let rad=a*Math.PI/180,x=170+70*Math.cos(rad),y=95-70*Math.sin(rad);diagram('<circle cx="170" cy="95" r="70" fill="none" stroke="#9aafa0"/><path d="M90 95H250 M170 15V175" stroke="currentColor" opacity=".5"/><path d="M170 95L'+x+' '+y+'V95Z" fill="#dbe6f8" stroke="#3260ce"/><circle cx="'+x+'" cy="'+y+'" r="5" fill="#3260ce"/>');result.textContent='sin α = '+fmt(Math.sin(rad))+'; cos α = '+fmt(Math.cos(rad))};break;
case'sequence':add('Номер члена n',1,8,1,4);render=n=>{grade10Graph(visual,[Array.from({length:8},(_,i)=>[i+1,3+2*i]),Array.from({length:8},(_,i)=>[i+1,3*2**i])],'n','Значение',[n,3*2**(n-1)]);result.textContent='Арифметическая: '+(3+2*(n-1))+'; геометрическая: '+3*2**(n-1)};break;
case'triangle':labOptics(box);add('Катет a',1,12,1,3);add('Катет b',1,12,1,4);render=(a,b)=>{let s=120/Math.max(a,b),x=80+a*s,y=155-b*s;diagram('<path d="M80 155H'+x+'V'+y+'Z" fill="#dbe6f8" stroke="#3260ce" stroke-width="2"/><text x="'+(80+a*s/2)+'" y="175" text-anchor="middle">'+a+'</text><text x="'+(x+10)+'" y="'+(155-b*s/2)+'">'+b+'</text>');result.textContent='c = '+fmt(Math.hypot(a,b))+'; площадь = '+fmt(a*b/2)};break;
case'vector':add('Компонента x',-6,6,1,3);add('Компонента y',-6,6,1,4);render=(x,y)=>{diagram('<path d="M30 95H310 M170 10V180" stroke="#9aafa0"/><path d="M170 95L'+(170+x*12)+' 95L'+(170+x*12)+' '+(95-y*12)+'" stroke="#c58235" stroke-dasharray="4 3" fill="none"/><path d="M170 95L'+(170+x*12)+' '+(95-y*12)+'" stroke="#3260ce" stroke-width="3"/><circle cx="'+(170+x*12)+'" cy="'+(95-y*12)+'" r="5" fill="#3260ce"/>');result.textContent='|v| = '+fmt(Math.hypot(x,y))};break;
case'box':add('Высота',1,12,1,5);render=c=>{let y=150-c*9;diagram('<path d="M65 150H185L245 115H125Z M65 150V'+y+'H185V150 M185 '+y+'L245 '+(y-35)+'V115 M65 '+y+'L125 '+(y-35)+'H245 M125 '+(y-35)+'V115" fill="none" stroke="#3260ce" stroke-width="2"/><path d="M65 150L245 '+(y-35)+'" stroke="#c58235" stroke-width="2" stroke-dasharray="4 3"/>');result.textContent='Основание 3×4; V = '+12*c+'; d = '+fmt(Math.hypot(3,4,c))};break;
case'coin':{let b=document.createElement('button');b.textContent='Бросить 20 раз';let reset=document.createElement('button');reset.textContent='Начать заново';controls.append(b,reset);let n=0,s=0,pts=[];function show(){if(!n){visual.replaceChildren();result.textContent='Пока нет бросков';return}grade10Graph(visual,[pts,[[1,.5],[n,.5]]],'Броски','Частота',[n,s/n]);result.textContent='Орлов '+s+' из '+n+'; частота '+fmt(s/n)}b.onclick=()=>{for(let i=0;i<20;i++){n++;s+=Math.random()<.5?1:0;pts.push([n,s/n])}show()};reset.onclick=()=>{n=0;s=0;pts=[];show()};show();return}
case'stats':add('Последнее наблюдение',4,40,1,18);render=x=>{let vals=[2,3,3,4,x],mean=vals.reduce((s,v)=>s+v,0)/5;let max=Math.max(...vals);diagram(vals.map((v,i)=>'<rect x="'+(25+i*60)+'" y="'+(155-v/max*120)+'" width="38" height="'+v/max*120+'" fill="'+(i===4?'#c58235':'#3260ce')+'"/><text x="'+(44+i*60)+'" y="'+(148-v/max*120)+'" text-anchor="middle" font-size="12" fill="currentColor">'+v+'</text>').join(''));result.textContent='Среднее '+fmt(mean)+'; медиана 3'};break;
case'gas':add('Температура, К',200,600,10,300);add('Объём, л',5,20,1,10);render=(t,v)=>{graph(x=>8.314*t/x,5,20,'V, л','p, кПа',v);labGas(box,t,v)};break;
case'heat':add('Масса воды, кг',.5,3,.5,1);add('Нагрев, К',0,40,1,10);render=(m,t)=>{graph(x=>4.2*m*x,0,40,'ΔT, К','Q, кДж',t);labHeat(box,m,t)};break;
case'coulomb':add('Множитель заряда',1,4,1,1);add('Расстояние, условные ед.',1,5,.25,2);render=(q,r)=>graph(x=>q/(x*x),1,5,'r','F/F₀',r);break;
case'circuit':add('Напряжение, В',2,12,1,6);add('Сопротивление, Ом',1,12,1,3);render=(u,r)=>{graph(x=>u/x,1,12,'R, Ом','I, А',r);labCircuit(box,u,r)};break;
case'osc':add('Масса, кг',1,4,.5,1);add('Жёсткость, Н/м',10,40,5,20);render=(m,k)=>{let t=2*Math.PI*Math.sqrt(m/k);grade10Graph(visual,[curve(x=>Math.cos(x*Math.sqrt(k/m)),0,6)],'t, с','x/A',null);result.textContent='Период '+fmt(t)+' с';labOscillator(box,[m,k])};break;
}
update()}
