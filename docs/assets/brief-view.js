/* Shwoop: shared look of the brief (labels, columns, impact pills, table). Used by the brief page AND the home-page miniature,
   so the two cannot drift. No data fetching here. All text is set with textContent. */
(function(){
  'use strict';
  var V={
    EYEBROW:"Today's brief",
    TITLES:{cal:'Economic calendar',past:'Past days'},SEG:[['today','Today'],['week','This week'],['past','Past']],FILTERS:['All','High'],
    SUBS:{cal:'US events. All times are Central (CT). Agencies often quote Eastern time, so 8:30 a.m. ET shows here as 7:30 a.m. CT.',past:'Official figures for earlier releases. Pick a date above, then a release day.'},
    COLS:[['time','Time'],['title','Event'],['impact','Impact (our rating)'],['actual','Actual'],['forecast','Forecast'],['previous','Previous']],
    HIST_KEY:'Previous is the figure from the period before. For GDP it is the prior quarter, not the earlier estimate. K = thousand, M = million, B = billion dollars, m/m = change from the prior month, q/q ann. = quarterly change at an annual rate. Housing Starts are homes at an annual rate.',
    HIST_KEY2:'Past figures are the latest revised values from FRED and may differ from the first release. Some months can be incomplete, for example during the 2025 government shutdown. These lists are for reference. They are not a trading platform.',
    SAMPLE_LABEL:'Made-up sample data, for illustration only.'
  };
  // Forecast and Actual columns exist only when at least one shown event has that value.
  V.columns=function(evs){return V.COLS.filter(function(c){return c[0]!=='actual'&&c[0]!=='forecast'||evs.some(function(e){return e[c[0]];});});};
  // Past-days columns: release times are not in the history files, so Time is left out; Actual/Previous only when a value exists.
  V.histCols=function(evs,period){var keep={title:1,impact:1,actual:1,previous:1},has=function(k){return evs.some(function(e){return e[k]&&(k!=='impact'||e[k]!=='—');});};return (period?[['title','Event'],['period','For period']]:[]).concat(V.COLS.filter(function(c){return keep[c[0]]&&(!period||c[0]!=='title')&&(c[0]==='title'||has(c[0]));}));};
  V.KEY_BASE='Previous is the figure from the period before. For GDP it is the prior quarter, not the earlier estimate.';
  // GDP estimates (Advance, Second, Third) are revised, so their Previous cell says which period it is.
  V.prevText=function(e){var p=e.previous;return p&&/Advance|Second Estimate|Third Estimate|GDP/i.test(e.title||'')?'Prior quarter: '+p:p;};
  V.KEY_END=" Impact is Shwoop's own rating of how closely traders usually watch an event, not an official one.";
  // The key sentence names only the columns actually shown.
  V.key=function(cols){var n=cols.map(function(c){return c[0];}),fa=n.indexOf('forecast')>=0,ac=n.indexOf('actual')>=0;
    return V.KEY_BASE+(fa?' Forecast is what analysts expected.':'')+(ac?' Actual is the number that was released.':'')+V.KEY_END;};
  // Segmented control + impact filter. o:{tag:'button'|'span',mode,f,on(kind,value)}. Returns {el,set(mode,f)}; the home preview uses inert spans.
  V.bar=function(doc,o){
    var w=doc.createElement('div'),btns=[],live=(o.tag||'button')==='button';w.className='bar';
    function group(cls,label,items,kind){var g=doc.createElement('div');g.className=cls;g.setAttribute('role','group');g.setAttribute('aria-label',label);
      items.forEach(function(it){var b=doc.createElement(live?'button':'span');b.className=cls+'-b';b.textContent=it[1];if(live){b.type='button';b.addEventListener('click',function(){o.on(kind,it[0]);});}btns.push([kind,it[0],b]);g.appendChild(b);});w.appendChild(g);}
    group('seg','View',V.SEG,'seg');group('flt','Impact filter (our rating)',V.FILTERS.map(function(x){return [x,x];}),'flt');
    function set(m,f){btns.forEach(function(b){b[2].setAttribute('aria-pressed',String(b[0]==='seg'?b[1]===m:b[1]===f));});}
    set(o.mode,o.f);return {el:w,set:set};
  };
  // One day chip: weekday, date, event count and a dot when any event is rated High. o:{wd,num,n,hi,sel,label,tag,on}
  V.chip=function(doc,o){
    var live=(o.tag||'button')==='button',b=doc.createElement(live?'button':'span'),s=function(c,t){var e=doc.createElement('span');e.className=c;e.textContent=t;b.appendChild(e);};
    b.className='chip';b.setAttribute('aria-pressed',String(!!o.sel));
    b.setAttribute('aria-label',o.label+', '+(o.n?o.n+(o.n===1?' event':' events')+(o.hi?', '+o.hi+' rated high':''):'no events'));
    if(live){b.type='button';if(o.on)b.addEventListener('click',o.on);}
    s('wd',o.wd);s('num',o.num);s('cnt',o.n?String(o.n):'');if(o.hi)s('hi','');return b;
  };
  // Left/Right/Home/End move focus along a row of buttons (the day strip, the past-day list).
  V.arrows=function(box){box.addEventListener('keydown',function(e){
    var b=[].slice.call(box.querySelectorAll('button')),i=b.indexOf(e.target),k=e.key,j=k==='ArrowRight'?i+1:k==='ArrowLeft'?i-1:k==='Home'?0:k==='End'?b.length-1:-1;
    if(i<0||j<0||j>=b.length)return;e.preventDefault();b[j].focus();});};
  V.pillClass=function(impact){return 'tag'+(impact==='High'?' h':impact==='Low'?' l':'');};
  // opts: {doc, cols, days, dayOf(e), find(title)}
  V.table=function(evs,o){
    var doc=o.doc,cols=o.cols,el=function(t,c,s){var e=doc.createElement(t);if(c)e.className=c;if(s!=null)e.textContent=s;return e;};
    var t=el('table'),nowDone=false,th0=el('thead'),h=el('tr'),day='',body=null;
    cols.forEach(function(c){var th=el('th',c[0],c[1]);th.setAttribute('scope','col');h.appendChild(th);});
    th0.appendChild(h);t.appendChild(th0);
    if(!o.days){body=el('tbody');t.appendChild(body);}
    evs.forEach(function(e){
      if(o.days&&o.dayOf(e)!==day){day=o.dayOf(e);var dr=el('tr','day'),dh=el('th',null,day);dh.setAttribute('colspan',String(cols.length));dh.setAttribute('scope','colgroup');dr.appendChild(dh);body=el('tbody');body.appendChild(dr);t.appendChild(body);}
      if(o.nowBefore===e&&!nowDone){nowDone=true;var nr=el('tr','now'),nc=el('td',null,o.nowText||'Now');nc.setAttribute('colspan',String(cols.length));nr.appendChild(nc);body.appendChild(nr);}
      var r=el('tr',o.nowBefore===e?'next':null);r.setAttribute('data-impact',e.impact||'—');
      cols.forEach(function(c){
        var td=el('td',c[0]);
        if(c[0]==='time')td.textContent=e.time;
        else if(c[0]==='title'){td.appendChild(el('b',null,e.title));var ex=o.find&&o.find(e.title);
          if(ex){var dt=el('details');dt.appendChild(el('summary',null,'What is '+ex.name+'?'));dt.appendChild(el('p',null,ex.what));dt.appendChild(el('p',null,'Why traders watch it: '+ex.why));td.appendChild(dt);}}
        else if(c[0]==='impact')td.appendChild(el('span',V.pillClass(e.impact),!e.impact||e.impact==='—'?'Not rated':e.impact.toUpperCase()));
        else if(c[0]==='previous')td.textContent=V.prevText(e);
        else td.textContent=e[c[0]];
        r.appendChild(td);
      });
      body.appendChild(r);
    });
    var w=el('div','tw');w.appendChild(t);return w;
  };
  if(typeof module!=='undefined'&&module.exports)module.exports=V;else window.SHWOOP_BRIEF_VIEW=V;
})();
