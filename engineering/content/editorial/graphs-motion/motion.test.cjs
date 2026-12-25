// Run with node --test motion.test.cjs. No network or third-party packages.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const sandbox = vm.createContext({window:{}});
for (const name of ['motion-course','motion-practice','motion-scenes','task-lesson-links']) {
  vm.runInContext(read(name+'.js'),sandbox,{filename:name+'.js'});
}
const {MotionCourse:C,MotionPractice:P,MotionScenes:S,ENGINEERING_TASK_LINKS:L} = sandbox.window;
const close = (x,y) => assert.ok(Math.abs(x-y)<1e-8,`${x} vs ${y}`);

test('Existing topics, exam links, numeric input and transfer questions',()=>{
  assert.equal(new Set(C.idList).size,6);
  for(const id of C.idList) assert.ok(L.byLesson[id].includes(C.units[id].task),id);
  for(const [text,n] of [['−2,5',-2.5],['0,4',0.4],['+.5',0.5],['–3',-3],[' 0 ',0]])close(C.parse(text),n);
  for(const text of ['','−',',','1,,0','1.2.3','1 м','Infinity','0x10'])assert.ok(Number.isNaN(C.parse(text)));
  const expected={mech2:[3-4,6-7],functions:[(-1-9)/4,3+5/2.5],mech4:[(-5-3)/4,2+3/2],
    mech5:[12/3,12*.5+6*4],mech6:[2*12/10,12**2/20]};
  for(const [id,values] of Object.entries(expected)){
    const u=C.units[id];
    assert.deepEqual(Array.from(u.assessment,q=>q.value),values);
    assert.ok(u.picks[u.correct] && u.reveal && u.refs);
  }
});

test('All slider settings, both cameras, 101 instants each and a unique reachable goal',()=>{
  let observations=0;
  for(const [id,view] of Object.entries(S.views)){
    const u=C.units[id], [,,min,max,step]=u.knob, hits=[];
    for(let p=min;p<=max;p+=step){
      const end=S.cap(id,p);
      const target=S.observe(id,p,view.focus);
      const attained={mech2:target.x===7,functions:target.x===5,mech4:target.v===0,
        mech5:target.x===16,mech6:target.v===0};
      if(attained[id])hits.push(p);
      for(let j=0;j<=100;j++){
        const t=end*j/100, z=S.observe(id,p,t);
        observations++;
        switch(id){
          case 'mech2':
            close(z.x-z.local,2*t);close(z.local,7+p*t);close(z.v,p+2);break;
          case 'functions':
            close(z.x,2+3*Math.min(t,2)+(p-8)*Math.max(0,t-4)/4);
            if(t===2||t===4)assert.equal(z.v,null);
            else close(z.v,t<2?3:t<4?0:(p-8)/4);
            break;
          case 'mech4':
            close(z.v,(-2)*(1-t/2)+p*t/2);close(z.x,(z.v-2)*t/2);close(z.a,(p+2)/2);break;
          case 'mech5':
            close(z.v,Math.max(0,8-p*t));close(z.x,(64-z.v**2)/(2*p));
            if(t>=8/p)close(z.x,32/p);
            break;
          case 'mech6':
            close(z.v,p-10*t);close(z.y,(p**2-z.v**2)/20);
            close(z.y,S.observe(id,p,end-t).y);break;
        }
        if(j%25===0)for(const mode of [{},{onboard:true},{blind:true,forecast:true}]){
          const {svg,metrics}=S.render(id,p,t,mode);
          assert.doesNotMatch(svg+JSON.stringify(metrics),/NaN|undefined|Infinity/);
          assert.match(svg,/role="img" aria-label="[^"]+"/);
          if(mode.blind)assert.equal(metrics.length,0);
        }
      }
    }
    assert.deepEqual(hits,[u.target]);
  }
  assert.equal(observations,5353);
});

