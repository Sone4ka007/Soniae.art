(function(global) {
  'use strict';
  // These are learning associations, never claims about the historical origin
  // of characters. Meaningful compounds use ordinary contemporary meanings.
  const entries = global.ChineseLabMnemonicDataRU;
  const byLesson = Object.freeze({
    1:Object.freeze(Object.fromEntries(entries.map(([word,kind,cue,recall])=>
      [word,Object.freeze({word,kind,cue,recall})]
    )))
  });
  global.ChineseLabMnemonics=Object.freeze({
    get(lessonId,word){return byLesson[lessonId]?.[word] || null;},
    list(lessonId){return Object.values(byLesson[lessonId]||{});}
  });
})(typeof window!=='undefined'?window:globalThis);
