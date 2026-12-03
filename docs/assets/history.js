/* Shwoop "Past days": a month picker and a day list built from static files data/history/index.json and YYYY-MM.json (same origin).
   Every file is checked before use; a bad file is skipped. All text is set with textContent (never as markup). Dates are plain calendar
   dates taken from the file, so time zones and daylight saving cannot move an entry to another day. */
(function(){
  'use strict';
  var BASE='data/history/',MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'],
    WD=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],MS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var V=typeof module!=='undefined'&&module.exports?require('./brief-view.js'):window.SHWOOP_BRIEF_VIEW;
  function isStr(v){return typeof v==='string';}
  function str(v,max){return isStr(v)?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max):'';}
  // Index: {months:[sorted unique YYYY-MM]}. Returns months newest first, or null when invalid.
  function parseIndex(j){
    var m=j&&j.months;
    if(!Array.isArray(m)||m.length>600||!m.every(function(x,i){return isStr(x)&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x)&&(!i||m[i-1]<x);}))return null;
    return m.slice().reverse();
  }
  function realDay(s){return isStr(s)&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;}
  // Month file, same rules as validateHistory in scripts/lib/schema.js. Returns clean entries, or null (skip the whole file) when invalid.
  function parseMonth(j,key){
    if(!j||typeof j!=='object'||j.month!==key||j.source!=='fred.stlouisfed.org'||!isStr(j.generatedAt)||isNaN(Date.parse(j.generatedAt))||!Array.isArray(j.entries)||j.entries.length>500)return null;
    var out=[];
    for(var i=0;i<j.entries.length;i++){
      var e=j.entries[i];
      if(!e||!isStr(e.title)||!e.title||!isStr(e.period)||!/^\d{4}-\d{2}(-\d{2})?$/.test(e.period)||(e.released===undefined?e.period.slice(0,7)!==key:!realDay(e.released)||e.released.slice(0,7)!==key)||!isStr(e.actual)||!e.actual||!(e.previous==null||isStr(e.previous))||(e.impact!==undefined&&!/^(High|Medium|Low)$/.test(e.impact)))return null;
      out.push({title:str(e.title,120),period:e.period,released:e.released,impact:e.impact||'—',actual:str(e.actual,24),previous:str(e.previous,24),forecast:'',time:''});
    }
    return out;
  }
  // Entries with a release day go in that day; entries without one (older files) go in one 'monthly' group. Days newest first.
  function group(entries){
    var d={},mo=[];
    entries.forEach(function(e){if(e.released)(d[e.released]=d[e.released]||[]).push(e);else mo.push(e);});
    var byTitle=function(a,b){return a.title<b.title?-1:a.title>b.title?1:0;};
    return {days:Object.keys(d).sort().reverse().map(function(k){return {key:k,entries:d[k].sort(byTitle)};}),monthly:mo.sort(byTitle)};
  }
  function monthName(key){return MONTHS[+key.slice(5,7)-1]+' '+key.slice(0,4);}
  function dayName(key,short){var u=new Date(Date.UTC(+key.slice(0,4),+key.slice(5,7)-1,+key.slice(8,10)));return (short?WD[u.getUTCDay()].slice(0,3):WD[u.getUTCDay()])+', '+MS[u.getUTCMonth()]+' '+u.getUTCDate();}
  function periodName(e){
    var y=e.period.slice(0,4),m=+e.period.slice(5,7);
    if(e.period.length===10)return shortDay(e.period)+', '+y;
    return /gdp/i.test(e.title)&&m%3===1?'Q'+((m-1)/3+1)+' '+y:MONTHS[m-1]+' '+y;
  }
  function shortDay(key){return MS[+key.slice(5,7)-1]+' '+(+key.slice(8,10));}
  function plural(n,w){return n+' '+w+(n===1?'':'s');}

  function init(doc,fetchFn,find){
    var $=function(id){return doc.getElementById(id);},el=function(t,c,s){var e=doc.createElement(t);if(c)e.className=c;if(s!=null)e.textContent=s;return e;};
    var sel=$('hist-month'),prev=$('hist-prev'),next=$('hist-next'),ctl=$('hist-ctl'),days=$('hist-days'),detail=$('hist-detail'),msg=$('hist-msg');
    if(!sel||!V)return Promise.resolve();
    if(V.arrows)V.arrows(days);
    var months=[],cache={},token=0,cur='',quiet=false,autoOpen=true;
    var mText='',jText='';
    function paintMsg(){msg.textContent=(jText?jText+" ":"")+mText;}
    function say(t){mText=t;paintMsg();}
    function getJson(path){return fetchFn(path,{cache:'no-store'}).then(function(r){if(!r.ok)return {missing:true};return r.json().then(function(j){return {json:j};},function(){return {bad:true};});},function(){return {missing:true};});}
    function load(key){
      if(cache[key])return Promise.resolve(cache[key]);
      return getJson(BASE+key+'.json').then(function(r){
        if(r.missing)return {state:'missing'};
        var en=r.bad?null:parseMonth(r.json,key);
        return en?{state:'ok',entries:en}:{state:'invalid'};
      }).then(function(res){if(res.state==='ok')cache[key]=res;return res;});
    }
    function openDay(btn,title,entries,period){
      Array.prototype.forEach.call(days.querySelectorAll?days.querySelectorAll('button'):[],function(b){b.setAttribute('aria-pressed','false');});
      btn.setAttribute('aria-pressed','true');
      detail.textContent='';
      var h=el('h3',null,title);h.setAttribute('tabindex','-1');detail.appendChild(h);
      detail.appendChild(el('p','s',period?'Each figure is for the period shown. Release times are not part of this list.':'Everything released this day. Figures are the latest revised values, so they can differ from the first release. Release times are not part of this list.'));
      detail.appendChild(V.table(entries,{doc:doc,cols:V.histCols(entries,period),days:false,find:find}));
      if(h.focus&&!quiet)h.focus();
    }
    function showMonth(key,res){
      days.textContent='';detail.textContent='';
      if(res.state==='missing'){say('This month is not available right now. Try another month.');return;}
      if(res.state==='invalid'){say('This month could not be read, so it is skipped. Try another month.');return;}
      var g=group(res.entries);
      if(!g.days.length&&!g.monthly.length){say('No events recorded for '+monthName(key)+'.');return;}
      say((g.days.length?plural(g.days.length,'release day'):'No dated release days')+(g.monthly.length?(g.days.length?' and ':', only ')+'a monthly list':'')+' in '+monthName(key)+'. Pick one to see the figures.');
      var ul=el('ul','hist-list'),firstB=null;
      function item(label,title,entries,period,key){
        var li=el('li'),b=el('button','hist-day',label);b.type='button';b.setAttribute('aria-pressed','false');
        if(!firstB)firstB=b;if(key)b.setAttribute('data-key',key);b.addEventListener('click',function(){openDay(b,title,entries,period);var jp=$('jump');if(jp&&key&&histOn())jp.value=key;});li.appendChild(b);ul.appendChild(li);
      }
      g.days.forEach(function(d){item(dayName(d.key,true),dayName(d.key),d.entries,false,d.key);});
      if(g.monthly.length)item('Monthly and quarterly reports','Monthly and quarterly reports, '+monthName(key),g.monthly.map(function(e){return Object.assign({},e,{period:periodName(e)});}),true);
      days.appendChild(ul);
      if(autoOpen&&firstB&&firstB.click){quiet=true;firstB.click();quiet=false;}
    }
    function go(key){
      var t=++token,i=months.indexOf(key);cur=key;sel.value=key;var jp0=$('jump'),jm0=$('jump-msg');if(histOn()){if(jp0)jp0.value='';if(jm0)jm0.textContent='';jText='';}
      prev.disabled=i>=months.length-1;next.disabled=i<=0; // previous = earlier month, next = later month
      days.textContent='';detail.textContent='';say('Loading '+monthName(key)+'…');
      return load(key).then(function(res){if(t===token)showMonth(key,res);});
    }
    // when the button just used becomes disabled (end of the list), focus moves to the month select
    prev.addEventListener('click',function(){var i=months.indexOf(cur);if(i<months.length-1){var p=go(months[i+1]);if(prev.disabled&&sel.focus)sel.focus();return p;}});
    next.addEventListener('click',function(){var i=months.indexOf(cur);if(i>0){var p=go(months[i-1]);if(next.disabled&&sel.focus)sel.focus();return p;}});
    function histOn(){var hs=$('history');return !!(hs&&!hs.hidden);}
    function jsay(t){jText=t||'';paintMsg();}
    function dayN(k){return Date.parse(k+'T00:00:00Z')/864e5;}
    function longDay(k){return MS[+k.slice(5,7)-1]+' '+(+k.slice(8,10))+', '+k.slice(0,4);}
    function jumpTo(v){
      if(!months.length||!/^\d{4}-\d{2}-\d{2}$/.test(v))return Promise.resolve();
      var key=v.slice(0,7),note='';
      if(months.indexOf(key)<0){if(key<months[months.length-1]){key=months[months.length-1];note='Reports start in '+monthName(key)+'. ';}else key=months[0];}
      autoOpen=false;
      return go(key).then(function(){
        autoOpen=true;var bs=days.querySelectorAll?days.querySelectorAll('button[data-key]'):[],pick=null,pk='',lk='';
        Array.prototype.forEach.call(bs,function(b){var k=b.getAttribute('data-key'),dd=Math.abs(dayN(k)-dayN(v)),pd=pick?Math.abs(dayN(pk)-dayN(v)):1e9;if(dd<pd||(dd===pd&&k>pk)){pick=b;pk=k;}if(k>lk)lk=k;});
        if(pick&&pick.click){pick.click();jsay(pk===v?note:(v>lk&&key===months[0]?note+longDay(v)+' is not published yet. Showing the latest release day, '+longDay(pk)+'.':note+'No releases on '+longDay(v)+'. Showing the closest release day, '+longDay(pk)+'.'));}
        else jsay(note+'No dated releases in '+monthName(key)+'. Use Monthly and quarterly reports.');
      });
    }
    function resetPast(){jsay('');return months.length?go(months[0]):Promise.resolve();}
    if(doc.defaultView)doc.defaultView.SHWOOP_HIST={jump:jumpTo,reset:resetPast,min:function(){return months.length?months[months.length-1]+'-01':'';}};
    sel.addEventListener('change',function(){if(months.indexOf(sel.value)>=0)go(sel.value);});
    return getJson(BASE+'index.json').then(function(r){
      var m=r.json?parseIndex(r.json):null;
      if(!m||!m.length){say('Past days are not available yet.');return;}
      months=m;var jpm=$('jump');if(jpm)jpm.min=months[months.length-1]+'-01';
      months.forEach(function(k){var o=el('option',null,monthName(k));o.value=k;sel.appendChild(o);});
      ctl.hidden=false;return go(months[0]);
    });
  }
  var api={parseIndex:parseIndex,parseMonth:parseMonth,group:group,monthName:monthName,dayName:dayName,periodName:periodName,shortDay:shortDay,init:init};
  if(typeof document==='undefined'){module.exports=api;return;}
  var X=window.SHWOOP_EXPLAINERS||{find:function(){return null;}};
  init(document,function(u,o){return fetch(u,o);},X.find);
})();
