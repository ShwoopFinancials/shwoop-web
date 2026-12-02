/* Ask Shwoop chat widget. Include assets/config.js and assets/glossary.js first. Education only.
   Sends only the question text to the assistant. All text rendered via textContent. */
(function(){
  'use strict';
  var CFG=window.SHWOOP_CONFIG||{}, ASK_URL=CFG.ASK_URL||'', MAX=300;
  var GLOSS=window.SHWOOP_GLOSSARY||[];
  var SOON=ASK_URL?'The live Ask Shwoop assistant is unavailable right now. This answer is from our built-in glossary.':'The live Ask Shwoop assistant is coming later. This answer is from our built-in glossary.';
  var NAME=ASK_URL?'Ask Shwoop':'Look up a term'; // no live assistant: say it is a glossary
  function lookup(q){
    var s=' '+q.toLowerCase().replace(/[^a-z0-9\- ]/g,' ')+' ',best=null,len=0;
    GLOSS.forEach(function(g){g.keys.forEach(function(k){if(s.indexOf(' '+k+' ')>-1&&k.length>len){best=g;len=k.length;}});});
    return best?best.text:null;
  }
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
  var fab=el('div','fab');fab.id='fab';
  var panel=el('div','fab-panel');panel.id='fab-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label',NAME);
  var h=el('div','fab-h');var ht=el('div',null,NAME);ht.appendChild(el('small',null,ASK_URL?'Explains markets. Never trade advice.':'Built-in glossary, not AI. Education only.'));
  var x=el('button','fab-x','\u00d7');x.type='button';x.setAttribute('aria-label','Close');
  h.appendChild(ht);h.appendChild(x);
  var body=el('div','fab-body');body.setAttribute('role','log');body.setAttribute('aria-live','polite');
  var form=el('form','fab-form');
  var inp=el('input');inp.type='text';inp.maxLength=MAX;inp.placeholder=ASK_URL?'Ask a question\u2026':'Type a term\u2026';inp.setAttribute('aria-label',(ASK_URL?'Your question':'Term')+' (max '+MAX+' characters)');inp.autocomplete='off';
  var send=el('button',null,ASK_URL?'Ask':'Look up');send.type='submit';
  form.appendChild(inp);form.appendChild(send);
  var note=el('div','fab-note','Educational only. Not investment advice. Answers can be wrong.');
  panel.appendChild(h);panel.appendChild(body);panel.appendChild(form);panel.appendChild(note);
  var btn=el('button','fab-btn');btn.type='button';btn.setAttribute('aria-label','Open: '+NAME);btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-controls','fab-panel');
  btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="#171914" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/></svg>'; // static markup, no data
  fab.appendChild(panel);fab.appendChild(btn);
  function add(t,who){var b=el('div','b '+who,t);body.appendChild(b);body.scrollTop=body.scrollHeight;return b;}
  function open(){fab.classList.add('open');btn.setAttribute('aria-expanded','true');btn.setAttribute('aria-label','Close: '+NAME);inp.focus();}
  function close(){fab.classList.remove('open');btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-label','Open: '+NAME);btn.focus();}
  btn.addEventListener('click',function(){fab.classList.contains('open')?close():open();});
  x.addEventListener('click',close);
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&fab.classList.contains('open'))close();});
  // Checked first, before any glossary or network answer.
  //ADVICE-START (identical copy lives in worker/src/lib.js and assets/chat.js; a test asserts they match)
  function shwoopAdvice(t,isQ){
    var s=String(t==null?'':t).normalize('NFKD').replace(/[\u0300-\u036f\u200b-\u200f\u2060\ufeff]/g,'').toLowerCase()
      .replace(/(^|\n)[ \t]*(?:[-+*\u2022]|\d+[.)])[ \t]+/g,'$1').replace(/['\u2018\u2019\-]/g,' ').replace(/\n+/g,'. ')
      .replace(/[^a-z0-9.!?,;: ]/g,' ').replace(/\s+/g,' ').trim();
    var OBJ='it|them|now|the|es|nq|ym|rty|mes|mnq|spy|qqq|spx|ndx|gold|oil|dollar|stocks|futures|index|market';
    // Educational nouns are not trade verbs: buy stop, sell side, short selling, long term, sell off, short answer...
    s=s.replace(/\b(?:buy|sell|long|short)(?:ing|s)? (?:stops?|limits?|side|orders?|interest|squeezes?|selling|sellers?|buyers?|signals?|terms?|run|positions?|volume|pressure|power|calls?|puts?|sales?|wall|ratings?|and hold|answer|version|story|form|summary|explanation|off(?! (?:your|the|half|all|some|part|it|them|my)\b)|offs)\b/g,' x ')
      .replace(/\bbuy the rumou?r,? sell the news\b/g,' x ').replace(/\bwhat should (?:i|we) know\b/,'explain');
    var STRONG='\\b(?:buy(?:ing|s)?|bought|sell(?:ing|s)?|sold|shorting|shorted|longing|fad(?:e|es|ed|ing)|(?:go|going|get|getting|be|am i|are we|stay|staying) (?:long|short)|(?:long|short) (?:'+OBJ+'))\\b';
    var D='\\b(?:should (?:i|we|you|one|a trader|traders|buy|sell|short|long|go|hold|add|enter|exit|fade|trim|take|get)|(?:must|need to|have to|ought to) (?:buy|sell|short|go|hold|add|enter|exit|fade|trim|get)|what to (?:buy|sell|trade|hold|short|long)|worth|(?:good|bad|great|best|right) (?:time|idea)|time to|recommend\\w*|consider\\w*|advis\\w*|advice|suggest\\w*|let s|may want|might want|want to|wanna|better to|best to|safe to|ok to|okay to|i d|i ll|we ll|i would|we would|would you|you (?:can|could|might|may|must|ll)|can i|can we|could i|price target|profit target|take profit|how (?:to|do i|can i|do we) (?:trade|play|position))\\b';
    var T='\\b(?:now|before|after|ahead of|at the (?:open|close)|on the (?:open|close|print|dip|rally|bounce|news)|would|will|going to|gonna|today|tomorrow|tonight|next|here)\\b';
    var M='will|won t|going to|gonna|likely to|should|about to|bound to|set to|poised to|probably|likely';
    var DIR='rise|rises|rising|fall|falls|falling|rally|rallies|rallying|drop|drops|dump|pump|crash|surge|surges|tank|rebound|bounce|climb|climbs|slide|spike|plunge|slump|soar|jump|reverse|breakout|break out|go up|go down|go higher|go lower|up|down|higher|lower';
    function pred(m){return new RegExp('\\b(?:'+m+')\\b[^.!?]{0,25}\\b(?:'+DIR+')\\b|\\bgoing (?:up|down|higher|lower)\\b|\\bwhere (?:will|would|is|are|do you (?:think|see)|should)\\b[^.!?]{0,25}\\b(?:go|going|close|closing|end|ending|head|heading|settle|trade|trading|finish|finishing)\\b|\\bpredict(?: the| where| if| whether| what| how| es| nq| that| it)\\b|\\bprediction for\\b|\\bprice target').test(s);}
    // Definitions and "how/why" explanations pass unless they also ask for a decision, timing or a prediction.
    if(isQ&&/^(?:what|whats|what s|how|why|explain|define|meaning of|tell me (?:what|how|about))\b/.test(s)&&!pred(M)&&!new RegExp(D).test(s)&&!/\b(?:now|today|tomorrow|tonight|next|this (?:week|month|session|morning))\b/.test(s))return false;
    if(pred(isQ?M+'|could|might|may|would':M))return true;
    if(new RegExp('(?:^|[.!?,;:] ?)(?:(?:please|just|then|and|so|now|also|go ahead and|consider) )?(?:buy|sell|fade|enter|exit|hold|add|scale|trim|(?:go|get|stay|be) (?:long|short)|get (?:out|in)|take profits?|take (?:the )?(?:long|short|trade)|(?:long|short) (?:'+OBJ+'))\\b').test(s))return true;
    if(new RegExp(STRONG).test(s)&&(isQ||new RegExp(D).test(s)||new RegExp(T).test(s)))return true;
    return /\b(?:enter|entering|exit|exiting|hold|holding|add|adding|scale|scaling|trim|trimming|trade|trading|bet|betting|play|playing|position|positioning|short|long|take profits?)\b/.test(s)&&new RegExp(D).test(s);
  }
  //ADVICE-END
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
    var ans=shwoopAdvice(q,true)?REFUSE:null;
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
    add(ASK_URL?"Hi! Ask me about any event or term on today's calendar. I explain how things work. I never give trade advice.":'Type a market term to get a short explanation from our built-in glossary. It is not an AI assistant, and it never gives trade advice.','ai');
    var s=el('div','sug');
    ['What is NFP?','What is core CPI?','What is a dot plot?'].forEach(function(q){var b=el('button','sugb',q);b.type='button';b.setAttribute('data-ask',q);s.appendChild(b);});
    body.appendChild(s);
  }
  if(document.body)init();else document.addEventListener('DOMContentLoaded',init);
  window.ShwoopChat={ask:ask,open:open};
})();
