/**
 * AtHomeCare: posting a job from My jobs ("Add new").
 * Pages follow care.com's job flows:
 *   jobs/hk/…          Housekeeper, House cleaning          (care.com /app/job/hk)
 *   jobs/pc/…          Pet care Sitter, Walker              (care.com /app/booking/pc/ib, then /app/job/pc)
 *   jobs/specifics…    Tutoring, Errands, Personal assistant, Trainer, Groomer, Special needs
 *                      (care.com's one-page "Now for some specifics" form, then "Almost there!")
 * Answers are kept for this browser tab only (sessionStorage); the posted job goes on jobs/posts.html.
 * Nothing is sent anywhere yet.
 */
(function () {
  "use strict";

  var DRAFT = "athomecare-draft";
  var JOBS = "athomecare-jobs";
  var PETS = "athomecare-pets";
  var SIGNUP = "athomecare-signup";

  var PAGE = document.body.getAttribute("data-page") || "";
  var ROOT = document.body.getAttribute("data-root") || "../";
  var FLOW = PAGE.indexOf("hk/") === 0 ? "hk" : PAGE.indexOf("pc/") === 0 ? "pc" : "paj";

  var FLOWS = {
    hk: {
      steps: ["hk/index", "hk/about-your-house", "hk/what-date", "hk/when-do-you-need-care", "hk/pay", "hk/type-of-cleaning-needed", "hk/extras"],
      done: "hk/details", role: "Housekeeper"
    },
    pc: {
      steps: ["pc/select", "pc/pets", "pc/pay", "pc/services", "pc/ideal-qualities"],
      done: "pc/details", role: "Sitter"
    },
    paj: { steps: ["specifics"], done: "almost-there", role: "More subjects" }
  };

  // One time housekeeping has no "How often" step, as on care.com
  var SKIP = {
    "hk/when-do-you-need-care": function (a) { return a["hk-when"] === "One time"; }
  };

  // What each card option on jobs/index.html starts with
  var PRESET = {
    "Walker": { "pc-service": "Dog walking" },
    "Sitter": { "pc-service": "Pet sitting" },
    "Math": { "tu-subjects": ["Math"] },
    "Science": { "tu-subjects": ["Science"] },
    "Test prep": { "tu-subjects": ["Test Prep"] },
    "Trainer": { "pt-type": "Trainer", "pt-services": ["Training"] },
    "Groomer": { "pt-type": "Groomer", "pt-services": ["Grooming"] },
    "Personal assistant": { "ce-services": ["General Errands"] },
    "Errands & odd jobs": { "ce-services": ["General Errands"] }
  };

  // The specifics form for each service: care type, pay range and its average, as care.com shows them
  var SERVICE = {
    "tutoring": { type: "tutoring", pay: [15, 20], avg: 23, agencies: true },
    "errands": { type: "housekeeping", pay: [23, 24], avg: 24, agencies: true },
    "pet-care": { type: "pet-care", pay: [15, 20], avg: 22 },
    "special-needs": { type: "child-care", pay: [17, 22], avg: 20 }
  };

  //-------------------------------------------------------//
  // Storage
  //-------------------------------------------------------//
  function get(key, fallback) {
    try { return JSON.parse(sessionStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  }
  function put(key, value) {
    try {
      if (value === null) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* private mode: answers just aren't kept */ }
  }

  function url(id) { return ROOT + "jobs/" + id + ".html"; }
  function jobUrl(id) { return ROOT + "jobs/job.html?id=" + encodeURIComponent(id); }
  function postsUrl(hash) { return ROOT + "jobs/posts.html" + (hash || ""); }

  //-------------------------------------------------------//
  // The draft: which flow, which option, and the answers so far
  //-------------------------------------------------------//
  var params = new URLSearchParams(location.search);
  var draft = get(DRAFT, null);

  function signupZip() {
    var s = get(SIGNUP, {});
    var key = Object.keys(s).filter(function (k) { return /-zip$/.test(k) && s[k]; })[0];
    return key ? s[key] : "";
  }

  if (params.get("edit")) {
    // "Edit job": the job's answers, back in the same pages
    var editing = get(JOBS, []).filter(function (j) { return j.id === params.get("edit"); })[0];
    if (editing && editing.answers) {
      draft = { flow: editing.flow, role: editing.role, service: editing.service || "", edit: editing.id, a: JSON.parse(JSON.stringify(editing.answers)) };
      put(DRAFT, draft);
    }
    history.replaceState(null, "", location.pathname);
  } else if (params.get("role")) {
    // A card option on jobs/index.html: a fresh job post
    var role = params.get("role");
    var a = JSON.parse(JSON.stringify(PRESET[role] || {}));
    a.zip = signupZip();
    draft = { flow: FLOW, role: role, service: params.get("service") || "", a: a };
    put(DRAFT, draft);
    history.replaceState(null, "", location.pathname);
  }

  var isDone = PAGE === FLOWS[FLOW].done;
  if (isDone && !(draft && draft.posted)) { location.replace(postsUrl()); return; }
  if (!draft || draft.flow !== FLOW) {
    draft = { flow: FLOW, role: FLOWS[FLOW].role, service: FLOW === "paj" ? "tutoring" : "", a: { zip: signupZip() } };
    put(DRAFT, draft);
  }
  if (FLOW === "paj" && !SERVICE[draft.service]) draft.service = "tutoring";

  //-------------------------------------------------------//
  // Small helpers
  //-------------------------------------------------------//
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }

  function dateOf(iso) { var p = iso.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }

  // "2026-12-28" -> "Mon, Dec 28, 2026"
  function longDate(iso) {
    return iso ? dateOf(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "";
  }

  // Half hours from midnight -> "9:00 AM"
  function clock(n) {
    n = +n;
    var h = Math.floor(n / 2) % 24;
    return (h % 12 || 12) + ":" + (n % 2 ? "30" : "00") + " " + (h < 12 ? "AM" : "PM");
  }

  // City under a ZIP code. Only ranges we're sure of; anything else shows the ZIP code.
  function cityFor(zip) {
    var n = /^\d{5}$/.test(zip) ? +zip : 0;
    if (n >= 80201 && n <= 80299) return "Denver, CO";
    if ((n >= 80010 && n <= 80019) || (n >= 80040 && n <= 80047)) return "Aurora, CO";
    if (n >= 80301 && n <= 80310) return "Boulder, CO";
    if (n >= 80901 && n <= 80951) return "Colorado Springs, CO";
    return "";
  }
  function place(zip) { var c = cityFor(zip); return c ? c.split(",")[0] : "Your Area"; }
  function where(zip) { return cityFor(zip) || (zip ? "ZIP code " + zip : ""); }

  function list(arr) { return (arr || []).join(", "); }
  function has(v) { return Array.isArray(v) ? v.length > 0 : !!v; }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }

  //-------------------------------------------------------//
  // Saving and restoring this page's answers
  //-------------------------------------------------------//
  var form = document.querySelector("[data-step-form]");

  function save() {
    if (!form) return;
    var fields = form.querySelectorAll("[name]");
    fields.forEach(function (f) { delete draft.a[f.name]; });
    fields.forEach(function (f) {
      if (f.type === "radio") { if (f.checked) draft.a[f.name] = f.value; return; }
      if (f.type === "checkbox") {
        draft.a[f.name] = draft.a[f.name] || [];
        if (f.checked) draft.a[f.name].push(f.value);
        return;
      }
      draft.a[f.name] = f.value.trim();
    });
    // Empty tick lists are kept, so a box that starts ticked stays unticked when someone unticks it
    Object.keys(draft.a).forEach(function (k) { if (draft.a[k] === "") delete draft.a[k]; });
    put(DRAFT, draft);
  }

  function restore() {
    if (!form) return;
    form.querySelectorAll("[name]").forEach(function (f) {
      if (!(f.name in draft.a)) return;
      var val = draft.a[f.name];
      if (f.type === "radio") f.checked = f.value === val;
      else if (f.type === "checkbox") f.checked = Array.isArray(val) && val.indexOf(f.value) > -1;
      else f.value = val;
    });
  }

  //-------------------------------------------------------//
  // Parts shown only for some answers or services
  //-------------------------------------------------------//
  // data-show-if="pc-service=Doggy daycare|Dog walking&pc-repeat=Repeat weekly"
  function ruleOk(rule) {
    return rule.split("&").every(function (part) {
      var p = part.split("=");
      var on = document.querySelector('[name="' + p[0] + '"]:checked');
      return !!on && p[1].split("|").indexOf(on.value) > -1;
    });
  }

  function showIfs() {
    document.querySelectorAll("[data-show-if]").forEach(function (el) { el.hidden = !ruleOk(el.getAttribute("data-show-if")); });
  }

  // data-for="tutoring errands": parts of the specifics form for some services only
  document.querySelectorAll("[data-for]").forEach(function (el) {
    if (el.getAttribute("data-for").split(" ").indexOf(draft.service) < 0) el.remove();
  });

  function shown(el) { return !el.closest("[hidden]"); }

  //-------------------------------------------------------//
  // Checking a page
  //-------------------------------------------------------//
  function fieldOk(f) {
    var v = f.value.trim();
    if (f.hasAttribute("data-zip")) return /^\d{5}$/.test(v);
    if (f.hasAttribute("data-date")) return v !== "" && v >= today();
    if (f.hasAttribute("data-date-after")) {
      var from = document.getElementById(f.getAttribute("data-date-after"));
      return (v === "" && !f.required) || (v !== "" && v >= (from.value || today()));
    }
    if (f.required) return v !== "";
    return true;
  }

  // Pet care times: the end has to come after the start; doggy daycare is at least 2 hours
  function timesOk() {
    var err = document.querySelector("[data-time-error]");
    if (!err) return true;
    var bad = "";
    var service = (document.querySelector('[name="pc-service"]:checked') || {}).value;
    var start = document.getElementById("pc-start");
    var from = +document.getElementById("pc-start-time").value;
    if (service === "Doggy daycare") {
      if (+document.getElementById("pc-until").value - from < 4) bad = "Duration must be at least 2 hours";
    } else if (service === "Pet sitting" || service === "Boarding") {
      var end = document.getElementById("pc-end");
      if (end.value && start.value && end.value === start.value && +document.getElementById("pc-end-time").value <= from) bad = "End time must be after the start time";
    }
    err.textContent = bad;
    err.hidden = !bad;
    return !bad;
  }

  function stepOk() {
    if (!form) return true;
    var ok = true;
    var groups = {};
    form.querySelectorAll('input[type="radio"][required]').forEach(function (r) {
      if (!shown(r)) return;
      groups[r.name] = groups[r.name] || r.checked;
    });
    Object.keys(groups).forEach(function (g) { if (!groups[g]) ok = false; });
    form.querySelectorAll("[data-min]").forEach(function (l) { if (shown(l) && !l.querySelector("input:checked")) ok = false; });
    form.querySelectorAll(".su-input").forEach(function (f) { if (shown(f) && !fieldOk(f)) ok = false; });
    form.querySelectorAll("select[required]").forEach(function (s) { if (shown(s) && !s.value) ok = false; });
    if (!timesOk()) ok = false;
    return ok;
  }

  function refresh() {
    if (!form) return;
    var btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = !stepOk();
  }

  function showFieldError(f) {
    var id = f.getAttribute("aria-describedby");
    var err = id && document.getElementById(id.split(" ")[0]);
    var bad = f.value.trim() !== "" && !fieldOk(f);
    f.setAttribute("aria-invalid", bad ? "true" : "false");
    if (err && err.classList.contains("su-error")) err.hidden = !bad;
  }

  function showCity(input) {
    var line = input.closest(".su-body, .pj-block").querySelector("[data-zip-city]");
    if (!line) return;
    line.textContent = cityFor(input.value);
    line.hidden = !line.textContent;
  }

  //-------------------------------------------------------//
  // Steps, progress, Next and Back
  //-------------------------------------------------------//
  function steps() {
    return FLOWS[FLOW].steps.filter(function (s) { return !(SKIP[s] && SKIP[s](draft.a)); });
  }

  function neighbour(dir) {
    var s = steps();
    var i = s.indexOf(PAGE);
    if (i < 0) return null;
    return s[i + dir] || null;
  }

  function leave() { return draft.edit ? jobUrl(draft.edit) : url("index"); }

  var bar = document.querySelector("[data-progress]");
  if (bar && !isDone) {
    var all = steps();
    var at = Math.max(0, all.indexOf(PAGE));
    var pct = Math.round(((at + 1) / (all.length + 1)) * 100);
    bar.style.width = pct + "%";
    bar.parentNode.setAttribute("aria-valuenow", String(pct));
  }

  // Close: back to the jobs list
  document.querySelectorAll(".su-close").forEach(function (a) { a.href = draft.edit ? jobUrl(draft.edit) : postsUrl(); });

  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-back]")) {
      var prev = neighbour(-1);
      location.href = prev ? url(prev) : leave();
    }
  });

  if (form) {
    form.addEventListener("input", function (e) {
      if (e.target.getAttribute && e.target.getAttribute("aria-invalid") === "true") showFieldError(e.target);
      if (e.target.hasAttribute && e.target.hasAttribute("data-zip")) showCity(e.target);
      refresh();
    });
    form.addEventListener("change", function (e) {
      if (e.target.type === "radio") showIfs();
      save();
      refresh();
    });
    form.addEventListener("focusout", function (e) {
      if (e.target.classList && e.target.classList.contains("su-input")) showFieldError(e.target);
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!stepOk()) return;
      save();
      var next = neighbour(1);
      if (next) { location.href = url(next); return; }
      var id = publish();
      if (draft.edit) {
        put(DRAFT, null);
        location.href = jobUrl(id) + "#saved";
        return;
      }
      draft.posted = id;
      put(DRAFT, draft);
      location.href = url(FLOWS[FLOW].done);
    });
  }

  //-------------------------------------------------------//
  // Controls: counters, pay and time sliders, "View more", specific times
  //-------------------------------------------------------//
  function syncStepper(box) {
    var input = box.querySelector("input");
    var v = +input.value || 0;
    box.querySelector('[data-step-by="-1"]').disabled = v <= +input.min;
    box.querySelector('[data-step-by="1"]').disabled = v >= +input.max;
  }
  document.querySelectorAll("[data-stepper]").forEach(function (box) {
    var input = box.querySelector("input");
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-step-by]");
      if (!b) return;
      input.value = Math.min(+input.max, Math.max(+input.min, (+input.value || 0) + +b.getAttribute("data-step-by")));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    input.addEventListener("change", function () {
      input.value = Math.min(+input.max, Math.max(+input.min, Math.round(+input.value || 0)));
      syncStepper(box);
    });
  });

  document.querySelectorAll("[data-dual]").forEach(function (box) {
    var lo = box.querySelector('[name$="-min"]');
    var hi = box.querySelector('[name$="-max"]');
    var out = box.previousElementSibling.querySelector("[data-dual-out]");
    var time = box.getAttribute("data-dual") === "time";
    function sync(e) {
      if (+lo.value > +hi.value - 1) {
        if (e && e.target === hi) hi.value = +lo.value + 1; else lo.value = +hi.value - 1;
      }
      var span = +lo.max - +lo.min;
      box.style.setProperty("--lo", ((lo.value - lo.min) / span) * 100 + "%");
      box.style.setProperty("--hi", ((hi.value - lo.min) / span) * 100 + "%");
      var x = time ? clock(lo.value) : "$" + lo.value;
      var y = time ? clock(hi.value) : "$" + hi.value + (+hi.value >= +hi.max ? "+" : "");
      out.textContent = x + "–" + y;
      lo.setAttribute("aria-valuetext", time ? x : x + " an hour");
      hi.setAttribute("aria-valuetext", time ? y : y + " an hour");
    }
    box.addEventListener("input", sync);
    box.sync = sync;
  });

  // The specifics form starts at that service's pay range
  if (PAGE === "specifics" && !("paj-pay-min" in draft.a)) {
    draft.a["paj-pay-min"] = String(SERVICE[draft.service].pay[0]);
    draft.a["paj-pay-max"] = String(SERVICE[draft.service].pay[1]);
  }
  var avg = document.querySelector("[data-avg]");
  if (avg && FLOW === "paj") avg.textContent = "$" + SERVICE[draft.service].avg;

  document.querySelectorAll("[data-more]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll("[data-more-item]").forEach(function (li) { li.hidden = false; });
      btn.remove();
    });
  });

  var specificBtn = document.querySelector("[data-specific-toggle]");
  function showSpecific(on) {
    document.querySelector("[data-specific-flag]").checked = on;
    document.querySelector("[data-specific]").hidden = !on;
    document.querySelector("[data-times]").hidden = on;
    specificBtn.setAttribute("aria-expanded", on ? "true" : "false");
    specificBtn.textContent = on ? "Pick times of day instead" : "Add specific times instead";
  }
  if (specificBtn) {
    specificBtn.addEventListener("click", function () {
      var on = !document.querySelector("[data-specific-flag]").checked;
      showSpecific(on);
      if (on) document.querySelectorAll("[data-times] input").forEach(function (c) { c.checked = false; });
      save();
    });
  }

  document.querySelectorAll("[data-date]").forEach(function (d) { d.min = today(); });
  document.querySelectorAll("[data-count-of]").forEach(function (out) {
    var t = document.getElementById(out.getAttribute("data-count-of"));
    function count() { out.textContent = t.value.length + "/" + t.maxLength; }
    t.addEventListener("input", count);
    out.count = count;
  });

  //-------------------------------------------------------//
  // Pets (pc/pets): "Tell us about your pets", then "Who needs care?"
  //-------------------------------------------------------//
  var petForm = document.querySelector("[data-pet-form]");
  var petList = document.querySelector("[data-pet-blocks]");
  var tpl = document.querySelector("[data-pet-tpl]");
  var MAX_PETS = 6;

  function petBlock(i) {
    var html = tpl.innerHTML.replace(/__/g, String(i)).replace(/\{n\}/g, String(i + 1));
    var li = document.createElement("li");
    li.className = "pj-pet";
    li.innerHTML = html;
    if (i === 0) li.querySelector("[data-remove-pet]").remove();
    return li;
  }

  function petsOk() {
    var ok = true;
    petList.querySelectorAll(".pj-pet").forEach(function (li) {
      var kind = li.querySelector('[name^="pet-kind"]:checked');
      if (!kind) { ok = false; return; }
      ["pet-name", "pet-breed"].forEach(function (n) {
        var f = li.querySelector('[name^="' + n + '"]');
        if (!f.value.trim()) ok = false;
      });
      ["pet-age", "pet-gender"].concat(kind.value === "Dog" ? ["pet-size"] : []).forEach(function (n) {
        if (!li.querySelector('[name^="' + n + '"]:checked')) ok = false;
      });
    });
    return ok;
  }

  function readPets() {
    return Array.prototype.map.call(petList.querySelectorAll(".pj-pet"), function (li) {
      function val(n) { var f = li.querySelector('[name^="' + n + '"]:checked'); return f ? f.value : ""; }
      var kind = val("pet-kind");
      return {
        kind: kind,
        name: li.querySelector('[name^="pet-name"]').value.trim(),
        breed: li.querySelector('[name^="pet-breed"]').value.trim(),
        mixed: li.querySelector('[name^="pet-mixed"]').checked,
        age: val("pet-age"),
        size: kind === "Dog" ? val("pet-size") : "",
        gender: val("pet-gender")
      };
    });
  }

  function fillPet(li, p) {
    li.querySelectorAll("input").forEach(function (f) {
      var key = f.name.replace(/-\d+$/, "").replace(/^pet-/, "");
      if (f.type === "radio") f.checked = p[key] === f.value;
      else if (f.type === "checkbox") f.checked = !!p.mixed;
      else f.value = p[key] || "";
    });
  }

  function petShowIfs() {
    petList.querySelectorAll("[data-pet-if]").forEach(function (el) {
      var p = el.getAttribute("data-pet-if").split("=");
      var on = petList.querySelector('[name="' + p[0] + '"]:checked');
      el.hidden = !on || on.value !== p[1];
    });
  }

  function refreshPets() {
    petShowIfs();
    petForm.querySelector('button[type="submit"]').disabled = !petsOk();
    var add = petForm.querySelector("[data-add-pet]");
    add.hidden = petList.children.length >= MAX_PETS;
  }

  var petsView = document.querySelector("[data-pets-view]");
  var petsEdit = document.querySelector("[data-pets-edit]");

  function showPetList() {
    var pets = get(PETS, []);
    var ul = document.querySelector("[data-who]");
    ul.innerHTML = "";
    var picked = draft.a["pc-who"];
    pets.forEach(function (p, i) {
      var li = document.createElement("li");
      var on = !picked || picked.indexOf(String(i)) > -1;
      li.innerHTML = '<label class="pj-who"><span class="pj-who-icon" aria-hidden="true">' + (p.kind === "Cat" ? ICON.cat : ICON.dog) + '</span>' +
        '<span class="pj-who-text"><span class="pj-who-name"></span><span class="pj-who-breed"></span></span>' +
        '<input class="pj-who-check" type="checkbox" name="pc-who" value="' + i + '"' + (on ? " checked" : "") + "></label>";
      li.querySelector(".pj-who-name").textContent = p.name;
      li.querySelector(".pj-who-breed").textContent = p.breed;
      ul.appendChild(li);
    });
    petsEdit.hidden = true;
    petsView.hidden = false;
    save();
    refresh();
  }

  function showPetForm() {
    var pets = get(PETS, []);
    petList.innerHTML = "";
    (pets.length ? pets : [{}]).forEach(function (p, i) {
      var li = petBlock(i);
      petList.appendChild(li);
      fillPet(li, p);
    });
    petsView.hidden = true;
    petsEdit.hidden = false;
    refreshPets();
  }

  if (petForm) {
    petForm.addEventListener("input", refreshPets);
    petForm.addEventListener("change", function (e) {
      // "Mixed breed" fills in the breed, as on care.com
      if (e.target.name && e.target.name.indexOf("pet-mixed") === 0) {
        var breed = e.target.closest(".pj-pet").querySelector('[name^="pet-breed"]');
        if (e.target.checked) breed.value = "Mixed";
        else if (breed.value === "Mixed") breed.value = "";
      }
      refreshPets();
    });
    petForm.addEventListener("click", function (e) {
      if (e.target.closest("[data-add-pet]")) {
        var li = petBlock(petList.children.length);
        petList.appendChild(li);
        refreshPets();
        li.querySelector("input").focus();
      }
      var rm = e.target.closest("[data-remove-pet]");
      if (rm) {
        var pets = readPets();
        pets.splice(Array.prototype.indexOf.call(petList.children, rm.closest(".pj-pet")), 1);
        petList.innerHTML = "";
        pets.forEach(function (p, i) { var b = petBlock(i); petList.appendChild(b); fillPet(b, p); });
        refreshPets();
      }
    });
    petForm.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!petsOk()) return;
      put(PETS, readPets());
      delete draft.a["pc-who"];
      showPetList();
      document.querySelector("[data-pets-view] h2").focus();
    });
    document.querySelector("[data-edit-pets]").addEventListener("click", showPetForm);
  }

  //-------------------------------------------------------//
  // Building the job post, as care.com words it
  //-------------------------------------------------------//
  var ICON = {
    pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    dog: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11.25 16.25h1.5L12 17z"/><path d="M16 14v.5"/><path d="M4.42 11.247A13.152 13.152 0 0 0 4 14.556C4 18.728 7.582 21 12 21s8-2.272 8-6.444a11.702 11.702 0 0 0-.493-3.309"/><path d="M8 14v.5"/><path d="M8.5 8.5c-.384 1.05-1.083 2.028-2.344 2.5-1.931.722-3.576-.297-3.656-1-.113-.994 1.177-6.53 4-7 1.923-.321 3.651.845 3.651 2.235A7.497 7.497 0 0 1 14 5.277c0-1.39 1.844-2.598 3.767-2.277 2.823.47 4.113 6.006 4 7-.08.703-1.725 1.722-3.656 1-1.261-.472-1.855-1.45-2.239-2.5"/></svg>',
    cat: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5c.67 0 1.35.09 2 .26 1.78-2 5.03-2.84 6.42-2.26 1.4.58-.42 7-.42 7 .57 1.07 1 2.24 1 3.44C21 17.9 16.97 21 12 21s-9-3-9-7.56c0-1.25.5-2.4 1-3.44 0 0-1.89-6.42-.5-7 1.39-.58 4.72.23 6.5 2.23A9.04 9.04 0 0 1 12 5Z"/><path d="M8 14v.5"/><path d="M16 14v.5"/><path d="M11.25 16.25h1.5L12 17l-.75-.75Z"/></svg>'
  };

  function scheduleItems(a, p) {
    // p: prefix of the answers ("hk" or "paj")
    var items = [];
    if (a[p + "-start"]) items.push(["calendar", "Starts: " + longDate(a[p + "-start"]) + (has(a[p + "-flexible"]) ? " (flexible)" : "")]);
    if (a[p + "-end"]) items.push(["calendar", "Ends: " + longDate(a[p + "-end"])]);
    if (a[p + "-when"] === "One time") {
      var from = a[p + "-time-min"] || a[p + "-from"];
      var to = a[p + "-time-max"] || a[p + "-to"];
      items.push(["clock", "One time" + (from ? ", " + clock(from) + "–" + clock(to) : "")]);
    } else {
      items.push(["clock", "Recurring" + (a[p + "-often"] ? ", " + a[p + "-often"].toLowerCase() : "")]);
      var days = list(a[p + "-days"]);
      var when = has(a[p + "-specific"]) ? clock(a[p + "-hours-min"]) + "–" + clock(a[p + "-hours-max"]) : list(a[p + "-times"]).toLowerCase();
      if (days || when) items.push(["clock", [days, when].filter(Boolean).join(", ")]);
    }
    if (has(a[p + "-vary"]) || has(a[p + "-vary-days"])) items.push(["clock", "Schedule may vary"]);
    return items;
  }

  function checks(arr) { return (arr || []).map(function (x) { return ["check", x]; }); }
  function pay(lo, hi) { return ["pay", "$" + lo + "-" + hi + "/hr"]; }

  var BUILD = {
    hk: function (d) {
      var a = d.a;
      var who = d.role === "Housekeeper" ? "Housekeeper" : "House Cleaner";
      var home = [plural(+a["hk-bedrooms"] || 1, "bedroom", "bedrooms"), plural(+a["hk-bathrooms"] || 1, "bathroom", "bathrooms")].join(", ");
      var desc = place(a.zip) + " home needs a " + who.toLowerCase() + ". Ideal match will meet the requirements below." +
        (has(a["hk-cleaning"]) ? " " + list(a["hk-cleaning"]) : "");
      return {
        type: "housekeeping",
        title: "Looking For A Dependable " + who + " For Family Living In " + place(a.zip),
        description: desc,
        start: a["hk-start"],
        sections: [
          { h: "Job description", items: [["pin", where(a.zip)], ["home", home + (a["hk-sqft"] ? ", " + a["hk-sqft"] : "")]]
            .concat(has(a["hk-pets"]) ? [["paw", "We have pets"]] : []).concat(checks(a["hk-cleaning"])).concat(checks(a["hk-extras"])) },
          { h: "Job schedule", items: scheduleItems(a, "hk") },
          { h: "We’re looking for", items: [pay(a["hk-pay-min"], a["hk-pay-max"])].concat(checks(a["hk-prefs"])) }
        ]
      };
    },

    pc: function (d) {
      var a = d.a;
      var pets = get(PETS, []).filter(function (p, i) { return !has(a["pc-who"]) || a["pc-who"].indexOf(String(i)) > -1; });
      var kinds = pets.map(function (p) { return p.kind; });
      var dogs = kinds.filter(function (k) { return k === "Dog"; }).length;
      var cats = kinds.length - dogs;
      var animals = !cats ? plural(dogs, "Dog", "Dogs") : !dogs ? plural(cats, "Cat", "Cats") : plural(pets.length, "Pet", "Pets");
      var service = a["pc-service"] || "Pet sitting";
      var noun = { "Pet sitting": "Sitter", "Boarding": "Boarding Host", "Doggy daycare": "Doggy Daycare Host", "Dog walking": "Dog Walker" }[service];
      var sched = [["calendar", "Starts: " + longDate(a["pc-start"]) + " at " + clock(a["pc-start-time"])]];
      if (service === "Pet sitting" || service === "Boarding") sched.push(["calendar", "Ends: " + longDate(a["pc-end"]) + " at " + clock(a["pc-end-time"])]);
      if (service === "Doggy daycare") sched.push(["clock", clock(a["pc-start-time"]) + "–" + clock(a["pc-until"])]);
      if (service === "Doggy daycare" || service === "Dog walking") {
        sched.push(["clock", a["pc-repeat"] === "Repeat weekly" ? "Repeats weekly" + (has(a["pc-days"]) ? ", " + list(a["pc-days"]) : "") : "One time"]);
      }
      if (service === "Dog walking" && a["pc-length"]) sched.push(["clock", a["pc-length"]]);
      return {
        type: "pet-care",
        title: noun + " Needed For " + animals + " In " + place(a.zip),
        description: "We need a " + noun.toLowerCase() + " to take care of " + animals.toLowerCase() + " in " + place(a.zip) + ". Please see below for responsibilities, schedule and more.",
        start: a["pc-start"],
        sections: [
          { h: "Job description", items: [["pin", where(a.zip)], ["paw", service]]
            .concat(pets.map(function (p) { return ["paw", p.name + ": " + [p.kind, p.breed, p.age, p.size ? p.size + " lb" : "", p.gender].filter(Boolean).join(", ")]; }))
            .concat(checks(a["pc-services"])) },
          { h: "Job schedule", items: sched },
          { h: "We’re looking for", items: [pay(a["pc-pay-min"], a["pc-pay-max"])].concat(checks(a["pc-qualities"])) }
        ]
      };
    },

    paj: function (d) {
      var a = d.a;
      var s = d.service;
      var at = place(a.zip);
      var title, desc, what = [];
      if (s === "tutoring") {
        var subj = a["tu-subjects"] || [];
        title = "Looking For A " + (subj.length === 1 ? subj[0] + " " : "") + "Tutor In " + at + ".";
        desc = at + " family needs a part-time tutor for " + (list(subj) || "tutoring") + ".";
        what = checks(subj).concat(has(a["tu-distance"]) ? [["check", "Distance learning help"]] : []);
      } else if (s === "errands") {
        title = "Assistance Needed In " + at + ".";
        desc = "I need help with " + (list(a["ce-services"]) || "errands and odd jobs") + ". My ideal assistant will be available for the job schedule outlined below.";
        what = checks(a["ce-services"]);
      } else if (s === "pet-care") {
        var type = a["pt-type"] || "Sitter";
        var n = +a["pt-count"] || 1;
        var animal = a["pt-animal"] || "Pet";
        var duty = { Sitter: "pet sitting", Walker: "dog walking", Trainer: "pet training", Groomer: "pet grooming" }[type];
        title = type + " Needed For " + n + " " + animal + (n > 1 ? "s" : "") + " In " + at;
        desc = at + " family needs a part-time " + type.toLowerCase() + " for " + n + " " + animal.toLowerCase() + (n > 1 ? "s" : "") +
          ". Must love animals! Our ideal match will meet the requirements below. Your duties would include providing some " + duty + ".";
        what = [["paw", plural(n, animal, animal + "s")]].concat(checks(a["pt-services"]));
      } else {
        title = "Special Needs Caregiver Needed In " + at + ".";
        desc = at + " family needs a part-time special needs caregiver" + (has(a["sn-ages"]) ? " for " + list(a["sn-ages"]).toLowerCase() : "") + ".";
        what = checks(a["sn-ages"]).concat(checks(a["sn-conditions"])).concat(checks(a["sn-services"]));
      }
      return {
        type: SERVICE[s].type,
        title: title,
        description: desc,
        start: a["paj-start"],
        sections: [
          { h: "Job description", items: [["pin", where(a.zip)]].concat(what) },
          { h: "Job schedule", items: scheduleItems(a, "paj") },
          { h: "We’re looking for", items: [pay(a["paj-pay-min"], a["paj-pay-max"])].concat(checks(a["paj-ideal"]))
            .concat(has(a["paj-agencies"]) ? [["check", "Companies or agencies can apply"]] : []) }
        ]
      };
    }
  };

  // Where "Browse caregivers" goes for each care type
  function browseUrl(type, zip) {
    var v = { "child-care": "CHILD_CARE", "tutoring": "TUTORING" }[type];
    if (!v) return "find%20care/" + type + ".html";
    return "search/index.html?vertical=" + v + (zip ? "&zipcode=" + zip : "");
  }

  function publish() {
    var built = BUILD[FLOW](draft);
    var jobs = get(JOBS, []);
    var old = draft.edit && jobs.filter(function (j) { return j.id === draft.edit; })[0];
    var job = {
      id: old ? old.id : "job-" + Date.now().toString(36),
      flow: FLOW,
      role: draft.role,
      service: draft.service,
      type: built.type,
      title: old && old.titleEdited ? old.title : built.title,
      titleEdited: !!(old && old.titleEdited),
      description: old && old.descriptionEdited ? old.description : built.description,
      descriptionEdited: !!(old && old.descriptionEdited),
      start: built.start,
      zip: draft.a.zip,
      sections: built.sections,
      posted: old ? old.posted : new Date().toISOString(),
      status: old ? old.status : "open",
      answers: draft.a,
      edit: "jobs/" + steps()[0] + ".html?edit=",
      browse: browseUrl(built.type, draft.a.zip)
    };
    if (old) jobs[jobs.indexOf(old)] = job; else jobs.unshift(job);
    put(JOBS, jobs);
    return job.id;
  }

  //-------------------------------------------------------//
  // "Your job was posted!" / "Almost there!": finishing touches to the title and description
  //-------------------------------------------------------//
  var doneForm = document.querySelector("[data-done-form]");
  if (doneForm) {
    var jobs = get(JOBS, []);
    var job = jobs.filter(function (j) { return j.id === draft.posted; })[0];
    if (!job) { location.replace(postsUrl()); return; }
    var title = doneForm.querySelector('[name="job-title"]');
    var desc = doneForm.querySelector('[name="job-description"]');
    var saveBtn = doneForm.querySelector('button[type="submit"]');
    title.value = job.title;
    desc.value = job.description;
    var always = doneForm.hasAttribute("data-always");
    function changed() {
      var ok = title.value.trim() !== "" && desc.value.trim() !== "";
      saveBtn.disabled = !ok || (!always && title.value === job.title && desc.value === job.description);
    }
    doneForm.addEventListener("input", changed);
    changed();
    doneForm.addEventListener("submit", function (e) {
      e.preventDefault();
      if (saveBtn.disabled) return;
      if (title.value.trim() !== job.title) { job.title = title.value.trim(); job.titleEdited = true; }
      if (desc.value.trim() !== job.description) { job.description = desc.value.trim(); job.descriptionEdited = true; }
      put(JOBS, jobs);
      put(DRAFT, null);
      location.href = postsUrl("#posted");
    });
    document.querySelectorAll("[data-continue]").forEach(function (a) {
      a.addEventListener("click", function () { put(DRAFT, null); });
    });
  }

  //-------------------------------------------------------//
  // Start
  //-------------------------------------------------------//
  restore();
  showIfs();
  if (specificBtn) showSpecific(document.querySelector("[data-specific-flag]").checked);
  document.querySelectorAll("[data-dual]").forEach(function (b) { b.sync(); });
  document.querySelectorAll("[data-stepper]").forEach(syncStepper);
  document.querySelectorAll("[data-count-of]").forEach(function (o) { o.count(); });
  document.querySelectorAll("[data-zip]").forEach(showCity);
  if (petForm) { if (get(PETS, []).length) showPetList(); else showPetForm(); }
  // A link from "View more" extras that were picked before stays open
  if (document.querySelector("[data-more-item] input:checked")) {
    var more = document.querySelector("[data-more]");
    if (more) more.click();
  }
  refresh();
})();
