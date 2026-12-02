/* Shwoop brief page: reads data/brief.json, shows today and the rest of this week (Central time).
   All data text is set with textContent (never as markup) and validated first. */
(function(){
  'use strict';
  var TZ='America/Chicago', STALE_MS=36*3600*1000;
  var V=typeof module!=='undefined'&&module.exports?require('./brief-view.js'):window.SHWOOP_BRIEF_VIEW;
  var CREDIT='Event times come from the Federal Reserve Board, the U.S. Bureau of Labor Statistics (BLS), the U.S. Bureau of Economic Analysis (BEA) and the U.S. Department of Labor (DOL) weekly schedule. Shwoop is not affiliated with, and is not endorsed by, any of these agencies. Always confirm times with the source.';
  function fmt(d,o){return new Intl.DateTimeFormat('en-US',Object.assign({timeZone:TZ},o)).format(d);}
  function ymd(d){var r={};new Intl.DateTimeFormat('en-US',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d).forEach(function(p){r[p.type]=p.value;});return r.year+'-'+r.month+'-'+r.day;}
  // Last calendar day (Sunday) of the Mon-Sun week containing the Central-time day 'today' (YYYY-MM-DD). Pure date maths, so DST cannot shift it.
  function weekEnd(today){
    var a=today.split('-').map(Number),u=Date.UTC(a[0],a[1]-1,a[2]),dow=new Date(u).getUTCDay()||7;
    return new Date(u+(7-dow)*864e5).toISOString().slice(0,10);
  }
  function str(v,max){return typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max):'';}
  // Returns {state:'missing'} or {state:'ok'|'stale', generatedAt, events:[sorted valid events]}.
  function parse(j,now){
    var t=j&&new Date(j.generatedAt);
    if(!j||j.source!=='official'||isNaN(t)||!Array.isArray(j.events))return {state:'missing'};
    if(t-now>600000)return {state:'clock'};
    var ev=[];
    j.events.slice(0,500).forEach(function(e){
      var d=e&&new Date(e.date),title=e&&str(e.title,120);
      if(!e||!title||e.country!=='USD'||isNaN(d))return;
      ev.push({d:d,time:e.untimed===true?'TBA':fmt(d,{hour:'numeric',minute:'2-digit'}),title:title,impact:/^(High|Medium|Low)$/.test(e.impact)?e.impact:'—',
        actual:str(e.actual,24),forecast:str(e.forecast,24),previous:str(e.previous,24)});
    });
    ev.sort(function(a,b){return a.d-b.d;});
    return {state:now-t<STALE_MS?'ok':'stale',generatedAt:t,events:ev};
  }
  // Splits events into today, the rest of this week, and the next event after now (which may be in a later week).
  function split(events,now){
    var today=ymd(now),end=weekEnd(today);
    return {today:events.filter(function(e){return ymd(e.d)===today;}),
      later:events.filter(function(e){var k=ymd(e.d);return k>today&&k<=end;}),
      next:events.filter(function(e){return e.d>now;})[0]||null};
  }
  var columns=V.columns;

  function render(d,doc,find){
    var $=function(id){return doc.getElementById(id);};
    var el=function(t,c,s){var e=doc.createElement(t);if(c)e.className=c;if(s!=null)e.textContent=s;return e;};
    var banner=$('banner'),now=d.now,upd=function(){return fmt(d.generatedAt,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' CT';};
    var dayName=function(x){return fmt(x,{weekday:'long',month:'short',day:'numeric'});};
    $('brief-date').textContent=d.state==='missing'?"Today's brief":dayName(now);
    if(d.state==='clock'){banner.hidden=false;banner.textContent='Check your device clock. The brief is dated in the future compared with your clock, so times may not match.';$('brief-lead').textContent='';$('brief-body').hidden=true;return;}
    if(d.state==='missing'){banner.hidden=false;banner.textContent='The brief is not available right now. Please check back later.';$('brief-lead').textContent='';$('brief-body').hidden=true;return;}
    var s=split(d.events,now),cols=columns(s.today.concat(s.later));
    $('status').textContent='Updated '+upd()+'.';
    if(d.state==='stale'){banner.hidden=false;banner.textContent='Data may be out of date. This brief was last updated '+upd()+', more than 36 hours ago. Check the Federal Reserve, BLS and BEA calendars directly.';}
    var hi=s.today.filter(function(e){return e.impact==='High';}).length;
    $('brief-lead').textContent=s.today.length?s.today.length+(s.today.length===1?' scheduled event':' scheduled events')+' today, '+hi+' rated high by us.':'Nothing scheduled today.';
    function table(evs,days){return V.table(evs,{doc:doc,cols:cols,days:days,dayOf:function(e){return dayName(e.d);},find:find});}
    var td=$('today'),lt=$('later');td.textContent='';lt.textContent='';
    if(s.today.length)td.appendChild(table(s.today,false));
    else td.appendChild(el('p','empty','Nothing scheduled today.'+(s.next?' Next up: '+s.next.title+', '+dayName(s.next.d)+(s.next.time==='TBA'?'':' at '+s.next.time+' CT')+'.':' No later events in the data.')));
    if(s.later.length)lt.appendChild(table(s.later,true));else lt.appendChild(el('p','empty','Nothing more scheduled this week.'));
    $('key').textContent=V.key(cols);$('credit').textContent=CREDIT;
  }
  if(typeof document==='undefined'){module.exports={weekEnd:weekEnd,parse:parse,split:split,columns:columns,ymd:ymd,render:render};return;}
  var X=window.SHWOOP_EXPLAINERS||{find:function(){return null;}};
  fetch('data/brief.json',{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(j){var n=new Date(),d=parse(j,n);d.now=n;return d;})
    .catch(function(){return {state:'missing',now:new Date()};}).then(function(d){render(d,document,X.find);});
})();
