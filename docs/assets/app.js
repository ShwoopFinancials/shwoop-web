/* Shwoop home page: renders a small made-up sample that looks like the brief page's calendar card.
   Uses the shared look in brief-view.js (bar, chips, table), no data feed, inert spans. All text is set with textContent. */
(function(){
  'use strict';
  var V=window.SHWOOP_BRIEF_VIEW,box=document.getElementById('home-events');
  if(!V||!box)return;
  // Made-up sample, not real numbers or real events. Times are Central (CT).
  var DAY='Tuesday, Mar 4',
    STRIP=[['Mon','Mar 3',2,0],['Today','Mar 4',3,1],['Wed','Mar 5',1,0],['Thu','Mar 6',2,0],['Fri','Mar 7',1,1]],
    TODAY=[
      {time:'7:30 AM',title:'Nonfarm Payrolls',impact:'High',previous:'+150K'},
      {time:'7:30 AM',title:'Initial Jobless Claims',impact:'Medium',previous:'219K'},
      {time:'9:00 AM',title:'Fed speaker',impact:'Medium',previous:''}];
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
  var eb=el('span','eyebrow');eb.appendChild(el('i','dot'));eb.appendChild(document.createTextNode(V.EYEBROW));
  box.textContent='';box.appendChild(eb);box.appendChild(el('p','mh',DAY));
  box.appendChild(el('p','lead',TODAY.length+' scheduled events today, 1 rated high by us.'));
  var p=el('div','mp');p.appendChild(el('h2',null,V.TITLES.cal));p.appendChild(V.bar(document,{tag:'span',mode:'today',f:'All'}).el);
  var st=el('div','strip');STRIP.forEach(function(c,i){st.appendChild(V.chip(document,{tag:'span',wd:c[0],num:c[1],n:c[2],hi:c[3],sel:i===1,label:c[0]+' '+c[1]}));});
  p.appendChild(st);p.appendChild(el('h3','dayh',DAY));
  p.appendChild(V.table(TODAY,{doc:document,cols:V.columns(TODAY),days:false,nowBefore:TODAY[2],nowText:'Now, 8:15 AM CT. Next up below.'}));
  box.appendChild(p);box.appendChild(el('p','empty',V.SAMPLE_LABEL));
})();
