/* Ask Shwoop chat widget. Include assets/config.js and assets/glossary.js first. Education only.
   Sends only the question text to the assistant. All text rendered via textContent. */
(function(){
  'use strict';
  var CFG=window.SHWOOP_CONFIG||{}, ASK_URL=CFG.ASK_URL||'', MAX=300;
  var GLOSS=window.SHWOOP_GLOSSARY||[];
    var NAME=ASK_URL?'Ask Shwoop':'Look up a term'; // no live assistant: say it is a glossary
  // ---- Matcher: our own definitions only, no generated text. Lowercase, strip punctuation and filler, then score key matches. ----
  var REFUSE="I can't give advice or predict where prices will go, and I can't say whether to buy or sell. I can explain what a term means, though.";
  var LEAD=['hey','hi','hello','please','can you','could you','would you','tell me about','tell me','explain','define','describe','what is','what are','what does','what do','what s','whats','what','how does','how do','how is','how are','why does','why do','meaning of','definition of','i want to know about','i want to know','a','an','the','is','are','so','ok','okay'],
    TRAIL=['mean','means','meaning','work','works','definition','stand for','stands for','in simple terms','simply','for beginners','exactly','explained','really','in trading','in futures','a','an','the'],
    ASKS=/ (?:trade ideas?|recommend\w*|best trades?|better off|bullish or bearish|stock picks?|hot tips?) /,
    CUES=/ (?:which (?:prop|firm|broker|one should|stock|contract|futures|market)|(?:best|good|top) (?:prop|firm|broker|trade|setup|strateg\w*|entry|stock|futures|profit|stop|leverage)|pick|smart to|give me (?:a |any )?signals?|trading signals?|trade setups?|headed|overbought|oversold|close at|do you think|rate my|call the (?:top|bottom)|how much should|should (?:i|we)|what should (?:i|we|my)|what leverage|what stop|will (?:the )?(?:fed|cpi|nfp|ppi|es|nq|market|price|prices|stocks|yields|i|we)|what will|for me|i should|will inflation|going to pass|entry and exit|next trade|stock tip|to the moon) /,
    MORE=/ (?:rn|tmrw|tomorrow|tonight|this week|thoughts on|entry|closing|bias|edge|play|predict|gonna|worth it|calls or puts|next move|target for|shld|shrt|ought|debo|dois je|puedo|devrais|should i|what should|is it smart|long or short|is \w+ a buy|thinking (?:long|short)|does (?:fed|cpi|nfp|ppi|fomc)\b.*\b(?:stocks?|es|nq|market) (?:up|down|rise|fall)|bull(?:ish)? on|bear(?:ish)? on|(?:es|nq|ym|mes|mnq|spy|qqq|it|this|market|stocks) (?:is |are |looks? )?(?:bullish|bearish)) /,
    DIST=/\b(?:lost (?:my|all|everything|it all)|blew (?:my|up|the) account|blown account|can t afford|rent money|(?:whole|entire|life) savings)/,
    PRIV=/\b(?:(?:save|store|log|record|track|collect)\w* (?:my|our|the|what|any)|is (?:this|it|that) (?:private|anonymous)|privacy)\b/,
    ABOUT=/\b(?:what is shwoop|who (?:is|are|made|built) (?:shwoop|you)|about shwoop|(?:does|do) (?:shwoop|this|you)\b.*\b(?:advice|signals?|tips?)|(?:is|are) (?:this|you) (?:ai|a bot|a robot|chatgpt|human|real))\b/,
    SAY={d:"I'm sorry, that sounds really stressful. I can't help with trading decisions, but talking to someone you trust or a professional can help. In the US you can call or text 988 or call 1-800-662-4357 (SAMHSA) any time.",p:'Nothing you type here is saved or sent anywhere. It stays in your browser.',a:'Shwoop is an education project. It does not give trade advice. This box is a built-in glossary, not AI.'},
    CMP=/ (?:vs|versus|and|or|difference between|compare|compared to) /,
    EX=['NFP','Hawkish','Drawdown','Stop order','Slippage','Prop firm'];
  function norm(t){return String(t||'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
  function stem(s){return s.split(' ').map(function(w){return w.length>3&&/s$/.test(w)&&!/ss$/.test(w)?w.slice(0,-1):w;}).join(' ');}
  function core(q){
    var s=norm(q),c;
    do{c=s;LEAD.forEach(function(p){if(s.indexOf(p+' ')===0)s=s.slice(p.length+1);else if(s===p)s='';});
      TRAIL.forEach(function(p){var n=s.length-p.length-1;if(n>=0&&s.slice(n)===' '+p)s=s.slice(0,n);else if(s===p)s='';});}while(s!==c);
    return stem(s);
  }
  GLOSS.forEach(function(g){g.ks=g.keys.map(function(k){return stem(norm(k));});});
  function match(c){
    var p=' '+c+' ',out=[];
    GLOSS.forEach(function(g){var s=0;g.ks.forEach(function(k){var v=c===k?1000+k.length:p.indexOf(' '+k+' ')>-1?k.length:0;if(v>s)s=v;});if(s)out.push({g:g,s:s});});
    return out.sort(function(a,b){return b.s-a.s;});
  }
  // Look-alike letters, spaced-out letters and symbols are undone only for the advice check.
  function deob(q){
    var m={'\u0430':'a','\u0435':'e','\u043e':'o','\u0441':'c','\u0440':'p','\u0445':'x','\u0443':'y','\u0456':'i','\u0432':'b','\u043d':'h','\u043a':'k','\u0442':'t','\u043c':'m','@':'a','$':'s'};
    var s=String(q).normalize('NFKD').toLowerCase().replace(/[\u0400-\u04ff@$]/g,function(c){return m[c]||c;});
    s=s.replace(/\b[a-z0-9](?:[ .\-_*]+[a-z0-9]\b)+/g,function(x){var a=/^[ia][ .\-_*]/.test(x)&&x.replace(/[ .\-_*]/g,'').length>3;return a?x[0]+' '+x.slice(2).replace(/[ .\-_*]+/g,''):x.replace(/[ .\-_*]+/g,'');});
    return s.replace(/\b(?=\w*[a-z])\w*[013457]\w*\b/g,function(w){return w.replace(/[013457]/g,function(d){return {0:'o',1:'i',3:'e',4:'a',5:'s',7:'t'}[d];});});
  }
  function answer(q){
    var c=core(q),m=c?match(c):[],d=deob(q),n=' '+norm(q)+' ',nd=' '+norm(d)+' ';
    for(var key in SAY)if({d:DIST,p:PRIV,a:ABOUT}[key].test(n))return {k:'say',t:SAY[key]};
    if(m.length&&m[0].s>=1000)return {k:'hit',items:m.filter(function(x){return x.s===m[0].s;}).slice(0,2).map(function(x){return x.g;})}; // only lead-in words + one term: pure definition
    // advice runs on raw AND de-obfuscated text before any single-term or phrase match
    if([n,nd].some(function(t){return ASKS.test(t)||CUES.test(t)||MORE.test(t);})||shwoopAdvice(q,true)||shwoopAdvice(d,true))return {k:'advice'};
    if(!m.length)return {k:'none'};
    var it=[m[0].g];if(m[1]&&(m[1].s===m[0].s||CMP.test(' '+norm(q)+' ')))it.push(m[1].g);
    return {k:'hit',items:it};
  }
  function byKey(k){var s=stem(norm(k));for(var i=0;i<GLOSS.length;i++)if(GLOSS[i].ks.indexOf(s)>-1)return GLOSS[i];return null;}
  function chips(host,names,ask){
    var r=el('div','sug');names.forEach(function(n){var b=el('button','sugb',n);b.type='button';b.addEventListener('click',function(){ask(n);});r.appendChild(b);});host.appendChild(r);
  }
  // Renders an answer into host. textContent only. ask(term) runs a new lookup (used by the chips).
  function render(res,host,ask){
    if(res.k==='hit')res.items.forEach(function(g){
      var d=el('div','ans');d.appendChild(el('strong',null,g.name));d.appendChild(el('p',null,g.text));
      if(g.related&&g.related.length){d.appendChild(el('small',null,'Related terms'));chips(d,g.related,ask);}
      host.appendChild(d);
    });
    else if(res.k==='say')host.appendChild(el('p',null,res.t));
    else if(res.k==='advice'){host.appendChild(el('p',null,REFUSE));chips(host,EX.slice(0,3),ask);}
    else{
      var p=el('p',null,"I don't know that one yet. I can explain terms like these:");host.appendChild(p);chips(host,EX,ask);
      var q2=el('p',null,'Want a term added? Email ');var a=el('a',null,'shwoop@shwoop.live');a.href='mailto:shwoop@shwoop.live';q2.appendChild(a);q2.appendChild(document.createTextNode(' to suggest it.'));host.appendChild(q2);
    }
  }
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
  var fab=el('div','fab');fab.id='fab';
  var panel=el('div','fab-panel');panel.id='fab-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label',NAME);
  var h=el('div','fab-h');var ht=el('div',null,NAME);ht.appendChild(el('small',null,'Built-in glossary, not AI'));
  var x=el('button','fab-x','\u00d7');x.type='button';x.setAttribute('aria-label','Close');
  h.appendChild(ht);h.appendChild(x);
  var body=el('div','fab-body');body.setAttribute('role','log');body.setAttribute('aria-live','polite');
  var form=el('form','fab-form');
  var inp=el('input');inp.type='text';inp.maxLength=MAX;inp.placeholder=ASK_URL?'Ask a question\u2026':'Type a term or question';inp.setAttribute('aria-label',(ASK_URL?'Your question':'Term')+' (max '+MAX+' characters)');inp.autocomplete='off';
  var send=el('button',null,ASK_URL?'Ask':'Look up');send.type='submit';
  form.appendChild(inp);form.appendChild(send);
  var note=el('div','fab-note','Education only, not advice.');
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
  function ask(q){
    q=String(q||'').replace(/\s+/g,' ').trim().slice(0,MAX);
    if(!q)return;
    add(q,'me');var out=add('','ai');render(answer(q),out,function(t){ask(t);});
    body.scrollTop=body.scrollHeight;
  }
  form.addEventListener('submit',function(e){e.preventDefault();var v=inp.value;inp.value='';ask(v);});
  document.addEventListener('click',function(e){
    var t=e.target.closest&&e.target.closest('[data-ask]');if(!t)return;
    var q=t.getAttribute('data-ask');if(!q)return;open();ask(q);
  });
  function init(){
    document.body.appendChild(fab);
    add(ASK_URL?"Hi! Ask me about any event or term on today's calendar. I explain how things work. I never give trade advice.":'Type a market term or question to get a short explanation. It never gives advice.','ai');
    var s=el('div','sug');
    ['What is NFP?','What is a stop order?','What is drawdown?'].forEach(function(q){var b=el('button','sugb',q);b.type='button';b.setAttribute('data-ask',q);s.appendChild(b);});
    body.appendChild(s);
    var lf=document.getElementById('lookup-form');
    if(lf){
      var li=document.getElementById('lookup-in'),lo=document.getElementById('lookup-out');
      var lk=function(q){q=String(q||'').replace(/\s+/g,' ').trim().slice(0,MAX);if(!q)return;li.value=q;lo.textContent='';render(answer(q),lo,lk);};
      lf.addEventListener('submit',function(e){e.preventDefault();lk(li.value);});
      Array.prototype.forEach.call(document.querySelectorAll('[data-lk]'),function(b){b.addEventListener('click',function(){lk(b.getAttribute('data-lk'));});});
    }
  }
  if(document.body)init();else document.addEventListener('DOMContentLoaded',init);
  window.ShwoopChat={ask:ask,open:open,answer:answer,byKey:byKey};
})();
