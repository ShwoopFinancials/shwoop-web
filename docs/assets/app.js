/* Shwoop: renders the brief from data/brief.json (official sources) and a labelled SAMPLE on the home page.
   All data text is set with textContent (never innerHTML) and validated first. */
(function(){
  'use strict';
  var TZ='America/Chicago', STALE_MS=36*3600*1000;
  var SAMPLE=[
    {time:'7:30',title:'Initial Jobless Claims',impact:'Medium',forecast:'224K',previous:'219K'},
    {time:'9:00',title:'Fed speaker',impact:'Medium',forecast:'n/a',previous:'n/a'},
    {time:'13:30',title:'Nonfarm Payrolls',impact:'High',forecast:'+180K',previous:'+150K'}];
  var SRC='Sources: Federal Reserve Board, U.S. Bureau of Labor Statistics (BLS) and U.S. Bureau of Economic Analysis (BEA); jobless-claims timing follows the U.S. Department of Labor weekly schedule. Shwoop is not affiliated with, and is not endorsed by, any of these agencies. Always confirm times with the source.';
  function $(id){return document.getElementById(id);}
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
  function parts(d,opt){var o={};new Intl.DateTimeFormat('en-US',Object.assign({timeZone:TZ},opt)).formatToParts(d).forEach(function(p){o[p.type]=p.value;});return o;}
  function ymd(d){var p=parts(d,{year:'numeric',month:'2-digit',day:'2-digit'});return p.year+'-'+p.month+'-'+p.day;}
  function hm(d){var p=parts(d,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});return String(parseInt(p.hour,10))+':'+p.minute;}
  function when(d){return new Intl.DateTimeFormat('en-US',{timeZone:TZ,month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(d);}
  function str(v,max){return typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max):'';}
  function isHigh(e){return e.impact==='High';}
  function impactTag(i){var k=String(i||'').toLowerCase();return el('span','tag'+(k==='high'?' h':k==='low'?' l':''),(k||'n/a').toUpperCase());}

  function load(){
    // Only the brief page (has #cal-rows) reads the data file; the home page keeps its labelled sample.
    if(!$('cal-rows'))return Promise.resolve({state:'sample',events:SAMPLE,now:new Date()});
    return fetch('data/brief.json',{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(j){
      var t=new Date(j.generatedAt),age=Date.now()-t.getTime();
      if(!j||j.source!=='official'||isNaN(t)||age<-600000||!Array.isArray(j.events))throw 0;
      var now=new Date(),today=ymd(now),ev=[];
      j.events.slice(0,500).forEach(function(e){
        var d=e&&new Date(e.date),title=e&&str(e.title,120);
        if(!e||!title||e.country!=='USD'||isNaN(d))return;
        if(ymd(d)!==today)return;
        ev.push({d:d,time:e.untimed===true?'TBA':hm(d),title:title,impact:/^(High|Medium|Low)$/.test(e.impact)?e.impact:'Low',previous:str(e.previous,24)||'n/a'});
      });
      ev.sort(function(a,b){return a.d-b.d;});
      var er=(Array.isArray(j.earnings)?j.earnings:[]).slice(0,15).map(function(x){return {symbol:str(x&&x.symbol,12),name:str(x&&x.name,60),when:x&&x.time==='time-pre-market'?'BEFORE OPEN':x&&x.time==='time-after-hours'?'AFTER CLOSE':'TIME TBA',eps:str(x&&x.epsForecast,12)||'n/a'};}).filter(function(x){return x.symbol;});
      return {state:age<STALE_MS?'ok':'stale',events:ev,earnings:er,generatedAt:t,now:now};
    }).catch(function(){return {state:'missing',events:[],earnings:[],now:new Date()};});
  }

  function renderHome(d){
    var box=$('home-events');if(!box)return;box.textContent='';
    var l=$('home-label');if(l)l.textContent="TODAY'S BRIEF \u00b7 SAMPLE DATA";
    d.events.forEach(function(e){
      var r=el('div','ev');r.appendChild(el('span','t',e.time));
      var m=el('div',null,e.title);m.appendChild(el('small',null,'Forecast '+e.forecast+' \u00b7 Prev '+e.previous));r.appendChild(m);r.appendChild(impactTag(e.impact));box.appendChild(r);
    });
  }

  function buildXp(x,id){
    var p=el('div','xp');p.id=id;p.hidden=true;p.setAttribute('role','region');p.setAttribute('aria-label','Explainer: '+x.name);
    p.appendChild(el('h3',null,x.name));
    var dl=el('dl');[['What it measures',x.measures],['Why it matters',x.matters],['How markets usually react',x.reaction]].forEach(function(q){dl.appendChild(el('dt',null,q[0]));dl.appendChild(el('dd',null,q[1]));});
    p.appendChild(dl);
    var ul=el('ul','xl');(x.links||[]).forEach(function(k){var li=el('li');var a=el('a',null,k.t+' \u2197');a.href=k.u;a.target='_blank';a.rel='noopener noreferrer';li.appendChild(a);ul.appendChild(li);});
    p.appendChild(ul);p.appendChild(el('p','xd',window.SHWOOP_EXPLAINERS.disclaimer));
    return p;
  }

  function renderBrief(d){
    var live=d.state==='ok'||d.state==='stale';
    var banner=$('banner');
    $('brief-date').textContent=live?new Intl.DateTimeFormat('en-US',{timeZone:TZ,weekday:'long',month:'short',day:'numeric'}).format(d.now):"Today's brief";
    if(d.state==='missing'){
      banner.hidden=false;banner.textContent='The brief is not available right now. Please check back later.';
      $('brief-lead').textContent='';
      $('brief-body').hidden=true;return;
    }
    if(d.state==='stale'){banner.hidden=false;banner.textContent='Data may be out of date. This brief was last updated '+when(d.generatedAt)+' CT, more than 36 hours ago. Check the Federal Reserve, BLS and BEA calendars directly.';}
    var hi=d.events.filter(isHigh);
    $('status').textContent='Updated '+when(d.generatedAt)+' CT. '+SRC;
    $('brief-lead').textContent=d.events.length?d.events.length+' US events on the calendar today, '+hi.length+' rated high impact.':'No scheduled US events from these sources today.';
    var w=$('watch-list');w.textContent='';
    var top=(hi.length?hi:d.events.filter(function(e){return e.impact==='Medium';})).slice(0,3);
    top.forEach(function(e){var b=el('div','watch');b.appendChild(el('b',null,e.time+' \u00b7 '+e.title));
      b.appendChild(el('span',null,'Scheduled release. Previous: '+e.previous+'. A number far from expectations can move prices quickly.'));w.appendChild(b);});
    if(!top.length)w.appendChild(el('div','empty','Nothing flagged as high or medium impact today.'));
    var cal=$('cal-rows');cal.textContent='';
    if(!d.events.length)cal.appendChild(el('div','empty','No US events on the calendar today.'));
    d.events.forEach(function(e,i){
      var r=el('div','row');r.appendChild(el('span','t',e.time));
      var n=el('div','n');n.appendChild(el('b',null,e.title));
      var sm=el('small');var ex=window.SHWOOP_EXPLAINERS&&window.SHWOOP_EXPLAINERS.find(e.title),pn=null;
      if(ex){var xb=el('button','xp-btn','Explain');xb.type='button';xb.setAttribute('aria-expanded','false');xb.setAttribute('aria-controls','xp-'+i);sm.appendChild(xb);pn=buildXp(ex,'xp-'+i);
        xb.addEventListener('click',function(){var o=xb.getAttribute('aria-expanded')==='true';xb.setAttribute('aria-expanded',o?'false':'true');pn.hidden=o;});}
      var bt=el('button','ask-ev','Ask Shwoop about this \u2192');bt.type='button';bt.setAttribute('data-ask','What is '+e.title+'?');sm.appendChild(bt);n.appendChild(sm);r.appendChild(n);
      r.appendChild(el('span','v c3 na','n/a'));r.appendChild(el('span','v c4'+(e.previous==='n/a'?' na':''),e.previous));
      var c=el('span','c5');c.appendChild(impactTag(e.impact));r.appendChild(c);if(pn)r.appendChild(pn);cal.appendChild(r);
    });
    if(d.earnings.length){
      var er=$('earn-rows');er.textContent='';$('earn-panel').hidden=false;
      d.earnings.forEach(function(x){var r=el('div','er');r.appendChild(el('span','t',x.symbol));r.appendChild(el('div',null,x.name));r.appendChild(el('span','v c3',x.eps));r.appendChild(el('span','v c4','n/a'));var c=el('span','c5');c.appendChild(el('span',x.when==='AFTER CLOSE'?'when after':'when',x.when));r.appendChild(c);er.appendChild(r);});
    }
  }

  load().then(function(d){
    renderHome(d);if($('cal-rows'))renderBrief(d);
    window.SHWOOP_CALENDAR=(d.events||[]).slice(0,12).map(function(e){return (e.time+' '+e.title+' ('+e.impact+')').slice(0,90);});
  });
})();
