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
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
  function panel(key,evs,days){
    var p=el('div','mp');p.appendChild(el('h2',null,V.TITLES[key]));p.appendChild(el('p','s',V.SUBS[key]));
    p.appendChild(V.table(evs,{doc:document,cols:V.columns(evs),days:days,dayOf:function(e){return e.day;}}));return p;
  }
  var eb=el('span','eyebrow');eb.appendChild(el('i','dot'));eb.appendChild(document.createTextNode(V.EYEBROW));
  box.textContent='';box.appendChild(eb);box.appendChild(el('p','mh',DAY));
  box.appendChild(el('p','lead',TODAY.length+' scheduled events today, 1 rated high by us.'));
  box.appendChild(panel('today',TODAY,false));box.appendChild(panel('later',LATER,true));
  box.appendChild(el('p','empty',V.SAMPLE_LABEL));
})();
