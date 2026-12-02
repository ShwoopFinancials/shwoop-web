/* Shwoop brief page: reads data/brief.json, shows one calendar card (Today / This week / Past, day strip, impact filter), Central time.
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

  function addDays(k,n){var a=k.split('-').map(Number);return new Date(Date.UTC(a[0],a[1]-1,a[2]+n)).toISOString().slice(0,10);}
  function weekStart(k){var a=k.split('-').map(Number);return addDays(k,1-(new Date(Date.UTC(a[0],a[1]-1,a[2])).getUTCDay()||7));}
  var WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],MO=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  function parts(k){var a=k.split('-').map(Number);return {wd:WD[new Date(Date.UTC(a[0],a[1]-1,a[2])).getUTCDay()],mo:MO[a[1]-1],d:a[2]};}

  // One calendar card: Today / This week / Past, a day strip for the shown week, an impact filter, one table.
  // The Past pane (#history) is driven by history.js; this file only shows or hides it.
  function render(d,doc,find){
    var $=function(id){return doc.getElementById(id);};
    var el=function(t,c,s){var e=doc.createElement(t);if(c)e.className=c;if(s!=null)e.textContent=s;return e;};
    var banner=$('banner'),now=d.now,upd=function(){return fmt(d.generatedAt,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' CT';};
    var dayName=function(x){return fmt(x,{weekday:'long',month:'short',day:'numeric'});};
    $('brief-date').textContent=d.state==='missing'?"Today's brief":dayName(now);
    if(d.state==='clock'){banner.hidden=false;banner.textContent='Check your device clock. The brief is dated in the future compared with your clock, so times may not match.';$('brief-lead').textContent='';$('brief-body').hidden=true;return;}
    if(d.state==='missing'){banner.hidden=false;banner.textContent='The brief is not available right now. Please check back later.';$('brief-lead').textContent='';$('brief-body').hidden=true;return;}
    var s=split(d.events,now),today=ymd(now),by={},st={off:0,day:today,f:'All',past:false},last=d.events.length?ymd(d.events[d.events.length-1].d):today;
    d.events.forEach(function(e){(by[ymd(e.d)]=by[ymd(e.d)]||[]).push(e);});
    var maxOff=Math.max(0,Math.round((Date.parse(weekStart(last))-Date.parse(weekStart(today)))/6048e5));
    $('status').textContent='Updated '+upd()+'.';
    if(d.state==='stale'){banner.hidden=false;banner.textContent='Data may be out of date. This brief was last updated '+upd()+', more than 36 hours ago. Check the Federal Reserve, BLS and BEA calendars directly.';}
    var hi=s.today.filter(function(e){return e.impact==='High';}).length;
    $('brief-lead').textContent=s.today.length?s.today.length+(s.today.length===1?' scheduled event':' scheduled events')+' today, '+hi+' rated high by us.':'Nothing scheduled today.';
    $('credit').textContent=CREDIT;
    var bar=V.bar(doc,{mode:'today',f:'All',on:function(k,v){
      if(k==='flt')st.f=v;else if(v==='past')st.past=true;else{st.past=false;st.off=0;st.day=v==='today'?today:null;}
      paint();}});
    $('bar').appendChild(bar.el);
    var strip=$('strip');V.arrows(strip);
    var jump=$('jump');
    var jm=$('jump-msg'),MS3=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    function jmsg(t){if(jm)jm.textContent=t||'';}
    function lng(k){return MS3[+k.slice(5,7)-1]+' '+(+k.slice(8,10))+', '+k.slice(0,4);}
    function sync(){if(!jump)return;if(st.past){var pb=doc.querySelector('#hist-days button[aria-pressed="true"]');jump.value=pb&&pb.getAttribute('data-key')||'';}else jump.value=st.day||weekStart(addDays(today,7*st.off));}
    var jt=0;
    function applyJump(fin){var v=jump.value,H=window.SHWOOP_HIST,lo=weekStart(today),msg='';
      if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||v<'2000'||v>'2100'){if(fin){sync();jmsg('');}return;}
      if(v<lo){if(H&&H.jump){st.past=true;paint();H.jump(v);return;}v=lo;}
      if(v>last){msg='The schedule ends '+lng(last)+'. Showing that day.';v=last;}
      var wd=new Date(v+'T12:00:00Z').getUTCDay();st.past=false;st.off=Math.round((Date.parse(weekStart(v))-Date.parse(lo))/6048e5);
      st.day=(wd>0&&wd<6)||by[v]?v:null;if(st.day===null)msg=lng(v)+' is a weekend and has no events. Showing the whole week.';
      paint();jmsg(msg);}
    if(jump){var sched=function(){clearTimeout(jt);jt=setTimeout(function(){jt=0;applyJump(false);},500);};jump.addEventListener('input',sched);jump.addEventListener('change',sched);jump.addEventListener('blur',function(){if(jt){clearTimeout(jt);jt=0;applyJump(true);}});jump.addEventListener('keydown',function(e){if(e.key==='Enter'){clearTimeout(jt);jt=0;applyJump(true);}});}
    $('wk-prev').addEventListener('click',function(){if(st.off>0){st.off--;st.day=null;}else{st.past=true;if(window.SHWOOP_HIST&&window.SHWOOP_HIST.reset)window.SHWOOP_HIST.reset();}paint();});
    $('wk-next').addEventListener('click',function(){if(st.off<maxOff){st.off++;st.day=null;paint();}});
    function paint(){
      jmsg('');var wk=weekStart(addDays(today,7*st.off)),keys=[0,1,2,3,4,5,6].map(function(i){return addDays(wk,i);}).filter(function(k,i){return i<5||by[k];}),
        mode=st.past?'past':st.off===0?(st.day===today?'today':'week'):'';
      bar.set(mode,st.f);$('cal').className='panel cal'+(st.f==='High'&&!st.past?' f-high':'')+(st.past?' is-past':'');
      $('wk').hidden=st.past;$('history').hidden=!st.past;if(st.past){sync();jmsg("");return;}
      $('wk-prev').setAttribute('aria-label',st.off>0?'Earlier week':'Past days');
      if(jump){if(!window.SHWOOP_HIST)jump.min=weekStart(today);jump.max=last;jump.value=st.day||wk;}$('wk-next').disabled=st.off>=maxOff;
      var all=keys.reduce(function(a,k){return a.concat(by[k]||[]);},[]);
      strip.textContent='';
      function chip(o){o.tag='button';o.on=function(){st.day=o.key;paint();};o.sel=st.day===o.key;strip.appendChild(V.chip(doc,o));}
      var a=parts(keys[0]),z=parts(keys[keys.length-1]);
      chip({key:null,wd:'Week',num:'All',n:all.length,hi:all.filter(function(e){return e.impact==='High';}).length,label:'Whole week of '+a.mo+' '+a.d});
      keys.forEach(function(k){var p=parts(k),ev=by[k]||[];chip({key:k,wd:k===today?'Today':p.wd,num:p.mo+' '+p.d,n:ev.length,hi:ev.filter(function(e){return e.impact==='High';}).length,label:dayName(new Date(k+'T12:00:00Z'))});});
      var evs=(st.day?by[st.day]||[]:all).filter(function(e){return st.f==='All'||e.impact==='High';}),cols=columns(evs),box=$('today'),sel=strip.querySelector?strip.querySelector('[aria-pressed=true]'):null;
      if(sel&&strip.clientWidth)strip.scrollLeft=sel.offsetLeft-(strip.clientWidth-sel.offsetWidth)/2;
      $('day-h').textContent=st.day?dayName(new Date(st.day+'T12:00:00Z')):'Week of '+a.mo+' '+a.d+' to '+z.mo+' '+z.d;
      box.textContent='';
      if(evs.length)box.appendChild(V.table(evs,{doc:doc,cols:cols,days:!st.day,dayOf:function(e){return dayName(e.d);},find:find,
        nowBefore:st.day===today&&s.next&&ymd(s.next.d)===today?s.next:null,nowText:'Now, '+fmt(now,{hour:'numeric',minute:'2-digit'})+' CT. Next up below.'}));
      else box.appendChild(el('p','empty',(st.f==='High'?'No high-impact events ':'Nothing scheduled ')+(st.day===today?'today':st.day?'this day':'this week')+'.'+(st.day===today&&st.f==='All'&&s.next?' Next up: '+s.next.title+', '+dayName(s.next.d)+(s.next.time==='TBA'?'':' at '+s.next.time+' CT')+'.':st.day===today&&st.f==='All'?' No later events in the data.':'')));
      $('key').textContent=V.key(cols);
    }
    paint();
  }
  if(typeof document==='undefined'){module.exports={weekEnd:weekEnd,weekStart:weekStart,addDays:addDays,parse:parse,split:split,columns:columns,ymd:ymd,render:render};return;}
  var X=window.SHWOOP_EXPLAINERS||{find:function(){return null;}};
  fetch('data/brief.json',{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(j){var n=new Date(),d=parse(j,n);d.now=n;return d;})
    .catch(function(){return {state:'missing',now:new Date()};}).then(function(d){render(d,document,X.find);});
})();
