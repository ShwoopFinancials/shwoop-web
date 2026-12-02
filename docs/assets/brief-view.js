/* Shwoop: shared look of the brief (labels, columns, impact pills, table). Used by the brief page AND the home-page miniature,
   so the two cannot drift. No data fetching here. All text is set with textContent. */
(function(){
  'use strict';
  var V={
    EYEBROW:"Today's brief",
    TITLES:{today:'Today',later:'Later this week',past:'Past days'},
    SUBS:{today:'US events. All times Central (CT).',later:'The rest of this week, Monday to Sunday.',past:'Official figures for earlier weeks and months. Pick a month, then a report.'},
    COLS:[['time','Time'],['title','Event'],['impact','Impact (our rating)'],['actual','Actual'],['forecast','Forecast'],['previous','Previous']],
    HIST_KEY:'Previous is the figure from the period before. For GDP it is the prior quarter, not the earlier estimate. K = thousand, M = million, m/m = change from the prior month, q/q ann. = quarterly change at an annual rate.',
    HIST_KEY2:'Past figures are the latest revised values from FRED and may differ from the first release. Some months can be incomplete, for example during the 2025 government shutdown. These lists are for reference. They are not a trading platform.',
    SAMPLE_LABEL:'Made-up sample data, for illustration only.'
  };
  // Forecast and Actual columns exist only when at least one shown event has that value.
  V.columns=function(evs){return V.COLS.filter(function(c){return c[0]!=='actual'&&c[0]!=='forecast'||evs.some(function(e){return e[c[0]];});});};
  // Past-days columns: no release times exist in the history files, so Time is left out; Actual/Previous only when a value exists.
  V.histCols=function(evs,period){var keep={title:1,impact:1,actual:1,previous:1},has=function(k){return evs.some(function(e){return e[k]&&(k!=='impact'||e[k]!=='—');});};return (period?[['title','Event'],['period','For period']]:[]).concat(V.COLS.filter(function(c){return keep[c[0]]&&(!period||c[0]!=='title')&&(c[0]==='title'||has(c[0]));}));};
  V.KEY_BASE='Previous is the figure from the period before. For GDP it is the prior quarter, not the earlier estimate.';
  // GDP estimates (Advance, Second, Third) are revised, so their Previous cell says which period it is.
  V.prevText=function(e){var p=e.previous;return p&&/Advance|Second Estimate|Third Estimate|GDP/i.test(e.title||'')?'Prior quarter: '+p:p;};
  V.KEY_END=" Impact is Shwoop's own rating of how closely traders usually watch an event, not an official one.";
  // The key sentence names only the columns actually shown.
  V.key=function(cols){var n=cols.map(function(c){return c[0];}),fa=n.indexOf('forecast')>=0,ac=n.indexOf('actual')>=0;
    return V.KEY_BASE+(fa?' Forecast is what analysts expected.':'')+(ac?' Actual is the number that was released.':'')+V.KEY_END;};
  V.pillClass=function(impact){return 'tag'+(impact==='High'?' h':impact==='Low'?' l':'');};
  // opts: {doc, cols, days, dayOf(e), find(title)}
  V.table=function(evs,o){
    var doc=o.doc,cols=o.cols,el=function(t,c,s){var e=doc.createElement(t);if(c)e.className=c;if(s!=null)e.textContent=s;return e;};
    var t=el('table'),th0=el('thead'),h=el('tr'),day='',body=null;
    cols.forEach(function(c){var th=el('th',null,c[1]);th.setAttribute('scope','col');h.appendChild(th);});
    th0.appendChild(h);t.appendChild(th0);
    if(!o.days){body=el('tbody');t.appendChild(body);}
    evs.forEach(function(e){
      if(o.days&&o.dayOf(e)!==day){day=o.dayOf(e);var dr=el('tr','day'),dh=el('th',null,day);dh.setAttribute('colspan',String(cols.length));dh.setAttribute('scope','colgroup');dr.appendChild(dh);body=el('tbody');body.appendChild(dr);t.appendChild(body);}
      var r=el('tr');
      cols.forEach(function(c){
        var td=el('td',c[0]);
        if(c[0]==='time')td.textContent=e.time;
        else if(c[0]==='title'){td.appendChild(el('b',null,e.title));var ex=o.find&&o.find(e.title);
          if(ex){var dt=el('details');dt.appendChild(el('summary',null,'What is this?'));dt.appendChild(el('p',null,ex.what));dt.appendChild(el('p',null,'Why traders watch it: '+ex.why));td.appendChild(dt);}}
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
