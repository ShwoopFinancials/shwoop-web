// Shwoop interest list form. Vanilla, no deps. Set INTEREST_URL in assets/config.js once the Worker is deployed.
(function(){
  var cfg = window.SHWOOP_CONFIG || {};
  var URL_ = typeof cfg.INTEREST_URL === "string" ? cfg.INTEREST_URL.trim() : "";
  var MAIL = "shwoop@shwoop.live";
  var SOON = "Sign-up opens soon. For now, email " + MAIL + " and we'll add you.";
  var SOURCES = ["home","brief","ask","footer","other"];

  function setStatus(el, msg, kind, withMail){
    el.textContent = msg;
    el.className = "interest-status" + (kind ? " is-" + kind : "");
    if (withMail){
      var a = document.createElement("a");
      a.href = "mailto:" + MAIL + "?subject=" + encodeURIComponent("Add me to the Shwoop interest list");
      a.textContent = "Email us";
      el.appendChild(document.createTextNode(" "));
      el.appendChild(a);
    }
  }
  function init(form){
    var status = form.querySelector(".interest-status");
    var input = form.querySelector('input[name="email"]');
    var btn = form.querySelector('button[type="submit"]');
    var hp = form.querySelector('input[name="website"]');
    if (!status || !input || !btn) return;
    if (!hp){ // ensure a honeypot exists even if the snippet lacks one
      var wrap = document.createElement("div"); wrap.className = "interest-hp"; wrap.setAttribute("aria-hidden","true");
      hp = document.createElement("input"); hp.type = "text"; hp.name = "website"; hp.tabIndex = -1; hp.autocomplete = "off";
      wrap.appendChild(hp); form.appendChild(wrap);
    }
    if (!URL_) setStatus(status, SOON, "info", true);
    var source = SOURCES.indexOf(form.getAttribute("data-source")) >= 0 ? form.getAttribute("data-source") : "other";
    var sending = false;
    form.addEventListener("submit", function(ev){
      ev.preventDefault();
      if (sending) return;
      if (!URL_){ setStatus(status, SOON, "info", true); return; }
      var email = input.value.trim();
      if (!email || !input.checkValidity()){ setStatus(status, "Please enter a valid email address.", "error"); input.setAttribute("aria-invalid","true"); input.focus(); return; }
      input.removeAttribute("aria-invalid");
      sending = true; btn.disabled = true; input.disabled = true; form.setAttribute("aria-busy","true");
      setStatus(status, "Sending...", "info");
      var ctl = typeof AbortController === "function" ? new AbortController() : null;
      var timer = ctl ? setTimeout(function(){ ctl.abort(); }, 10000) : null;
      fetch(URL_, { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ email: email, website: hp.value, source: source }), signal: ctl ? ctl.signal : undefined })
        .then(function(r){ return r.json().catch(function(){ return null; }).then(function(j){ return { ok:r.ok, j:j }; }); })
        .then(function(res){
          if (res.ok && res.j && res.j.ok){ form.reset(); setStatus(status, String(res.j.message || "Thanks! You're on the list."), "ok"); }
          else { setStatus(status, (res.j && typeof res.j.message === "string") ? res.j.message : "Something went wrong. Please try again or email " + MAIL + ".", "error"); }
        })
        .catch(function(){ setStatus(status, "Couldn't reach the sign-up service. Please try again or email " + MAIL + ".", "error"); })
        .then(function(){ if (timer) clearTimeout(timer); sending = false; btn.disabled = false; input.disabled = false; form.removeAttribute("aria-busy"); });
    });
  }
  function boot(){ var f = document.querySelectorAll("form[data-interest-form]"); for (var i=0;i<f.length;i++) init(f[i]); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();

