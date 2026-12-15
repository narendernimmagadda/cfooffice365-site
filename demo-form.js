// Request-a-demo form: checks the required fields, then either posts the answers to a
// form service (when the form has data-endpoint) or opens the visitor's email app with
// the answers filled in (data-mailto). No cookies, no third-party scripts.
(function () {
  var form = document.getElementById("demo-form");
  if (!form) { return; }
  var done = document.getElementById("form-done");
  var formErr = document.getElementById("form-err");
  var MAX_PAIN = 2;

  // Limit "pain points" to two ticks.
  var pains = form.querySelectorAll('input[name="pain"]');
  function limitPains() {
    var n = 0;
    pains.forEach(function (p) { if (p.checked) { n++; } });
    pains.forEach(function (p) { p.disabled = !p.checked && n >= MAX_PAIN; });
  }
  pains.forEach(function (p) { p.addEventListener("change", limitPains); });

  // Reveal a freeform text box next to any "Other" choice (select option or checkbox).
  form.querySelectorAll("[data-other-text]").forEach(function (trigger) {
    var box = document.getElementById(trigger.getAttribute("data-other-text"));
    if (!box) { return; }
    function sync() {
      var show = trigger.type === "checkbox" ? trigger.checked : /^Others?$/.test(trigger.value);
      box.hidden = !show;
      if (!show) { box.value = ""; }
    }
    trigger.addEventListener("change", sync);
    sync();
  });

  function setError(el, bad) {
    var err = document.getElementById(el.id + "-err");
    el.setAttribute("aria-invalid", bad ? "true" : "false");
    if (err) { err.hidden = !bad; }
  }

  function validate() {
    var first = null;
    form.querySelectorAll("[required]").forEach(function (el) {
      var v = el.value.trim();
      var bad = !v || (el.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v));
      setError(el, bad);
      if (bad && !first) { first = el; }
    });
    formErr.hidden = !first;
    if (first) { first.focus(); }
    return !first;
  }

  form.querySelectorAll("[required]").forEach(function (el) {
    el.addEventListener("change", function () { if (el.getAttribute("aria-invalid") === "true") { validate(); } });
  });

  function val(name) {
    var el = form.elements[name];
    return el && el.value ? el.value.trim() : "";
  }
  function ticks(name) {
    var out = [];
    form.querySelectorAll('input[name="' + name + '"]:checked').forEach(function (c) { out.push(c.value); });
    return out.join(", ");
  }
  function phone() {
    var num = val("phone");
    if (!num) { return ""; }
    var cc = form.elements["phone_cc"] ? form.elements["phone_cc"].value : "";
    return cc ? cc + " " + num : num;
  }
  function withOther(value, otherVal) {
    return /^Others?$/.test(value) && otherVal ? value + " (" + otherVal + ")" : value;
  }
  function ticksWithOther(name, otherName) {
    var list = [];
    form.querySelectorAll('input[name="' + name + '"]:checked').forEach(function (c) { list.push(c.value); });
    var otherVal = val(otherName);
    return list.map(function (v) { return withOther(v, otherVal); }).join(", ");
  }

  function summary() {
    var lines = [];
    function add(label, v) { lines.push(label + ": " + (v || "-")); }
    lines.push("CONTACT");
    add("Name", val("name")); add("Email", val("email")); add("Phone", phone());
    add("Company", val("company"));
    add("Role", withOther(val("role"), val("role_other"))); add("Country", val("country"));
    lines.push("", "GROUP");
    add("Consolidation today", withOther(val("method"), val("method_other")));
    add("Legal entities", val("entities")); add("Currencies", val("currencies"));
    add("Intercompany", val("intercompany"));
    add("Accounting standards", ticksWithOther("standards", "standards_other"));
    add("Accounting systems", ticksWithOther("systems", "systems_other"));
    lines.push("", "CLOSE AND AUDIT");
    add("Close days", val("close_days"));
    form.querySelectorAll(".sched select").forEach(function (s) { add(s.getAttribute("data-label"), s.value); });
    add("Pain points", ticks("pain"));
    add("Other pain points", val("pain_other"));
    lines.push("", "PLANS");
    add("Timeframe", val("timeframe")); add("Decision", val("decision"));
    add("Comparing other tools", val("comparing")); add("Which tools", val("other_tools"));
    add("Demo focus", val("notes"));
    return lines.join("\n");
  }

  function showDone(text, mailed) {
    form.hidden = true;
    done.hidden = false;
    document.getElementById("done-text").value = text;
    if (!mailed) {
      document.getElementById("done-msg").textContent = "We have your answers and will reply to arrange a time.";
      document.getElementById("done-fallback").hidden = true;
    }
    done.focus();
    window.scrollTo(0, done.getBoundingClientRect().top + window.pageYOffset - 100);
  }

  document.getElementById("copy-btn").addEventListener("click", function () {
    var ta = document.getElementById("done-text");
    var btn = this;
    function ok() { btn.textContent = "Copied"; }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(ta.value).then(ok, function () { ta.select(); document.execCommand("copy"); ok(); });
    } else { ta.select(); document.execCommand("copy"); ok(); }
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!validate()) { return; }
    var text = summary();
    var endpoint = form.getAttribute("data-endpoint");
    var to = form.getAttribute("data-mailto");
    var company = val("company");
    var subject = "Demo request" + (company ? ": " + company : "");

    if (endpoint) {
      var data = new FormData(form);
      data.append("_subject", subject);
      data.append("summary", text);
      fetch(endpoint, { method: "POST", body: data, headers: { Accept: "application/json" } })
        .then(function (r) { if (!r.ok) { throw new Error(r.status); } showDone(text, false); })
        .catch(function () {
          window.location.href = "mailto:" + to + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(text);
          showDone(text, true);
        });
      return;
    }

    window.location.href = "mailto:" + to + "?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent("Hello,\n\nI'd like a demo of Consolidation Studio.\n\n" + text);
    showDone(text, true);
  });
})();
