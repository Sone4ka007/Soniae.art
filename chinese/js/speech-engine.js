(function speechEngine(global){
 'use strict';
 let current=null,serial=0;
 const synth=()=>global.speechSynthesis;
 const available=()=>!!synth()&&typeof global.SpeechSynthesisUtterance==='function';
 function chineseVoices(){
  try{return (synth()?.getVoices()||[]).filter(v=>/^zh(?:[-_]|$)|^cmn(?:[-_]|$)/i.test(v.lang||'')).sort((a,b)=>Number(/^(zh|cmn)[-_](CN|Hans)(?:[-_]|$)/i.test(b.lang))-Number(/^(zh|cmn)[-_](CN|Hans)(?:[-_]|$)/i.test(a.lang))||Number(b.localService)-Number(a.localService));}catch{return [];}
 }
 function clean(r){if(r?.timer){global.clearTimeout(r.timer);r.timer=null;}}
 function stop(){
  const old=current;current=null;serial++;clean(old);
  try{if(available()&&(old||synth().speaking||synth().pending||synth().paused))synth().cancel();}catch{}
 }
 function speak(text,opts={}){
  text=String(text||'').trim();if(!text)return false;
  if(!available()){opts.onError?.('unsupported');return false;}
  const engine=synth(),busy=!!(current||engine.speaking||engine.pending||engine.paused);
  stop();
  const r={id:serial,text,opts,attempt:0,utterance:null,timer:null,started:false};
  current=r;
  const valid=()=>current===r&&r.id===serial;
  function fail(error){
   if(!valid())return;clean(r);current=null;
   opts.onError?.(error||'synthesis-failed');
  }
  function launch(){
   if(!valid())return;
   clean(r);r.started=false;
   const voices=chineseVoices();
   const utter=new global.SpeechSynthesisUtterance(text);
   r.utterance=utter; // Keep a strong reference until the utterance finishes.
   utter.lang='zh-CN';utter.rate=Math.max(.5,Math.min(1.5,Number(opts.rate)||.9));utter.pitch=1;utter.volume=1;
   // First try a Mandarin voice, then let the platform select by language.
   if(r.attempt===0&&voices.length)utter.voice=voices[0];
   else if(r.attempt===2&&voices.length>1)utter.voice=voices[1];
   const same=()=>valid()&&r.utterance===utter;
   function retry(error){
    if(!same())return;clean(r);
    if(error==='not-allowed'||r.attempt>=2){fail(error);return;}
    r.attempt++;r.utterance=null;
    try{engine.cancel();}catch{}
    r.timer=global.setTimeout(launch,140);
   }
   utter.onstart=()=>{if(!same())return;r.started=true;clean(r);opts.onStart?.();};
   utter.onend=()=>{if(!same())return;clean(r);current=null;opts.onEnd?.();};
   utter.onerror=e=>{if(!same())return;retry(e?.error||'synthesis-failed');};
   try{
    if(engine.paused)engine.resume();
    r.timer=global.setTimeout(()=>{if(same()&&!r.started)retry('no-start');},4000);
    engine.speak(utter);
   }catch{retry('synthesis-failed');}
  }
  // Android Chromium can drop a new utterance if cancel and speak occur in
  // the same event. Keep the initial gesture synchronous when the engine is idle.
  if(busy)r.timer=global.setTimeout(launch,100);else launch();
  return true;
 }
 function status(){return {available:available(),chineseVoices:chineseVoices().length,active:!!current};}
 global.ChineseLabSpeech=Object.freeze({available,speak,stop,status});
})(window);
