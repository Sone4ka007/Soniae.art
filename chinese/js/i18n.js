/* Locale catalog. Keep identifiers and progress independent of display language. */
(function(global){
 'use strict';
 const catalogs=Object.create(null);
 let locale='ru';
 function register(lang,messages){catalogs[lang]=Object.freeze({...catalogs[lang],...messages});}
 function t(key,params={}){const value=catalogs[locale]?.[key]??catalogs.ru?.[key]??key;return value.replace(/\{(\w+)\}/g,(match,name)=>Object.hasOwn(params,name)?String(params[name]):match);}
 function setLocale(lang){if(!catalogs[lang])return false;locale=lang;return true;}
 global.ChineseLabI18n=Object.freeze({register,t,setLocale,getLocale:()=>locale});
})(window);