test('Local day boundaries, drafts, missed days, hint, replay and first due date',()=>{
  const today=P.day(new Date(2026,11,31,23,59));
  assert.equal(P.day(new Date(2027,0,1,0,1)),today+1);
  const data=P.load(()=>'{');
  assert.equal(P.upcoming(data),'mech2');
  data.lessons.mech4={step:2,done:false};
  data.last='mech4';
  assert.equal(P.upcoming(P.load(()=>JSON.stringify(data))),'mech4');
  P.finish(data,'mech4',today);
  P.finish(data,'mech4',today+20);
  let card=data.cards.mech4;
  assert.equal(card.due,today+1);
  assert.equal(P.due(data.cards,today).length,0);
  assert.deepEqual(Array.from(P.due(data.cards,today+14)),['mech4']);
  for(const dt of [3,7,14,30,30]){
    const now=card.due+5;
    card=P.grade(card,false,now);
    assert.equal(card.due,now+dt);
  }
  const retry=P.grade(card,true,card.due);
  assert.equal(retry.due,card.due+1);
  assert.equal(retry.level,0);
  assert.equal(retry.reviews,6);
  assert.equal(P.upcoming(P.load(()=>{throw Error('disabled')})),'mech2');
});

test('126 distinct review prompts, with independent expected answers',()=>{
  const prompts=new Set();
  for(let k=0;k<7;k++){
    const expected={
      mech2:[-3-2*k,-6-2*k,7+2*k], functions:[-1.5-k,-3-2*k,5+k],
      mech3:[3+k,5+k,6+k], mech4:[-1.5-k,2+k,3+4*k],
      mech5:[(2+k)**2,-8-4*k,9+3*k],mech6:[.8+k/5,5*(k+2)**2,-5]
    };
    for(const id of C.idList)for(let type=0;type<3;type++){
      const q=P.review(id,k*3+type);
      close(q.value,expected[id][type]);
      close(C.parse(C.fmt(q.value)),q.value);
      assert.ok(q.hint && q.solution && q.unit);
      prompts.add(q.text);
    }
  }
  assert.equal(prompts.size,126);
});

test('60 two-robot problems, calculated again from the numbers displayed to the learner',()=>{
  const nums=text=>text.match(/\d+(?:,\d+)?/g).map(C.parse);
  const packs=new Set(), signs=new Set();
  for(let i=0;i<60;i++){
    const {situation,tasks}=P.challenge(i);
    const [v,gap,w]=nums(situation), [delay,b]=nums(tasks[1].text), [line]=nums(tasks[2].text);
    const meet=gap/(v-w), stopTime=v/b, distance=v*delay+(v/2)*stopTime;
    const reserve=line-v*meet-distance;
    close(tasks[0].value,meet);close(tasks[1].value,distance);close(tasks[2].value,reserve);
    for(const q of tasks)close(C.parse(C.fmt(q.value)),q.value);
    packs.add([v,gap,w,delay,b,line].join('/'));
    signs.add(Math.sign(reserve));
  }
  assert.equal(packs.size,60);
  assert.equal(signs.size,3);
});

test('Local scripts, styles, manifest and revised lesson files match service worker URLs',()=>{
  const base='https://example.test/engineering/';
  const shell=vm.runInNewContext(read('sw.js')+';shell',{URL,self:{location:{href:base+'sw.js'},addEventListener(){}}});
  for(const url of shell){
    assert.ok(url.startsWith(base));
    const file=url.slice(base.length).split('?')[0];
    if(file)assert.ok(fs.existsSync(path.join(root,file)),file);
  }
  for(const [,file] of read('index.html').matchAll(/(?:src|href)="\.\/([^"]+)"/g)){
    assert.ok(shell.includes(base+file),file);
  }
  for(const id of ['reference','functions']){
    const file='content/lessons/gm-lesson-'+id+'.json';
    JSON.parse(read(file));
    assert.ok(shell.includes(base+file+'?v=064'));
  }
});
