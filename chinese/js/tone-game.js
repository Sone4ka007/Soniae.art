(function toneGame(global){
'use strict';
const tr=(key,params)=>global.ChineseLabI18n.t(key,params);
const marks={'\u0304':1,'\u0301':2,'\u030c':3,'\u0300':4};
const inventory=new Set(`a ai an ang ao ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu ca cai can cang cao ce cen ceng cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo ci cong cou cu cuan cui cun cuo da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo e ei en eng er fa fan fang fei fen feng fo fou fu ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo ha hai han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun ka kai kan kang kao ke ken keng kong kou ku kua kuai kuan kuang kui kun kuo la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu lo long lou lu luan lun luo lü lüe ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nou nu nuan nuo nü nüe o ou pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun ran rang rao re ren reng ri rong rou ru rua ruan rui run ruo sa sai san sang sao se sen seng sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang shui shun shuo si song sou su suan sui sun suo ta tai tan tang tao te teng ti tian tiao tie ting tong tou tu tuan tui tun tuo wa wai wan wang wei wen weng wo wu xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun ya yan yang yao ye yi yin ying yo yong you yu yuan yue yun za zai zan zang zao ze zei zen zeng zha zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo zi zong zou zu zuan zui zun zuo m n ng hm hng`.split(' '));
function parsePinyin(pinyin,hanzi){
 const chars=[...String(hanzi||'')].filter(c=>/[\u3400-\u9fff]/u.test(c)), n=chars.length;
 if(!n||!/^[\u3400-\u9fff\s·]+$/u.test(hanzi))return null;
 const raw=String(pinyin||'').trim().toLowerCase().replace(/u:/g,'ü').replace(/v/g,'ü').normalize('NFD');
 if(!raw||/[/,;；，、()（）]/.test(raw))return null;
 const units=[], boundaries=new Set();let explicit=false;
 for(const c of raw){
  if(marks[c]){if(!units.length||units.at(-1).tone)return null;units.at(-1).tone=marks[c];}
  else if(c==='\u0308'){if(units.at(-1)?.letter!=='u')return null;units.at(-1).letter='ü';}
  else if(/[a-z]/.test(c)){units.push({letter:c,tone:0});}
  else if(/[0-5]/.test(c)){if(!units.length||units.at(-1).tone)return null;units.at(-1).tone=Number(c)||5;boundaries.add(units.length);explicit=true;}
  else if(/[\s'’·-]/.test(c)){if(units.length)boundaries.add(units.length);}
  else return null;
 }
 if(!units.length||units.length>80||n>18)return null;
 const hints=global.ChineseLabPinyinChars||{};
 const plain=s=>String(s||'').normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/g,'').normalize('NFC');
 const memo=new Map();
 function solve(at,k){
  if(at===units.length&&k===n)return {score:0,paths:[[]]};
  if(at>=units.length||k>=n||units.length-at<n-k)return null;
  const key=at+','+k;if(memo.has(key))return memo.get(key);
  let best=null;
  for(let end=at+1;end<=Math.min(units.length,at+7);end++){
   if(end>at+1&&boundaries.has(end-1))break;
   const seg=units.slice(at,end),base=seg.map(u=>u.letter).join(''),tones=seg.filter(u=>u.tone);
   if(!inventory.has(base)||tones.length>1)continue;
   if(explicit&&tones.length&&/[1-5]/.test(raw)&&!boundaries.has(end))continue;
   const rest=solve(end,k+1);if(!rest)continue;
   const score=rest.score+(plain(hints[chars[k]])===base?4:0);
   const item={base,tone:tones[0]?.tone||5};
   const paths=rest.paths.map(p=>[item,...p]);
   if(!best||score>best.score)best={score,paths:paths.slice(0,3)};
   else if(score===best.score)best.paths.push(...paths.slice(0,Math.max(0,3-best.paths.length)));
  }
  memo.set(key,best);return best;
 }
 const result=solve(0,0);
 if(!result||result.paths.length!==1)return null;
 return result.paths[0];
}
function bank(lesson){return [...new Map((lesson.words||[]).map(w=>{const syllables=parsePinyin(w.pinyin,w.hanzi);return syllables?[w.hanzi,{...w,syllables}]:null;}).filter(Boolean)).values()];}
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
function init(lesson,progress){
 const words=shuffle(bank(lesson)),queue=words.map(w=>w.hanzi);
 return {toneGame:1,queue,index:0,selected:[],points:0,combo:0,best:0,correct:0,attempts:0,wrong:[],found:[],done:!queue.length,feedback:null};
}
function current(g,l){return bank(l).find(w=>w.hanzi===g.queue[g.index]);}
function action(g,l,act,val,a){
 if(act==='restart')return init(l,a.progress);
 if(g.done)return g;
 if(act==='advance'&&g.feedback){g.index++;g.selected=[];g.feedback=null;if(g.index>=g.queue.length)g.done=true;return g;}
 if(g.feedback)return g;
 const w=current(g,l);if(!w)return g;
 if(act==='undo'){g.selected.pop();return g;}
 if(act!=='tone'||![1,2,3,4,5].includes(Number(val)))return g;
 g.selected.push(Number(val));
 if(g.selected.length<w.syllables.length)return g;
 const expected=w.syllables.map(s=>s.tone),ok=expected.every((t,i)=>t===g.selected[i]);g.attempts++;
 g.feedback={hanzi:w.hanzi,pinyin:w.pinyin,ru:w.ru,expected,selected:[...g.selected],ok};
 if(ok){g.correct++;g.combo++;g.best=Math.max(g.best,g.combo);g.points+=10+Math.min(g.combo,10)*2;if(!g.found.includes(w.hanzi))g.found.push(w.hanzi);a.award(8,tr('tone.award'));}
 else{g.combo=0;if(!g.wrong.includes(w.hanzi))g.wrong.push(w.hanzi);a.miss(w.hanzi);if(g.queue.filter(x=>x===w.hanzi).length<3)g.queue.splice(Math.min(g.queue.length,g.index+4),0,w.hanzi);}
 a.speech(w.hanzi,false);return g;
}
const names=()=>['',tr('tone.name1'),tr('tone.name2'),tr('tone.name3'),tr('tone.name4'),tr('tone.name5')];
const symbols=['','ˉ','ˊ','ˇ','ˋ','·'];
const paths=['','M8 9 L52 9','M8 30 L52 9','M8 23 L29 34 L52 9','M8 9 L52 34','M30 22 l1 0'];
function render(g,l,a){
 const e=a.esc,w=current(g,l),b=bank(l);
 let out=a.header(tr('tone.title'),tr('tone.intro'),tr('tone.kicker'));
 out+=`<div class="wordarc-hud"><span>${e(tr('tone.points'))} <b>${g.points}</b></span><span>${e(tr('tone.combo'))} <b>×${g.combo}</b></span><span>${e(tr('tone.words'))} <b>${g.found.length}/${b.length}</b></span></div>`;
 if(g.done||!w)return out+`<div class="complete"><h4>${b.length?tr('tone.done'):tr('tone.empty')}</h4><p>${e(tr('tone.stats',{correct:g.correct,attempts:g.attempts,wrong:g.wrong.length,best:g.best}))}</p>${g.wrong.length?`<p>${g.wrong.map(e).join(' · ')}</p>`:''}<button type="button" class="action-btn" data-action="tone-restart">${e(tr('tone.restart'))}</button></div>`;
 const chars=[...w.hanzi].filter(c=>/[\u3400-\u9fff]/u.test(c));
 out+=`<div class="tone-card"><p>${e(w.ru)}</p><div class="tone-slots">${w.syllables.map((s,i)=>`<div class="tone-slot ${g.selected.length===i&&!g.feedback?'active':''} ${g.feedback?(g.feedback.selected[i]===s.tone?'good':'bad'):''}"><strong>${e(chars[i]||'')}</strong><span>${e(s.base)}</span><b>${g.feedback?symbols[s.tone]:g.selected[i]?symbols[g.selected[i]]:'?'}</b></div>`).join('')}</div><small>${g.feedback?tr('tone.correctTones'):tr('tone.syllable',{current:Math.min(g.selected.length+1,w.syllables.length),total:w.syllables.length})}</small></div>`;
 out+=`<div class="tone-keys">${[1,2,3,4,5].map(t=>`<button type="button" data-action="tone-pick" data-value="${t}" ${g.feedback?'disabled':''} aria-label="${t===5?tr('tone.neutralAria'):tr('tone.aria',{number:t})}"><svg viewBox="0 0 60 42" aria-hidden="true"><path d="${paths[t]}" fill="none" stroke="currentColor" stroke-width="${t===5?7:3.5}" stroke-linecap="round" stroke-linejoin="round"/></svg><b>${t===5?'0':t}</b><small>${e(names()[t])}</small></button>`).join('')}</div>`;
 if(g.feedback)out+=`<div class="tone-result ${g.feedback.ok?'good':'bad'}" role="status"><strong>${g.feedback.ok?tr('tone.correct'):tr('tone.answer')} ${e(w.pinyin)}</strong><span>${g.feedback.ok?'+8 XP':tr('tone.yourAnswer',{answer:g.feedback.selected.map(t=>t===5?0:t).join(' · ')})}</span><button type="button" class="quest-reveal" data-speak="${e(w.hanzi)}">${e(tr('tone.listen'))}</button><small>${e(tr('tone.next'))}</small></div>`;
 else out+=`<div class="tone-result"><button type="button" class="quest-reveal" data-action="tone-undo" ${g.selected.length?'':'disabled'}>${e(tr('tone.undo'))}</button><button type="button" class="quest-reveal" data-speak="${e(w.hanzi)}">${e(tr('tone.listen'))}</button><small>${e(tr('tone.note'))}</small></div>`;
 return out;
}
global.ChineseLabToneGame=Object.freeze({init,action,render,bank,parsePinyin,current});
})(window);
