(function speechEngine(global){
 'use strict';
 let current=null,serial=0,lastFailure=null,lastEngine='',filesPreferred=false,manifest=null;
 const voiceKey=v=>v.voiceURI||v.name;
 const read=(key,defaultValue='')=>{try{return global.localStorage.getItem(key)||defaultValue;}catch{return defaultValue;}};
 function write(key,value){try{if(value)global.localStorage.setItem(key,value);else global.localStorage.removeItem(key);}catch{}}
 const preference=()=>read('chinese-lab-voice');
 function setVoice(id){write('chinese-lab-voice',id);filesPreferred=false;}
 const mode=()=>read('chinese-lab-speech-mode','auto');
 function setMode(value){if(['auto','native','files'].includes(value)){write('chinese-lab-speech-mode',value);filesPreferred=false;stop();}}
 const synth=()=>global.speechSynthesis;
 const nativeAvailable=()=>!!synth()&&typeof global.SpeechSynthesisUtterance==='function';
 const filesAvailable=()=>typeof global.Audio==='function'&&typeof global.TextEncoder==='function';
 const available=()=>nativeAvailable()||filesAvailable();
 function chineseVoices(){
  try{return (synth()?.getVoices()||[]).filter(v=>/^(zh|cmn)(?:[-_]|$)/i.test(v.lang||''));}catch{return [];}
 }
 function fileKey(text){
  let hash=0xcbf29ce484222325n;
  for(const b of new global.TextEncoder().encode(text.normalize('NFC').trim()))hash=BigInt.asUintN(64,(hash^BigInt(b))*0x100000001b3n);
  return hash.toString(16).padStart(16,'0');
 }
 if(filesAvailable()&&typeof global.fetch==='function')global.fetch('/chinese/audio/manifest.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(m=>{if(Array.isArray(m?.keys))manifest=new Set(m.keys);}).catch(()=>{});
 function clean(r){if(r?.timer){global.clearTimeout(r.timer);r.timer=null;}}
 function stop(){
  const old=current;current=null;serial++;clean(old);
  if(old?.audio){try{old.audio.pause();old.audio.removeAttribute('src');old.audio.load();}catch{}}
  try{if(nativeAvailable()&&(old?.utterance||synth().speaking||synth().pending||synth().paused))synth().cancel();}catch{}
 }
 function speak(text,opts={}){
  text=String(text||'').trim();if(!text)return false;
  if(opts.automatic&&current&&current.text===text)return true;
  if(opts.automatic&&current?.opts.automatic===false&&current.started)return true;
  stop();
  const r={id:serial,text,opts,history:[],lastVoice:'',timer:null,utterance:null,audio:null,started:false,triedFiles:false,nativeAttempts:0};
  current=r;
  const valid=()=>current===r&&r.id===serial;
  function fail(error){
   if(!valid())return;clean(r);current=null;
   lastFailure={error:error||'synthesis-failed',attempts:r.history.length,history:[...r.history],voice:r.lastVoice};
   opts.onError?.(lastFailure.error,lastFailure);
  }
  function began(engine){if(!valid())return;r.started=true;lastEngine=engine;lastFailure=null;clean(r);opts.onStart?.();}
  function ended(){if(!valid())return;clean(r);current=null;opts.onEnd?.();}
  function playFile(){
   if(!valid())return;
   r.triedFiles=true;
   const key=filesAvailable()?fileKey(text):null;
   if(!key||(manifest&&!manifest.has(key))){r.history.push('audio-not-in-course');if(mode()!=='files'&&!r.nativeAttempts)playNative();else fail(r.history.at(-2)||'audio-not-in-course');return;}
   r.utterance=null;clean(r);
   const audio=new global.Audio('/chinese/audio/'+key+'.mp3');r.audio=audio;
   audio.preload='auto';audio.playbackRate=Math.max(.65,Math.min(1.5,(Number(opts.rate)||.9)/.9));
   const same=()=>valid()&&r.audio===audio;
   function fileError(code){if(!same())return;clean(r);r.history.push(code);r.audio=null;try{audio.pause();audio.removeAttribute('src');audio.load();}catch{}if(mode()!=='files'&&!r.nativeAttempts)playNative();else fail(code);}
   audio.onplaying=()=>{if(!same())return;if(mode()==='auto')filesPreferred=true;began('files');};
   audio.onended=()=>{if(same())ended();};
   audio.onerror=()=>fileError('audio-file-unavailable');
   r.timer=global.setTimeout(()=>{if(same()&&!r.started)fileError('audio-no-start');},8000);
   try{const playing=audio.play();if(playing?.catch)playing.catch(e=>fileError(e?.name==='NotAllowedError'?'audio-not-allowed':'audio-file-unavailable'));}catch{fileError('audio-file-unavailable');}
  }
  function playNative(){
   if(!valid())return;
   if(!nativeAvailable()){r.history.push('unsupported');if(mode()!=='native'&&!r.triedFiles)playFile();else fail('unsupported');return;}
   r.nativeAttempts++;r.started=false;clean(r);
   const engine=synth(),utter=new global.SpeechSynthesisUtterance(text);r.utterance=utter;
   utter.lang='zh-CN';utter.rate=Number(opts.rate||.9);utter.pitch=1;
   const voices=chineseVoices(),preferred=voices.find(v=>voiceKey(v)===preference());
   // First attempt restores the pre-arcade synchronous voice selection.
   // The retry lets the OS choose its own Mandarin voice.
   const oldChoice=voices.find(v=>/zh[-_]CN/i.test(v.lang))||voices.find(v=>/^zh/i.test(v.lang));
   if(r.nativeAttempts===1&&(preferred||oldChoice))utter.voice=preferred||oldChoice;
   r.lastVoice=utter.voice?.name||'Системный выбор (zh-CN)';
   const same=()=>valid()&&r.utterance===utter;
   function nativeError(error){
    if(!same())return;clean(r);r.history.push(error||'synthesis-failed');r.utterance=null;
    try{engine.cancel();}catch{}
    if(r.nativeAttempts<2&&error!=='not-allowed'){r.timer=global.setTimeout(playNative,100);return;}
    if(mode()!=='native'&&!r.triedFiles)playFile();else fail(error);
   }
   utter.onstart=()=>{if(same())began('native');};
   utter.onend=()=>{if(same())ended();};
   utter.onerror=e=>nativeError(e?.error||'synthesis-failed');
   try{
    if(engine.paused)engine.resume();
    engine.cancel();
    r.timer=global.setTimeout(()=>{if(same()&&!r.started)nativeError('no-start');},3500);
    engine.speak(utter);
   }catch{nativeError('synthesis-failed');}
  }
  if(mode()==='files'||(mode()==='auto'&&filesPreferred))playFile();else playNative();
  return true;
 }
 function status(){const voices=chineseVoices();return {available:available(),nativeAvailable:nativeAvailable(),chineseVoices:voices.length,voices:voices.map(v=>({id:voiceKey(v),name:v.name,lang:v.lang,local:v.localService})),preferred:preference(),mode:mode(),lastEngine,filesCount:manifest?.size??null,failure:lastFailure,active:!!current};}
 global.ChineseLabSpeech=Object.freeze({available,speak,stop,status,setVoice,setMode,fileKey});
})(window);
