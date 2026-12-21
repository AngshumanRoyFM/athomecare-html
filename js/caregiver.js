/**
 * AtHomeCare: sign-up flow "I want a care job" (caregivers), the pages in get-started/caregiver/.
 *
 * - Steps follow care.com's /app/vhp/get-started → Find jobs:
 *   intro → job type → ZIP code → what you're open to and your rate (one page per job type) → "There are … opportunities"
 *   → email (+ 18 or older) → name and password → welcome → "Safety first" → safety screening plans.
 * - The plans page is ours: care.com only shows its pricing once you're signed in. Checkout isn't connected, so nothing is charged.
 * - <body data-page="location" data-root="../../"> says which step this is and where the site root is.
 * - Answers are kept in sessionStorage for this tab only. The password is never stored. Nothing is sent to a server yet.
 * - Next stays disabled until the step is answered. Opening a later page directly sends you back to the first step that still needs an answer.
 */
(function () {
  "use strict";

  var STORE = "athomecare-caregiver";
  var PAGE = document.body.getAttribute("data-page") || "index";
  var ROOT = document.body.getAttribute("data-root") || "../../";

  // Each job type's "open to / rate" page and wording. avg: the area's average posted rate care.com shows on that page.
  var TYPES = {
    "child-care": { prefs: "child-care", name: "child care", avg: 24, img: "hero-child.webp", jobs: "child-care-jobs.html" },
    "senior-care": { prefs: "rate", name: "adult and senior care", avg: 21, img: "hero-senior.webp", ill: "ill-senior-green.webp", jobs: "senior-care-jobs.html" },
    "housekeeping": { prefs: "rate", name: "housekeeping", avg: 26, img: "hero-housekeeping.webp", ill: "ill-housekeeping-green.webp", jobs: "housekeeping-jobs.html" },
    "pet-care": { prefs: "pet-care", name: "pet care", avg: 22, img: "hero-pet.webp", jobs: "pet-care-jobs.html" },
    "tutoring": { prefs: "rate", name: "tutoring", avg: 23, img: "hero-tutoring.webp", ill: "ill-tutoring-green.webp", jobs: "tutoring-jobs.html", max: 150 }
  };
  var PLANS = { screening: "Safety screening", plus: "Screening + Premium" };
  var AGES = { NEWBORN: "0–11 mos", TODDLER: "1–3 yrs", EARLY_SCHOOL: "4–5 yrs", ELEMENTARY_SCHOOL: "6–11 yrs", TEEN: "12+ yrs" };

  //-------------------------------------------------------//
  // Saved answers
  //-------------------------------------------------------//
  function load() {
    try { return JSON.parse(sessionStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
  }

  function store(data) {
    try { sessionStorage.setItem(STORE, JSON.stringify(data)); } catch (e) { /* private mode: answers just aren't kept */ }
  }

  // This page's answers replace what was saved for them; answers from other pages are kept.
  function save() {
    var data = load();
    var fields = document.querySelectorAll("[data-step-form] [name]");
    fields.forEach(function (f) { delete data[f.name]; });
    fields.forEach(function (f) {
      if (f.type === "password") return;
      if (f.type === "radio") { if (f.checked) data[f.name] = f.value; return; }
      if (f.type === "checkbox") {
        data[f.name] = data[f.name] || [];
        if (f.checked) data[f.name].push(f.value);
        return;
      }
      data[f.name] = f.value.trim();
    });
    Object.keys(data).forEach(function (k) { if (data[k] === "" || data[k].length === 0) delete data[k]; });
    store(data);
    return data;
  }

  function restore() {
    var data = load();
    Object.keys(data).forEach(function (name) {
      var val = data[name];
      document.querySelectorAll('[data-step-form] [name="' + name + '"]').forEach(function (f) {
        if (f.type === "radio") f.checked = f.value === val;
        else if (f.type === "checkbox") f.checked = Array.isArray(val) && val.indexOf(f.value) > -1;
        else f.value = val;
      });
    });
  }

  //-------------------------------------------------------//
  // The flow
  //-------------------------------------------------------//
  function type() { return TYPES[load()["cg-type"]] ? load()["cg-type"] : ""; }

  function steps(t) {
    return ["index", "job-type", "location", TYPES[t || "child-care"].prefs, "opportunities", "email", "create-account", "welcome", "safety-screening", "pricing"];
  }

  function urlFor(step) { return step === "start" ? "../index.html" : step + ".html"; }

  function neighbour(dir) {
    var list = steps(type());
    var i = list.indexOf(PAGE);
    if (i < 0) return "index";
    if (i + dir < 0) return "start";
    return list[Math.min(list.length - 1, i + dir)];
  }

  // The answer each step must have before later pages open
  function answered(step, d) {
    if (step === "job-type") return !!TYPES[d["cg-type"]];
    if (step === "location") return /^\d{5}$/.test(d["cg-zip"] || "");
    if (step === "pet-care") return !!(d["cg-pet-services"] && d["cg-pets"]);
    if (step === "email") return !!(d["cg-email"] && d["cg-adult"]);
    if (step === "create-account") return !!(d["cg-first"] && d["cg-last"]);
    return true;
  }

  function guard() {
    var d = load();
    var list = steps(type());
    var at = list.indexOf(PAGE);
    if (at < 0) { location.replace("job-type.html"); return false; } // another job type's page
    for (var i = 0; i < at; i++) {
      if (!answered(list[i], d)) { location.replace(urlFor(list[i])); return false; }
    }
    return true;
  }

  // City shown under a ZIP code, as care.com does ("Metairie, LA"). Only ranges we're sure of; anything else shows no city.
  function cityFor(zip) {
    var n = /^\d{5}$/.test(zip) ? +zip : 0;
    if (n >= 80201 && n <= 80299) return "Denver, CO";
    if ((n >= 80010 && n <= 80019) || (n >= 80040 && n <= 80047)) return "Aurora, CO";
    if (n >= 80301 && n <= 80310) return "Boulder, CO";
    if (n >= 80901 && n <= 80951) return "Colorado Springs, CO";
    return "";
  }

  //-------------------------------------------------------//
  // Checking a step
  //-------------------------------------------------------//
  function fieldOk(f) {
    var v = f.value.trim();
    if (f.hasAttribute("data-zip")) return /^\d{5}$/.test(v);
    if (f.type === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    if (f.minLength > 0 && v.length < f.minLength) return false;
    return !f.required || v !== "";
  }

  function stepOk(form) {
    var ok = true;
    var groups = {};
    form.querySelectorAll('input[type="radio"][required]').forEach(function (r) { groups[r.name] = groups[r.name] || r.checked; });
    Object.keys(groups).forEach(function (g) { if (!groups[g]) ok = false; });
    form.querySelectorAll("input.su-input").forEach(function (f) { if (!fieldOk(f)) ok = false; });
    form.querySelectorAll('input[type="checkbox"][required]').forEach(function (c) { if (!c.checked) ok = false; });
    form.querySelectorAll("[data-min]").forEach(function (list) {
      if (list.querySelectorAll("input:checked").length < +list.getAttribute("data-min")) ok = false;
    });
    return ok;
  }

  function refresh(form) {
    var submit = form.querySelector('[type="submit"]');
    if (submit) submit.disabled = !stepOk(form);
  }

  function showFieldError(f) {
    var err = document.getElementById(f.id + "-err");
    if (!err) return;
    var bad = f.value.trim() !== "" && !fieldOk(f);
    err.hidden = !bad;
    f.setAttribute("aria-invalid", bad ? "true" : "false");
  }

  function showCity(input) {
    var line = input.closest(".su-body").querySelector("[data-zip-city]");
    if (!line) return;
    line.textContent = cityFor(input.value);
    line.hidden = !line.textContent;
  }

  //-------------------------------------------------------//
  // Controls: counter, sliders, pets, password
  //-------------------------------------------------------//
  function syncStepper(box) {
    var input = box.querySelector("input");
    var v = +input.value || 0;
    box.querySelector('[data-step-by="-1"]').disabled = v <= +input.min;
    box.querySelector('[data-step-by="1"]').disabled = v >= +input.max;
    var unit = document.querySelector("[data-plural]");
    if (unit) unit.textContent = unit.getAttribute("data-plural").split("|")[v === 1 ? 0 : 1];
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

  function pct(input, v) { return ((v - input.min) / (input.max - input.min)) * 100 + "%"; }
  function dollars(input, v) { return "$" + v + (+v >= +input.max ? "+" : ""); }

  // One slider: "$15 / hr"
  document.querySelectorAll("[data-single]").forEach(function (box) {
    var input = box.querySelector("input");
    var out = box.parentNode.querySelector("[data-single-out]");
    box.sync = function () {
      box.style.setProperty("--lo", "0%");
      box.style.setProperty("--hi", pct(input, input.value));
      out.textContent = dollars(input, input.value);
      input.setAttribute("aria-valuetext", out.textContent + " an hour");
    };
    box.addEventListener("input", box.sync);
  });

  // Two sliders on one track: "$8–$18 / hr". The low end can't pass the high end.
  document.querySelectorAll("[data-dual]").forEach(function (box) {
    var lo = box.querySelector('[name$="-min"]');
    var hi = box.querySelector('[name$="-max"]');
    var out = box.parentNode.querySelector("[data-dual-out]");
    box.sync = function (e) {
      if (+lo.value > +hi.value - 1) {
        if (e && e.target === hi) hi.value = +lo.value + 1; else lo.value = +hi.value - 1;
      }
      box.style.setProperty("--lo", pct(lo, lo.value));
      box.style.setProperty("--hi", pct(lo, hi.value));
      out.textContent = "$" + lo.value + "–" + dollars(hi, hi.value);
      lo.setAttribute("aria-valuetext", "$" + lo.value + " an hour");
      hi.setAttribute("aria-valuetext", dollars(hi, hi.value) + " an hour");
    };
    box.addEventListener("input", box.sync);
  });

  // Pets: as on care.com, which pets only opens once a service is ticked
  function syncPets() {
    var any = document.querySelector('[name="cg-pet-services"]:checked');
    document.querySelectorAll("[data-needs-service]").forEach(function (c) {
      c.disabled = !any;
      if (!any) c.checked = false;
    });
    var group = document.querySelector("[data-pets]");
    if (group) group.classList.toggle("is-off", !any);
  }

  document.querySelectorAll("[data-reveal]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var input = document.getElementById(btn.getAttribute("data-reveal"));
      var show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.setAttribute("aria-pressed", show ? "true" : "false");
      btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
    });
  });

  //-------------------------------------------------------//
  // Filling in the job type, place and summary
  //-------------------------------------------------------//
  function render() {
    var d = load();
    var t = TYPES[type()] || TYPES["child-care"];
    var city = cityFor(d["cg-zip"] || "");
    var fills = {
      type: t.name,
      avg: "$" + t.avg,
      first: d["cg-first"] || "friend",
      plan: PLANS[d["cg-plan"]] || "",
      place: city ? "in " + city.split(",")[0] : d["cg-zip"] ? "near " + d["cg-zip"] : "near you"
    };
    document.querySelectorAll("[data-fill]").forEach(function (el) {
      var v = fills[el.getAttribute("data-fill")];
      if (v) el.textContent = v;
    });
    var title = document.querySelector(".su-title");
    if (title && PAGE !== "welcome") document.title = title.textContent + " · AtHomeCare";

    var avgImg = document.querySelector("[data-avg-img]");
    if (avgImg && t.ill) avgImg.src = ROOT + "images/" + t.ill;
    var oppsImg = document.querySelector("[data-opps-img]");
    if (oppsImg) oppsImg.src = ROOT + "images/" + t.img;
    document.querySelectorAll("[data-jobs-link]").forEach(function (a) { a.href = ROOT + "find-jobs/" + t.jobs; });

    var summary = document.querySelector("[data-summary]");
    if (summary) {
      var rows = [["Job type", t.name.charAt(0).toUpperCase() + t.name.slice(1)], ["Where", city || d["cg-zip"]]];
      if (d["cg-children"]) rows.push(["Children", d["cg-children"] + (+d["cg-children"] === 1 ? " child" : " children")]);
      if (d["cg-ages"]) rows.push(["Ages", d["cg-ages"].map(function (a) { return AGES[a]; }).join(", ")]);
      if (d["cg-pet-services"]) rows.push(["Services", d["cg-pet-services"].join(", ")]);
      if (d["cg-pets"]) rows.push(["Pets", d["cg-pets"].join(", ")]);
      if (d["cg-rate"]) rows.push(["Your rate", "$" + d["cg-rate"] + "/hr"]);
      if (d["cg-rate-min"]) rows.push(["Your rate", "$" + d["cg-rate-min"] + "–$" + d["cg-rate-max"] + "/hr"]);
      rows.filter(function (r) { return r[1]; }).forEach(function (r) {
        var dt = document.createElement("dt");
        var dd = document.createElement("dd");
        dt.textContent = r[0];
        dd.textContent = r[1];
        summary.appendChild(dt);
        summary.appendChild(dd);
      });
    }

    var list = steps(type());
    var at = Math.max(0, list.indexOf(PAGE));
    var bar = document.querySelector("[data-progress]");
    if (bar) {
      var p = Math.max(4, Math.round((at / (list.length - 1)) * 100));
      bar.style.width = p + "%";
      bar.parentNode.setAttribute("aria-valuenow", p);
      bar.parentNode.hidden = PAGE === "welcome";
    }
  }

  //-------------------------------------------------------//
  // Wiring: answers, Next, Back
  //-------------------------------------------------------//
  if (!guard()) return;

  document.querySelectorAll("[data-step-form]").forEach(function (form) {
    form.addEventListener("input", function (e) {
      if (e.target.getAttribute && e.target.getAttribute("aria-invalid") === "true") showFieldError(e.target);
      if (e.target.hasAttribute && e.target.hasAttribute("data-zip")) showCity(e.target);
      refresh(form);
    });
    form.addEventListener("change", function (e) {
      if (e.target.name === "cg-pet-services") syncPets();
      save();
      refresh(form);
      // Job type: picking a card goes straight on, as care.com's cards do
      if (e.target.name === "cg-type") location.href = urlFor(neighbour(1));
    });
    form.addEventListener("focusout", function (e) {
      if (e.target.classList && e.target.classList.contains("su-input")) showFieldError(e.target);
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!stepOk(form)) return;
      save();
      // The last step: no checkout yet, so say which plan was picked instead of taking a payment
      if (PAGE === "pricing") {
        var picked = document.querySelector("[data-picked]");
        picked.querySelector('[data-fill="plan"]').textContent = PLANS[load()["cg-plan"]];
        picked.hidden = false;
        picked.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      location.href = urlFor(neighbour(1));
    });
  });

  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-back]")) location.href = urlFor(neighbour(-1));
  });

  // Tutoring rates go up to $150, as on care.com (set before the saved rate is put back, so it isn't cut to $50)
  var top = (TYPES[type()] || {}).max;
  if (top) {
    document.querySelectorAll("[data-dual] input, [data-single] input").forEach(function (i) { i.max = top; });
    document.querySelectorAll("[data-scale-max]").forEach(function (s) { s.textContent = "$" + top + "+"; });
  }
  restore();
  render();
  document.querySelectorAll("[data-single], [data-dual]").forEach(function (b) { b.sync(); });
  document.querySelectorAll("[data-stepper]").forEach(syncStepper);
  document.querySelectorAll("[data-zip]").forEach(showCity);
  syncPets();
  document.querySelectorAll("[data-step-form]").forEach(refresh);
  // Sliders and the counter already hold an answer: keep it even if Next is pressed without touching them
  if (document.querySelector("[data-single], [data-dual], [data-stepper]")) save();
})();
