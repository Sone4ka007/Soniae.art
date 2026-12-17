(function trainingPlanner(global){
'use strict';
const labels=Object.freeze({get pairs(){return global.ChineseLabI18n.t('training.pairs');},get wordSnake(){return global.ChineseLabI18n.t('training.wordSnake');},get tones(){return global.ChineseLabI18n.t('training.tones');},get input(){return global.ChineseLabI18n.t('training.input');},get restoreStory(){return global.ChineseLabI18n.t('training.restoreStory');},get recall(){return global.ChineseLabI18n.t('training.recall');},get hanziMatch(){return global.ChineseLabI18n.t('training.hanziMatch');},get build(){return global.ChineseLabI18n.t('training.build');},get rogue(){return global.ChineseLabI18n.t('training.rogue');}});
const weights={pairs:1,wordSnake:1.25,tones:1,input:1.5,restoreStory:1.5,recall:1,hanziMatch:1,build:1,rogue:1.3};
const durations=[5,10,15,20,30];
const DAY=86400000;
function pool(lessons,ids){
 const selected=new Set(ids.map(Number)),by=new Map();
 for(const l of lessons)if(selected.has(Number(l.id)))for(const w of l.words||[]){
  if(!w?.hanzi||!String(w.ru||'').trim())continue;
  if(!by.has(w.hanzi))by.set(w.hanzi,{...w,lessonIds:[l.id]});
  else if(!by.get(w.hanzi).lessonIds.includes(l.id))by.get(w.hanzi).lessonIds.push(l.id);
 }
 return [...by.values()];
}
function eligible(w,mode){
 if(mode==='tones')return !!global.ChineseLabToneGame?.parsePinyin(w.pinyin,w.hanzi);
 if(mode==='wordSnake'||mode==='hanziMatch')return /^[\u3400-\u9fff]+$/u.test(w.hanzi);
 if(mode==='build')return /^[\u3400-\u9fff]{2,4}$/u.test(w.hanzi);
 return true;
}
function priority(w,p,run,mode,now=Date.now()){
 const h=w.hanzi,r=p.srs?.[h],due=Number(r?.due),skills=p.trainingSkills?.[h],recent=run?.records?.[h],m=skills?.modes?.[mode];
 let score=0;
 if(r&&Number.isFinite(due)){
  if(due<=now)score+=12+Math.min(12,Math.max(0,(now-due)/DAY)*1.5);
  else score+=Math.max(0,6-(due-now)/DAY);
  score+=Math.min(8,Number(r.lapses||0)*2)+Math.min(5,Number(r.fsrs?.difficulty||0)*.5);
 }else score+=7;
 score+=Math.min(18,Math.max(0,Number(p.weak?.[h]||0))*2.5);
 if(skills){score+=Math.min(8,Math.max(0,(skills.wrong||0)-(skills.correct||0))*2);if(skills.lastCorrect&&now-skills.lastCorrect<DAY)score-=Math.min(5,(skills.correct||0)*1.2);}
 if(m)score+=Math.min(8,Math.max(0,(m.wrong||0)-(m.correct||0))*3);
 if(recent)score+=Math.min(18,(recent.wrong||0)*5)-Math.min(12,(recent.correct||0)*3)-Math.min(6,(recent.seen?.[mode]||0)*2);
 return score;
}
function selectWords(words,p,run,mode,seconds,now=Date.now()){
 const base=words.filter(w=>eligible(w,mode));
 const max=mode==='pairs'?Math.min(18,6*Math.max(1,Math.ceil(seconds/65))):Math.max(4,Math.min(18,Math.ceil(seconds/(mode==='wordSnake'?18:mode==='tones'?10:12))));
 const ordered=base.map(w=>({w,score:priority(w,p,run,mode,now)+Math.random()*1.5})).sort((a,b)=>b.score-a.score).map(x=>x.w);
 const picked=[],translations=new Set();
 // Let words from different selected lessons compete by priority; avoid
 // indistinguishable Russian answer labels in the existing pairs game.
 for(const w of ordered){
  if(mode==='pairs'&&translations.has(w.ru.trim()))continue;
  picked.push(w);translations.add(w.ru.trim());
  if(picked.length>=max)break;
 }
 return picked;
}
function readingChoices(lessons,ids,readings,words,p,run,now=Date.now()){
 const selected=new Set(ids.map(Number)),out=[];
 for(const l of lessons.filter(l=>selected.has(Number(l.id))))for(const [idx,r] of (readings?.[String(l.id)]||[]).entries()){
  if(!Array.isArray(r.lines)||!r.lines.length||!Array.isArray(r.questions)||!r.decision?.options?.length)continue;
  const text=r.lines.map(x=>x[0]).join(''),hits=words.filter(w=>text.includes(w.hanzi));
  const score=hits.reduce((sum,w)=>sum+Math.max(1,priority(w,p,run,'input',now)),0)/Math.sqrt(Math.max(1,r.lines.length))+(p.ciDone?.[r.id]?0:16)-(run?.readIds?.includes(r.id)?100:0);
  out.push({lessonId:l.id,idx,id:r.id,name:r.name,score});
 }
 return out.sort((a,b)=>b.score-a.score);
}
function availableModes(words,ids,lessons,readings,p,run){
 const hasReading=readingChoices(lessons,ids,readings,words,p,run).length>0;
 const readMode=hasReading?'input':ids.includes(109)?'restoreStory':null;
 const modes=['pairs','wordSnake','tones',readMode,'recall','hanziMatch','build','rogue'].filter(Boolean).filter(mode=>mode==='input'||mode==='restoreStory'||words.some(w=>eligible(w,mode)));
 return modes;
}
function plan(minutes,ids,lessons,readings,p,selectedModes=null){
 const length=durations.includes(Number(minutes))?Number(minutes):15;
 const words=pool(lessons,ids),all=availableModes(words,ids,lessons,readings,p,null),count=length===5?4:length===10?5:length===15?6:length===20?7:8;
 const modes=Array.isArray(selectedModes)?all.filter(mode=>selectedModes.includes(mode)):all.slice(0,count);
 if(!words.length||!modes.length)return [];
 let left=length*60;
 const result=modes.map((mode,i)=>{
  const remainWeight=modes.slice(i).reduce((sum,m)=>sum+weights[m],0);
  const seconds=i===modes.length-1?left:Math.round(left*weights[mode]/remainWeight);
  left-=seconds;return {mode,label:labels[mode],weight:weights[mode],seconds};
 });
 return result;
}
function budget(run){
 const seconds=Math.max(0,Math.ceil(run.remainingMs/1000)),stage=run.plan[run.index];if(!stage)return 0;
 const total=run.plan.slice(run.index).reduce((sum,s)=>sum+s.weight,0);
 return Math.max(1,Math.min(seconds,Math.round(seconds*stage.weight/total)));
}
function extend(run,lessons,readings,p){
 const all=availableModes(run.words,run.ids,lessons,readings,p,run);
 const allowed=Array.isArray(run.selectedModes)?all.filter(mode=>run.selectedModes.includes(mode)):all;
 const previous=run.plan.at(-1)?.mode;
 const ranked=allowed.filter(m=>m!==previous).sort((a,b)=>{
  const score=m=>run.words.filter(w=>eligible(w,m)).reduce((sum,w)=>sum+Math.max(0,priority(w,p,run,m)),0)/Math.max(1,run.words.length)-(run.completed.filter(s=>s.mode===m).length*6);
  return score(b)-score(a);
 });
 const mode=ranked[0]||allowed[0];if(!mode)return false;
 run.plan.push({mode,label:labels[mode],weight:weights[mode],seconds:Math.ceil(run.remainingMs/1000)});return true;
}
function record(p,run,mode,hanzi,correct,now=Date.now()){
 if(!hanzi||!run.words.some(w=>w.hanzi===hanzi))return;
 const rec=run.records[hanzi]||={correct:0,wrong:0,seen:{}};
 rec[correct?'correct':'wrong']++;rec.seen[mode]=(rec.seen[mode]||0)+1;
 const history=p.trainingSkills||={};
 const item=history[hanzi]||={correct:0,wrong:0,modes:{}};
 item[correct?'correct':'wrong']=(item[correct?'correct':'wrong']||0)+1;
 item.modes||={};const per=item.modes[mode]||={correct:0,wrong:0};
 per[correct?'correct':'wrong']=(per[correct?'correct':'wrong']||0)+1;
 item.last=now;if(correct)item.lastCorrect=now;
}
function clock(ms){const sec=Math.max(0,Math.ceil(ms/1000));return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');}
global.ChineseLabTraining=Object.freeze({labels,weights,durations,pool,eligible,priority,selectWords,readingChoices,availableModes,plan,budget,extend,record,clock});
})(window);
