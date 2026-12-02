/* Ask Shwoop chat widget. Include assets/config.js and assets/glossary.js first. Education only.
   Sends only the question text to the assistant. All text rendered via textContent. */
(function(){
  'use strict';
  var CFG=window.SHWOOP_CONFIG||{}, ASK_URL=CFG.ASK_URL||'', MAX=300;
  var GLOSS=window.SHWOOP_GLOSSARY||[];
  var SOON=ASK_URL?'The live Ask Shwoop assistant is unavailable right now. This answer is from our built-in glossary.':'The live Ask Shwoop assistant is coming soon. This answer is from our built-in glossary.';
  function lookup(q){
    var s=' '+q.toLowerCase().replace(/[^a-z0-9\- ]/g,' ')+' ',best=null,len=0;
    GLOSS.forEach(function(g){g.keys.forEach(function(k){if(s.indexOf(' '+k+' ')>-1&&k.length>len){best=g;len=k.length;}});});
    return best?best.text:null;
  }
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
  var fab=el('div','fab');fab.id='fab';
  var panel=el('div','fab-panel');panel.id='fab-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Ask Shwoop chat');
  var h=el('div','fab-h');var ht=el('div',null,'Ask Shwoop');ht.appendChild(el('small',null,'Explains markets. Never trade advice.'));
  var x=el('button','fab-x','\u00d7');x.type='button';x.setAttribute('aria-label','Close chat');
  h.appendChild(ht);h.appendChild(x);
  var body=el('div','fab-body');body.setAttribute('role','log');body.setAttribute('aria-live','polite');
  var form=el('form','fab-form');
  var inp=el('input');inp.type='text';inp.maxLength=MAX;inp.placeholder='Ask a question\u2026';inp.setAttribute('aria-label','Your question (max '+MAX+' characters)');inp.autocomplete='off';
  var send=el('button',null,'Ask');send.type='submit';
  form.appendChild(inp);form.appendChild(send);
  var note=el('div','fab-note','Educational only. Not investment advice. Answers can be wrong.');
  panel.appendChild(h);panel.appendChild(body);panel.appendChild(form);panel.appendChild(note);
  var btn=el('button','fab-btn');btn.type='button';btn.setAttribute('aria-label','Open Ask Shwoop chat');btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-controls','fab-panel');
  btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="#171914" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/></svg>'; // static markup, no data
  fab.appendChild(panel);fab.appendChild(btn);
  function add(t,who){var b=el('div','b '+who,t);body.appendChild(b);body.scrollTop=body.scrollHeight;return b;}
  function open(){fab.classList.add('open');btn.setAttribute('aria-expanded','true');btn.setAttribute('aria-label','Close Ask Shwoop chat');inp.focus();}
  function close(){fab.classList.remove('open');btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-label','Open Ask Shwoop chat');btn.focus();}
  btn.addEventListener('click',function(){fab.classList.contains('open')?close():open();});
  x.addEventListener('click',close);
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&fab.classList.contains('open'))close();});
  // Checked first, before any glossary or network answer.
  var ADVICE=/\b(should i|good time to|buy|sell|go (long|short)|(get|be|am i) (long|short)|(long|short) (it|now|the)|price target|predict|will .* (rise|fall|go up|go down))\b/i;
  var REFUSE='I only explain how markets and events work. I cannot give trade advice or predict where prices will go. Try asking what an event measures.';
  function fallback(q){
    var a=lookup(q);
    if(a)return a+'\n\n'+SOON;
    return 'I do not have that in my built-in glossary yet. '+SOON+' Try terms like NFP, CPI, JOLTS, PPI, hawkish, dot plot or basis points.';
  }
  var busy=false;
  async function ask(q){
    q=String(q||'').replace(/\s+/g,' ').trim().slice(0,MAX);
    if(!q||busy)return;
    busy=true;add(q,'me');var wait=add('Thinking\u2026','ai');
    var ans=ADVICE.test(q)?REFUSE:null;
    if(!ans&&ASK_URL){
      try{
        var ctrl=new AbortController(),t=setTimeout(function(){ctrl.abort();},15000);
        var r=await fetch(ASK_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:q}),signal:ctrl.signal});
        clearTimeout(t);
        if(r.ok){var j=await r.json();if(j&&typeof j.answer==='string'&&j.answer.trim())ans=j.answer.trim().slice(0,1200);}
      }catch(e){ans=null;}
    }
    wait.textContent=ans||fallback(q);
    body.scrollTop=body.scrollHeight;busy=false;
  }
  form.addEventListener('submit',function(e){e.preventDefault();var v=inp.value;inp.value='';ask(v);});
  document.addEventListener('click',function(e){
    var t=e.target.closest&&e.target.closest('[data-ask]');if(!t)return;
    var q=t.getAttribute('data-ask');if(!q)return;open();ask(q);
  });
  function init(){
    document.body.appendChild(fab);
    add("Hi! Ask me about any event or term on today's calendar. I explain how things work. I never give trade advice.",'ai');
    var s=el('div','sug');
    ['What is NFP?','What is core CPI?','What is a dot plot?'].forEach(function(q){var b=el('button','sugb',q);b.type='button';b.setAttribute('data-ask',q);s.appendChild(b);});
    body.appendChild(s);
  }
  if(document.body)init();else document.addEventListener('DOMContentLoaded',init);
  window.ShwoopChat={ask:ask,open:open};
})();
