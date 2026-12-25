/* Coordinates for the instrument and its plot always come from the same observation. */
window.MotionScenes = (() => {
  'use strict';
  const {fmt} = window.MotionCourse;
  const ink='#193431', blue='#284ed4', red='#ad4720', grid='#d3dfdc';
  const views={
    mech2: {end:2,focus:2, label:'Камера у рельсов'},
    functions: {end:8,focus:6,label:'Датчик на отметке 5 м'},
    mech4: {end:2,focus:1,label:'Кадры через каждые 0,5 с'},
    mech5: {end:8,focus:8,label:'Площадь под графиком скорости'},
    mech6: {end:4,focus:1.5,label:'Полёт и график высоты'}
  };
  const clean = n => +n.toFixed(5);
  function observe(id,p,t){
    switch(id){
      case 'mech2':return {x:7+(2+p)*t, local:7+p*t, origin:2*t, v:2+p};
      case 'functions':return {x:t<=2?2+3*t:t<=4?8:8+(p-8)*(t-4)/4,
        v:t===2||t===4?null:t<2?3:t<4?0:(p-8)/4};
      case 'mech4':{
        const a=(p+2)/2;
        return {x:-2*t+a*t*t/2,v:-2+a*t,a};
      }
      case 'mech5':{
        const stop=8/p, u=Math.min(t,stop);
        return {v:Math.max(0,8-p*u),x:8*u-p*u*u/2,stop,finish:32/p};
      }
      case 'mech6':{
        const u=Math.min(t,p/5);
        return {y:Math.max(0,p*u-5*u*u),v:p-10*u,peak:p*p/20,up:p/10};
      }
    }
  }
  const cap=(id,p)=>id==='mech6'?p/5:views[id].end;
  const num=n=>(Math.abs(n-Number(n.toFixed(3)))>1e-8?'≈ ':'')+fmt(n);
  const xy=(x,y)=>clean(x)+' '+clean(y);
  const line=(x,y,X,Y,color=grid,w=1,dash='')=>`<path d="M${xy(x,y)}L${xy(X,Y)}" stroke="${color}" stroke-width="${w}" ${dash?'stroke-dasharray="'+dash+'"':''}/>`;
  const txt=(x,y,s,color=ink,anchor='middle',size=13)=>`<text x="${clean(x)}" y="${clean(y)}" fill="${color}" text-anchor="${anchor}" font-size="${size}">${s}</text>`;
  const dot=(x,y,c=blue,r=5)=>`<circle cx="${clean(x)}" cy="${clean(y)}" r="${r}" fill="${c}" stroke="white" stroke-width="1.5"/>`;
  const path=(pairs,c=blue,w=3,dash='')=>`<path d="M${pairs.map(a=>xy(...a)).join('L')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-dasharray="${dash}"/>`;
  const box=(x,y,w,h,fill,r=3)=>`<rect x="${clean(x)}" y="${clean(y)}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  function robot(x,y,c=blue){
    return `<g transform="translate(${xy(x,y)})">
      <path d="M-6 -20v-6h10" stroke="${ink}" stroke-width="1.8" fill="none"/>
      ${dot(5,-26,red,3)}${box(-12,-21,24,16,c,5)}${box(-7,-17,14,6,'#eff9ff',2)}
      ${box(-4,-16,3,4,ink,1)}${box(2,-16,3,4,ink,1)}
      ${box(-15,-8,30,6,ink,2)}${dot(-9,-4,ink,4)}${dot(9,-4,ink,4)}</g>`;
  }
  function ruler(X,marks,y=64){
    return line(14,y,346,y,ink,1.4)+marks.map(v=>line(X(v),y,X(v),y+5,ink)+txt(X(v),y+19,num(v))).join('')+txt(351,y-6,'м',ink,'end',12);
  }
  function graph({end,step,marks,yName,t,points,value,under,top=118,bottom=226,left=38,right=330}){
    const X=n=>left+n/end*(right-left);
    const Y=n=>bottom-(n-marks[0])/(marks.at(-1)-marks[0])*(bottom-top);
    let g=txt(left-26,top-12,yName,ink,'start')+txt(352,bottom+24,'t, с',ink,'end',12);
    for(let i=0;i<=end;i+=step) g+=line(X(i),top,X(i),bottom,grid)+txt(X(i),bottom+17,num(i));
    for(const n of marks)g+=line(left,Y(n),right,Y(n),n===0?'#687c79':grid,n===0?1.5:1)+txt(left-7,Y(n)+4,num(n),ink,'end');
    g+=line(left,top,left,bottom,'#687c79',1.2);
    if(under)g+=under(X,Y);
    g+=path(points.map(([a,b])=>[X(a),Y(b)]));
    g+=line(X(t),top-2,X(t),bottom,ink,1.2,'3 3')+dot(X(t),Y(value));
    return g;
  }
  function render(id,p,t,{onboard=false,blind=false,forecast=false}={}){
    const z=observe(id,p,t);
    let g='', metrics=[], title=views[id].label, height=256;
    if(id==='mech2'){
      const origin=onboard?z.origin:0, X=n=>25+n*17;
      const pos=z.x-origin, scan=7-origin;
      title=onboard?'Камера на платформе':'Камера у рельсов';
      if(!blind)title+=' · пунктиром показан сканер';
      g+=box(X(z.origin-origin),55,238,8,'#506c69',2);
      for(let j=0;j<=14;j++)g+=line(X(z.origin-origin+j),55,X(z.origin-origin+j),60,'white',1);
      g+=line(X(scan),24,X(scan),65,red,1.7,'4 3')+box(X(scan)-13,13,26,8,red);
      g+=txt(X(scan)+18,21,'сканер',red,'start',12)+robot(X(pos),55)+ruler(X,[0,3,6,9,12,15,18],69);
      g+=graph({end:2,step:0.5,marks:[0,5,10,15,20],yName:onboard?'x′, м':'x, м',t,top:123,
        points:[[0,7],[2,7+2*(p+(onboard?0:2))]],value:pos,
        under:(x,y)=>path([[x(0),y(7)],[x(2),y(onboard?3:7)]],red,2,'5 4')});
      metrics=[['У рельсов',num(z.x)+' м'],['На настиле',num(z.local)+' м'],['До сканера',num(Math.abs(z.x-7))+' м']];
      if(blind) height=94;
    } else if(id==='functions'){
      const X=x=>24+(x+4)*26;
      g+=ruler(X,[-4,-2,0,2,4,6,8])+box(X(5)-11,8,22,9,red)+line(X(5),17,X(5),64,red,2,'3 3');
      g+=robot(X(z.x),64);
      g+=graph({end:8,step:1,marks:[-4,0,4,8],yName:'x, м',t,value:z.x,points:[[0,2],[2,8],[4,8],[8,p]],
        under:(x,y)=>line(x(0),y(5),x(8),y(5),red,1.6,'4 3')+dot(x(1),y(5),red,4)+
          (p<=5?dot(x(4+12/(8-p)),y(5),red,4):'')});
      metrics=[['Координата',num(z.x)+' м'],['Скорость vₓ',z.v===null?'излом':num(z.v)+' м/с'],['До датчика',num(Math.abs(z.x-5))+' м']];
    } else if(id==='mech4'){
      const X=x=>24+(x+10)*25;
      g+=ruler(X,[-10,-8,-6,-4,-2,0,2]);
      for(let j=0;j<=4;j++)g+=dot(X(observe(id,p,j/2).x),55,'#8e9dba',4);
      g+=robot(X(z.x),64);
      g+=graph({end:2,step:0.5,marks:[-8,-4,0,4,8],yName:'vₓ, м/с',t,value:z.v,points:[[0,-2],[2,p]],
        under:(x,y)=>line(x(1),y(-8),x(1),y(8),red,1.8,'4 3')});
      metrics=[['Положение',num(z.x)+' м'],['Скорость vₓ',num(z.v)+' м/с'],['Ускорение',num(z.a)+' м/с²']];
    } else if(id==='mech5'){
      const X=x=>22+9.5*x;
      g+=ruler(X,[0,4,8,12,16,20,24,28,32]);
      g+=line(X(16),14,X(16),64,red,2,'4 3')+txt(X(16),12,'цель',red);
      g+=robot(X(z.x),64);
      if(forecast)g+=line(14,32,346,32,grid,1.3)+robot(X(4*Math.min(t,2)-Math.min(t,2)**2),32,red);
      g+=graph({end:8,step:1,marks:[0,2,4,6,8],yName:'vₓ, м/с',t,value:z.v,points:[[0,8],[z.stop,0],[8,0]],
        under:(x,y)=> {
          const u=Math.min(t,z.stop);
          let area=`<path d="M${xy(x(0),y(0))}L${xy(x(0),y(8))}L${xy(x(u),y(z.v))}L${xy(x(u),y(0))}Z" fill="#ccdcff"/>`;
          if(forecast)area+=path([[x(0),y(4)],[x(2),y(0)]],red,2,'5 4');
          return area;
        }});
      metrics=[['Пройдено',num(z.x)+' м'],['Скорость',num(z.v)+' м/с'],['Остановка',num(z.finish)+' м']];
      if(forecast) {
        title='Синяя 8 м/с · рыжая 4 м/с';
        metrics=[['Синяя',num(z.x)+' м'],['Рыжая',num(4*Math.min(t,2)-Math.min(t,2)**2)+' м']];
      }
      if(blind)height=91;
    } else if(id==='mech6'){
      const Y=y=>226-9*y;
      g+=txt(41,21,'Полёт',ink)+txt(217,21,'Высота от времени',ink);
      g+=line(10,226,79,226,ink,2)+line(44,40,44,226,'#94aaa4',1.3,'4 3');
      const y=Y(z.y);
      for(let i=0;i<=Math.floor(p/2.5);i++)g+=dot(44,Y(observe(id,p,0.5*i).y),'#c4d2ec',3);
      g+=`<g transform="translate(44 ${clean(y)})"><circle r="10" fill="#ec8855" stroke="${ink}" stroke-width="1.5"/>
         <path d="M-10 0H10M0 -10V10M-7 -7Q-1 0 -7 7M7 -7Q1 0 7 7" stroke="${ink}" fill="none" stroke-width="1.2"/></g>`;
      if(!blind)g+=line(67,y-8,67,y+14,red,2)+`<path d="M62 ${clean(y+9)}l5 7 5 -7" fill="${red}"/>`+txt(75,y+2,'g',red);
      g+=graph({end:4,step:1,marks:[0,5,10,15,20],top:46,left:108,yName:'y, м',t,value:z.y,
        points:Array.from({length:81},(_,i)=>{const u=i*p/400;return [u,observe(id,p,u).y]}),
        under:(x,y)=>line(x(1.5),y(0),x(1.5),y(20),red,1.7,'4 3')+line(55,y(z.y),x(t),y(z.y),'#7a9691',1,'3 4')});
      metrics=[['Высота',num(z.y)+' м'],['Скорость vᵧ',num(z.v)+' м/с'],['Вершина',num(z.up)+' с']];
      title=forecast?'Бросок вверх · 15 м/с':'Пунктир · кадр в момент 1,5 с';
    }
    const label=title+'. '+(blind?'Начальные данные':num(t)+' с. '+metrics.map(([a,b])=>a+' '+b).join('. '));
    return {title,metrics:blind?[]:metrics,svg:`<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}" viewBox="0 0 360 ${height}"><g font-family="system-ui, sans-serif">${g}</g></svg>`};
  }
  return {views,observe,render,cap};
})();
