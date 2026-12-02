/* Shwoop home page: renders a small made-up sample that looks like the brief page.
   Uses the shared look in brief-view.js, no data feed. All text is set with textContent. */
(function(){
  'use strict';
  var V=window.SHWOOP_BRIEF_VIEW,box=document.getElementById('home-events');
  if(!V||!box)return;
  // Made-up sample, not real numbers or real events. Times are Central (CT).
  var DAY='Tuesday, Mar 4',
    TODAY=[
      {time:'7:30 AM',title:'Nonfarm Payrolls',impact:'High',previous:'+150K'},
      {time:'7:30 AM',title:'Initial Jobless Claims',impact:'Medium',previous:'219K'},
      {time:'9:00 AM',title:'Fed speaker',impact:'Medium',previous:''}],
    LATER=[{day:'Wednesday, Mar 5',time:'1:00 PM',title:'Fed minutes',impact:'Medium',previous:''}];
  // Past days preview: made-up figures, one day open (columns come from the shared V.histCols).
  var PAST=[{title:'Initial Jobless Claims',impact:'Medium',actual:'228K',previous:'224K'}];
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
  function panel(key,evs,days){
    var p=el('div','mp');p.appendChild(el('h2',null,V.TITLES[key]));p.appendChild(el('p','s',V.SUBS[key]));
    p.appendChild(V.table(evs,{doc:document,cols:V.columns(evs),days:days,dayOf:function(e){return e.day;}}));return p;
  }
  var eb=el('span','eyebrow');eb.appendChild(el('i','dot'));eb.appendChild(document.createTextNode(V.EYEBROW));
  box.textContent='';box.appendChild(eb);box.appendChild(el('p','mh',DAY));
  box.appendChild(el('p','lead',TODAY.length+' scheduled events today, 1 rated high by us.'));
  box.appendChild(panel('today',TODAY,false));box.appendChild(panel('later',LATER,true));
  var pp=el('div','mp');pp.appendChild(el('h2',null,V.TITLES.past));pp.appendChild(el('p','s',V.SUBS.past));pp.appendChild(el('p','s',V.HIST_KEY));pp.appendChild(el('p','s',V.HIST_KEY2));
  pp.appendChild(el('p','s','Month: November 2026 · Week ending Nov 26'));
  pp.appendChild(V.table(PAST,{doc:document,cols:V.histCols(PAST,false),days:false}));box.appendChild(pp);
  box.appendChild(el('p','empty',V.SAMPLE_LABEL));
})();
