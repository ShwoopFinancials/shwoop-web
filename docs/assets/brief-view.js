/* Shwoop: shared look of the brief (labels, columns, impact pills, table). Used by the brief page AND the home-page miniature,
   so the two cannot drift. No data fetching here. All text is set with textContent. */
(function(){
  'use strict';
  var V={
    EYEBROW:"Today's brief",
    TITLES:{today:'Today',later:'Later this week'},
    SUBS:{today:'US events. All times Central (CT).',later:'The rest of this week, Monday to Sunday.'},
    COLS:[['time','Time'],['title','Event'],['impact','Impact (our rating)'],['actual','Actual'],['forecast','Forecast'],['previous','Previous']],
    SAMPLE_LABEL:'Made-up sample data, for illustration only.'
  };
  // Forecast and Actual columns exist only when at least one shown event has that value.
  V.columns=function(evs){return V.COLS.filter(function(c){return c[0]!=='actual'&&c[0]!=='forecast'||evs.some(function(e){return e[c[0]];});});};
  V.pillClass=function(impact){return 'tag'+(impact==='High'?' h':impact==='Low'?' l':'');};
  // opts: {doc, cols, days, dayOf(e), find(title)}
  V.table=function(evs,o){
    var doc=o.doc,cols=o.cols,el=function(t,c,s){var e=doc.createElement(t);if(c)e.className=c;if(s!=null)e.textContent=s;return e;};
    var t=el('table'),h=el('tr'),day='';
    cols.forEach(function(c){var th=el('th',null,c[1]);th.setAttribute('scope','col');h.appendChild(th);});
    t.appendChild(h);
    evs.forEach(function(e){
      if(o.days&&o.dayOf(e)!==day){day=o.dayOf(e);var dr=el('tr','day'),dh=el('th',null,day);dh.setAttribute('colspan',String(cols.length));dh.setAttribute('scope','row');dr.appendChild(dh);t.appendChild(dr);}
      var r=el('tr');
      cols.forEach(function(c){
        var td=el('td',c[0]);
        if(c[0]==='time')td.textContent=e.time;
        else if(c[0]==='title'){td.appendChild(el('b',null,e.title));var ex=o.find&&o.find(e.title);
          if(ex){var dt=el('details');dt.appendChild(el('summary',null,'What is this?'));dt.appendChild(el('p',null,ex.what));dt.appendChild(el('p',null,'Why traders watch it: '+ex.why));td.appendChild(dt);}}
        else if(c[0]==='impact')td.appendChild(el('span',V.pillClass(e.impact),e.impact==='—'?e.impact:e.impact.toUpperCase()));
        else td.textContent=e[c[0]];
        r.appendChild(td);
      });
      t.appendChild(r);
    });
    var w=el('div','tw');w.appendChild(t);return w;
  };
  if(typeof module!=='undefined'&&module.exports)module.exports=V;else window.SHWOOP_BRIEF_VIEW=V;
})();
