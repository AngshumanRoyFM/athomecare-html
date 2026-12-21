/**
 * AtHomeCare: sign-up flow ("I need a caregiver"), the pages in get-started/.
 *
 * - One page per step: get-started/index.html, care-type.html, {care type}/{step}.html, account/*.html.
 *   <body data-page="housekeeping/size" data-root="../../"> says which step this is and where the site root is.
 * - Answers are kept in sessionStorage for this tab only, so they carry from page to page. The password is never stored.
 * - Next stays disabled until the step is answered, then goes to the next page. Nothing is sent to a server yet.
 * - Opening a later page directly sends you back to the first step that still needs an answer.
 * - Posting another job from My jobs (jobs/index.html links here with ?post=new&role=Housekeeper, Edit with ?post=edit&job=id):
 *   only that care type's job questions, starting and ending at My jobs. See "Posting a job from My jobs" below.
 */
(function () {
  "use strict";

  //-------------------------------------------------------//
  // The flow: questions per care type, then the shared ending
  //-------------------------------------------------------//
  var FLOWS = {
    "child-care": ["location", "when", "kind", "children"],
    "senior-care": ["setting", "help", "location"],
    "adult-care": ["help", "location"],
    "housekeeping": ["cleaning", "size", "rooms", "location"],
    "pet-care": ["when", "pets", "service", "location"],
    "tutoring": ["level", "when", "subjects", "location", "format"]
  };
  // After the account: an optional phone number (not for child care, housekeeping, pet care or tutoring, as on care.com), the job post, then plans and the welcome page
  var ENDING = ["matching", "email", "account", "phone"];
  // Each care type has its own job questions (as care.com does)
  var JOB = {
    // care.com's /app/job/cc: intro, when-do-you-need-care, pay, help-type, ideal-qualities, job-description
    "child-care": ["job", "when-do-you-need-care", "pay", "help-type", "ideal-qualities", "job-description"],
    // care.com's /app/job/hk/day-one: intro, schedule-recurring, details, pay, last-step
    "housekeeping": ["day-one", "schedule-recurring", "details", "pay", "last-step"],
    // care.com's /app/job/pc/day-one: day-one (when, and which days if recurring), pay
    "pet-care": ["day-one", "pay"],
    // care.com's /app/job/tu/day-one: intro, when-do-you-need-care, pay, goals, last-step
    "tutoring": ["day-one", "schedule", "pay", "goals", "last-step"]
  };
  var CLOSING = ["plans", "done"];
  var NO_PHONE = { "child-care": true, "housekeeping": true, "pet-care": true, "tutoring": true };
  var PREFIX = { "child-care": "cc", "senior-care": "sc", "adult-care": "ac", "housekeeping": "hk", "pet-care": "pc", "tutoring": "tu" };
  var NOUN = {
    "child-care": "caregivers", "senior-care": "senior caregivers", "adult-care": "caregivers",
    "housekeeping": "housekeepers", "pet-care": "pet caregivers", "tutoring": "tutors"
  };
  var NOUN_ONE = {
    "child-care": "caregiver", "senior-care": "senior caregiver", "adult-care": "caregiver",
    "housekeeping": "housekeeper", "pet-care": "pet caregiver", "tutoring": "tutor"
  };
  // The answers each job post keeps (cleared for a new post, put back for Edit). The sign-up questions before them are not.
  var JOB_KEYS = {
    "child-care": ["cc-type", "cc-start", "cc-end", "cc-flexible", "cc-days", "cc-times", "cc-specific", "cc-hours-min", "cc-hours-max",
      "cc-time-min", "cc-time-max", "cc-vary", "cc-vary-days", "cc-pay-min", "cc-pay-max", "cc-help", "cc-qualities", "cc-notes"],
    "housekeeping": ["hk-start", "hk-often", "hk-flexible", "hk-supplies", "hk-extras", "hk-pay-min", "hk-pay-max", "hk-notes"],
    "pet-care": ["pc-type", "pc-start", "pc-end", "pc-flexible", "pc-days", "pc-times", "pc-specific", "pc-hours-min", "pc-hours-max",
      "pc-time-min", "pc-time-max", "pc-vary", "pc-vary-days", "pc-pay-min", "pc-pay-max"],
    "tutoring": ["tu-type", "tu-start", "tu-flexible", "tu-days", "tu-times", "tu-time-min", "tu-time-max", "tu-pay-min", "tu-pay-max", "tu-goals", "tu-notes"]
  };
  // Job intros ("Let's post your housekeeping job"): skipped when editing a job
  var INTRO = { "child-care": "job", "housekeeping": "day-one", "tutoring": "day-one" };
  var STORE = "athomecare-signup";
  var MAX_KIDS = 6;

  var PAGE = document.body.getAttribute("data-page") || "start";
  var ROOT = document.body.getAttribute("data-root") || "../";
  var ENDING_FILES = { matching: "matching", email: "email", account: "create-account", phone: "phone", plans: "plans", done: "welcome" };
  var section = document.querySelector("[data-step]");
  var bar = document.querySelector("[data-progress]");
  var progress = bar && bar.parentNode;
  var counter = document.querySelector("[data-step-count]");
  var STEP_COUNT = { "pet-care": true, "tutoring": true };

  //-------------------------------------------------------//
  // Saved answers
  //-------------------------------------------------------//
  function load() {
    try { return JSON.parse(sessionStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
  }

  // This page's answers replace what was saved for them; answers from other pages are kept.
  function save() {
    var data = load();
    var fields = document.querySelectorAll("[data-step-form] [name]");
    fields.forEach(function (f) { delete data[f.name]; });
    fields.forEach(function (f) {
      if (f.type === "password") return;
      if (f.type === "radio") { if (f.checked) data[f.name] = f.value; return; }
      if (f.type === "checkbox" || f.name === "cc-child") {
        data[f.name] = data[f.name] || [];
        if (f.type !== "checkbox" || f.checked) data[f.name].push(f.type === "checkbox" ? f.value : f.value.trim());
        return;
      }
      data[f.name] = f.value.trim();
    });
    Object.keys(data).forEach(function (k) { if (data[k] === "" || data[k].length === 0) delete data[k]; });
    store(data);
    return data;
  }

  function store(data) {
    try { sessionStorage.setItem(STORE, JSON.stringify(data)); } catch (e) { /* private mode: answers just aren't kept */ }
  }

  function restore() {
    var data = load();
    var kids = data["cc-child"] || [];
    for (var k = 1; k < kids.length && k < MAX_KIDS; k++) addKid();
    var kidInputs = document.querySelectorAll('[name="cc-child"]');
    kids.forEach(function (v, i) { if (kidInputs[i]) kidInputs[i].value = v; });

    Object.keys(data).forEach(function (name) {
      if (name === "cc-child") return;
      var val = data[name];
      document.querySelectorAll('[data-step-form] [name="' + name + '"]').forEach(function (f) {
        if (f.type === "radio") f.checked = f.value === val;
        else if (f.type === "checkbox") f.checked = Array.isArray(val) && val.indexOf(f.value) > -1;
        else f.value = val;
      });
    });
  }

  function answer(name) { return load()[name] || ""; }

  //-------------------------------------------------------//
  // Which steps apply, in order
  //-------------------------------------------------------//
  function vertical() { return answer("care-type"); }

  function path(v) {
    if (posting(v)) return postPath(v);
    var list = ["start", "care-type"];
    if (!v) return list;
    FLOWS[v].forEach(function (s) {
      // Senior living communities skip the in-home help question
      if (v === "senior-care" && s === "help" && answer("sc-setting") && answer("sc-setting") !== "IN_HOME") return;
      list.push(v + "/" + s);
    });
    ENDING.concat(JOB[v] || [], CLOSING).forEach(function (s) {
      // These go straight from the account to the job post, as on care.com
      if (NO_PHONE[v] && s === "phone") return;
      list.push(v + "/" + s);
    });
    return list;
  }

  // Step id -> its page, e.g. "housekeeping/size" -> get-started/housekeeping/size.html
  function urlFor(id) {
    var last = id.split("/").pop();
    var base = ROOT + "get-started/";
    if (id === "start") return base + "index.html";
    // Posting from My jobs: Back from the first question, and where "Post my job" ends up
    if (id === "jobs") return ROOT + "jobs/" + (post() && post().edit ? "posts.html" : "index.html");
    if (id === "posted") return ROOT + "jobs/posts.html";
    if (ENDING_FILES[last]) return base + "account/" + ENDING_FILES[last] + ".html";
    return base + id + ".html";
  }

  // Has this (earlier) step been answered? Checked against the saved answers, since its page isn't open.
  var NEEDS = {
    "care-type": "care-type", "email": "email", "account": "first-name",
    "child-care/location": "cc-zip", "child-care/when": "cc-when", "child-care/kind": "cc-kind",
    "senior-care/setting": "sc-setting", "senior-care/help": "sc-help", "senior-care/location": "sc-zip",
    "adult-care/help": "ac-help", "adult-care/location": "ac-zip",
    "housekeeping/cleaning": "hk-cleaning", "housekeeping/size": "hk-size", "housekeeping/location": "hk-zip",
    "pet-care/when": "pc-when", "pet-care/service": "pc-service", "pet-care/location": "pc-zip",
    "tutoring/level": "tu-level", "tutoring/when": "tu-when", "tutoring/subjects": "tu-subjects",
    "tutoring/location": "tu-zip", "tutoring/format": "tu-format",
    "housekeeping/schedule-recurring": "hk-start", "housekeeping/details": "hk-supplies", "housekeeping/pay": "hk-pay-min",
    "child-care/when-do-you-need-care": "cc-start", "child-care/pay": "cc-pay-min", "child-care/help-type": "cc-help",
    "pet-care/day-one": "pc-start", "pet-care/pay": "pc-pay-min",
    "tutoring/schedule": "tu-start", "tutoring/pay": "tu-pay-min", "tutoring/goals": "tu-goals"
  };

  function answered(id, data) {
    if (id === "child-care/children") return (data["cc-child"] || []).length > 0 || (data["cc-expecting"] || []).length > 0;
    if (id === "pet-care/pets") return (+data["pc-dogs"] || 0) + (+data["pc-cats"] || 0) + (+data["pc-other"] || 0) > 0;
    var key = NEEDS[id] || NEEDS[id.split("/").pop()];
    return !key || !!data[key];
  }

  //-------------------------------------------------------//
  // Validation
  //-------------------------------------------------------//
  var MONTH = /^(0[1-9]|1[0-2])\/(\d{4})$/;

  function monthOk(v) {
    var m = MONTH.exec(v);
    if (!m) return false;
    var now = new Date();
    var y = +m[2];
    var mo = +m[1];
    if (y < now.getFullYear() - 25) return false;
    return y < now.getFullYear() || (y === now.getFullYear() && mo <= now.getMonth() + 1);
  }

  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }

  function fieldOk(f) {
    var v = f.value.trim();
    if (f.hasAttribute("data-zip")) return /^\d{5}$/.test(v);
    if (f.hasAttribute("data-month")) return v === "" || monthOk(v);
    if (f.hasAttribute("data-phone")) return v.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "").length === 10;
    if (f.hasAttribute("data-date")) return v !== "" && v >= today();
    if (f.hasAttribute("data-date-after")) {
      var from = document.getElementById(f.getAttribute("data-date-after"));
      return v === "" || v >= (from.value || today());
    }
    if (f.type === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    if (f.type === "password") return v.length >= 8;
    if (f.required) return v !== "";
    return true;
  }

  function stepOk(section) {
    var form = section.querySelector("[data-step-form]");
    if (!form) return true;
    var ok = true;

    // Single choice: one radio per group
    var groups = {};
    form.querySelectorAll('input[type="radio"]').forEach(function (r) { groups[r.name] = groups[r.name] || r.checked; });
    Object.keys(groups).forEach(function (g) { if (!groups[g]) ok = false; });

    // Multiple choice lists need at least one tick
    form.querySelectorAll("[data-min]").forEach(function (list) {
      var none = !list.querySelector("input:checked");
      if (none) ok = false;
      // e.g. "Please select the type of service needed", once someone has unticked everything
      var err = list.parentNode.querySelector("[data-min-error]");
      if (err) err.hidden = !none || !list.hasAttribute("data-touched");
    });

    // Text fields, and boxes that must be ticked (e.g. agreeing to texts)
    form.querySelectorAll("input.su-input").forEach(function (f) { if (!fieldOk(f)) ok = false; });
    form.querySelectorAll('input[type="checkbox"][required]').forEach(function (c) { if (!c.checked) ok = false; });

    // Children: at least one birth month, or "I'm expecting"
    var kids = form.querySelectorAll("[data-month]");
    if (kids.length) {
      var filled = Array.prototype.some.call(kids, function (k) { return k.value.trim() !== ""; });
      var expecting = form.querySelector('[name="cc-expecting"]');
      if (!filled && !(expecting && expecting.checked)) ok = false;
    }

    // Counters that must add up to at least one (pets)
    form.querySelectorAll("[data-min-total]").forEach(function (list) {
      var total = 0;
      list.querySelectorAll("input, select").forEach(function (i) { total += +i.value || 0; });
      var err = form.querySelector("[data-total-error]");
      if (err) err.hidden = total >= +list.getAttribute("data-min-total") || !list.hasAttribute("data-touched");
      if (total < +list.getAttribute("data-min-total")) ok = false;
    });

    return ok;
  }

  function refresh(section) {
    var btn = section.querySelector('button[type="submit"]');
    if (btn) btn.disabled = !stepOk(section);
  }

  function showFieldError(f) {
    var err = f.getAttribute("aria-describedby") && document.getElementById(f.getAttribute("aria-describedby").split(" ")[0]);
    var bad = f.value.trim() !== "" && !fieldOk(f);
    f.setAttribute("aria-invalid", bad ? "true" : "false");
    if (err && err.classList.contains("su-error")) err.hidden = !bad;
  }

  //-------------------------------------------------------//
  // Showing a step
  //-------------------------------------------------------//
  // City shown under a ZIP code, as care.com does. Only ranges we're sure of; anything else shows no city.
  function cityFor(zip) {
    var n = /^\d{5}$/.test(zip) ? +zip : 0;
    if (n >= 80201 && n <= 80299) return "Denver, CO";
    if ((n >= 80010 && n <= 80019) || (n >= 80040 && n <= 80047)) return "Aurora, CO";
    if (n >= 80301 && n <= 80310) return "Boulder, CO";
    if (n >= 80901 && n <= 80951) return "Colorado Springs, CO";
    return "";
  }

  function showCity(input) {
    var line = input.closest(".su-body").querySelector("[data-zip-city]");
    if (!line) return;
    line.textContent = cityFor(input.value);
    line.hidden = !line.textContent;
  }

  // "2026-12-18" -> "Fri, Dec 18", plus "(flexible)"
  function startText(iso, flexible) {
    if (!iso) return "Not set";
    var p = iso.split("-");
    var text = new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    return text + (flexible && flexible.length ? " (flexible)" : "");
  }

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // Half-hours from midnight -> "9:00 AM" (48 is midnight at the end of the day)
  function clock(n) {
    var h = Math.floor(n / 2) % 24;
    return ((h + 11) % 12 + 1) + ":" + (n % 2 ? "30" : "00") + " " + (h < 12 ? "AM" : "PM");
  }

  function money(lo, hi, top) { return "$" + lo + "–$" + hi + (top ? "+" : "") + " an hour"; }

  // What the welcome page lists about the posted job, or null if this care type has no job post (yet)
  function jobFacts(v, d) {
    if (!JOB[v]) return null;
    // Posted once its first real question is answered (tutoring's day-one page is only an intro)
    var first = JOB[v].filter(function (s) { return NEEDS[v + "/" + s]; })[0];
    if (!answered(v + "/" + first, d)) return null;
    var list = (d[PREFIX[v] + "-extras"] || []);
    if (v === "housekeeping") return [
      ["How often", d["hk-often"] || "Not set"],
      ["Starts", startText(d["hk-start"], d["hk-flexible"])],
      ["Pay", d["hk-pay-min"] ? money(d["hk-pay-min"], d["hk-pay-max"]) : "Not set"],
      ["Extras", list.join(", ") || "None"]
    ];
    if (v === "tutoring") {
      var one = d["tu-type"] === "One time";
      var times = one ? clock(+d["tu-time-min"]) + "–" + clock(+d["tu-time-max"])
        : [(d["tu-days"] || []).join(", "), (d["tu-times"] || []).join(", ")].filter(Boolean).join(" · ") || "Flexible";
      return [
        ["Schedule", one ? "One time" : "Recurring"],
        ["Starts", startText(d["tu-start"], !one && d["tu-flexible"])],
        [one ? "Time" : "Days and times", times],
        ["Subjects", (d["tu-subjects"] || []).join(", ")],
        ["Goals", (d["tu-goals"] || []).join(", ") || "Not set"],
        ["Pay", d["tu-pay-min"] ? money(d["tu-pay-min"], d["tu-pay-max"], +d["tu-pay-max"] >= 75) : "Not set"]
      ].filter(function (f) { return f[1]; });
    }
    // Child care and pet care: the same schedule page (Recurring / One time), with their own prefix
    var k = PREFIX[v] + "-", top = v === "child-care" ? 60 : 50;
    var once = d[k + "type"] === "One time";
    var when = once ? clock(+d[k + "time-min"]) + "–" + clock(+d[k + "time-max"])
      : [(d[k + "days"] || []).join(", "), d[k + "specific"] ? clock(+d[k + "hours-min"]) + "–" + clock(+d[k + "hours-max"]) : (d[k + "times"] || []).join(", ")]
        .filter(Boolean).join(" · ") || "Flexible";
    var facts = [
      ["Schedule", once ? "One time" : "Recurring"],
      ["Dates", startText(d[k + "start"], !once && d[k + "flexible"]) + (d[k + "end"] ? " to " + startText(d[k + "end"]) : "")],
      [once ? "Time" : "Days and times", when + ((once ? d[k + "vary"] : d[k + "vary-days"]) ? " (may vary)" : "")],
      ["Pay", d[k + "pay-min"] ? money(d[k + "pay-min"], d[k + "pay-max"], +d[k + "pay-max"] >= top) : "Not set"]
    ];
    if (v === "child-care") facts.push(
      ["Help with", (d["cc-help"] || []).join(", ") || "Not set"],
      ["Qualities", (d["cc-qualities"] || []).join(", ") || "Any"]
    );
    return facts;
  }

  function fill(v) {
    var data = load();
    var zip = data[(PREFIX[v] || "") + "-zip"] || "";
    var city = cityFor(zip);
    var values = {
      noun: NOUN[v] || "caregivers", "noun-one": NOUN_ONE[v] || "caregiver", zip: zip || "you", first: data["first-name"] || "friend",
      place: city ? "in " + city : zip ? "near " + zip : "near you",
      count: zip ? 120 + (+zip % 90) : 150 // placeholder: how many are "near you"
    };
    values["noun-cap"] = cap(values.noun);
    values["noun-one-cap"] = cap(values["noun-one"]);
    var facts = jobFacts(v, data);
    document.querySelectorAll("[data-job]").forEach(function (el) { el.hidden = !facts; });
    document.querySelectorAll("[data-no-job]").forEach(function (el) { el.hidden = !!facts; });
    var dl = document.querySelector("[data-job-facts]");
    if (dl && facts) {
      dl.textContent = "";
      facts.forEach(function (f) {
        var row = document.createElement("div");
        row.appendChild(document.createElement("dt")).textContent = f[0];
        row.appendChild(document.createElement("dd")).textContent = f[1];
        dl.appendChild(row);
      });
    }
    // Wording for some care types only, e.g. data-only="housekeeping pet-care" ("Looking for housekeepers in…")
    function listed(el, attr) { return el.getAttribute(attr).split(" ").indexOf(v) > -1; }
    document.querySelectorAll("[data-only]").forEach(function (el) { el.hidden = !listed(el, "data-only"); });
    document.querySelectorAll("[data-except]").forEach(function (el) { el.hidden = listed(el, "data-except"); });
    document.querySelectorAll("[data-zip]").forEach(showCity);
    document.querySelectorAll("[data-fill]").forEach(function (el) {
      var key = el.getAttribute("data-fill");
      if (values[key] !== undefined) el.textContent = values[key];
    });
    document.querySelectorAll("[data-fill-href]").forEach(function (a) {
      a.setAttribute("href", browseUrl(v, data));
    });
  }

  // "Browse tutors" (welcome page) opens search/index.html for the care types it has, with the job's
  // ZIP code, first subject and pay range, as care.com's link does (?vertical=TUTORING&zipcode=…&subjects=ART&minPayRate=…).
  // Care types search doesn't have yet (housekeeping, pet care) keep their "find care" page.
  var SEARCH_VERTICAL = { "child-care": "CHILD_CARE", "adult-care": "ADULT_CARE", "senior-care": "SENIOR_CARE", "tutoring": "TUTORING" };
  // Sign-up's subject names -> search's (care.com's) subject codes
  var SUBJECT_CODE = {
    "art": "ART", "business": "BUSINESS", "computers": "TECHNOLOGY", "dance": "DANCE", "english": "ENGLISH",
    "foreign language": "FOREIGN_LANGUAGE", "math": "MATH", "music & drama": "MUSIC_DRAMA", "musical instruments": "MUSICAL_INSTRUMENTS",
    "science": "SCIENCE", "special education": "SPECIAL_EDUCATION", "sports & fitness": "SPORTS_FITNESS", "test prep": "TEST_PREP"
  };

  function browseUrl(v, d) {
    if (!SEARCH_VERTICAL[v]) return ROOT + "find%20care/" + (v || "child-care") + ".html";
    var q = ["vertical=" + SEARCH_VERTICAL[v]];
    var zip = d[PREFIX[v] + "-zip"];
    if (zip) q.push("zipcode=" + zip);
    if (v === "tutoring") {
      var code = (d["tu-subjects"] || []).map(function (s) { return SUBJECT_CODE[s.toLowerCase()]; }).filter(Boolean)[0];
      if (code) q.push("subjects=" + code);
      // The pay step tops out at "$75+": leave the search's upper end open (its top is $150+)
      if (d["tu-pay-min"]) q.push("minPayRate=" + d["tu-pay-min"], "maxPayRate=" + (+d["tu-pay-max"] >= 75 ? 150 : d["tu-pay-max"]));
    }
    return ROOT + "search/index.html?" + q.join("&");
  }

  //-------------------------------------------------------//
  // My jobs (jobs/posts.html, care.com's /app/job/posts)
  //-------------------------------------------------------//
  // Posting a job (the last job question) adds it to the jobs list for this tab. During sign-up, posting again
  // (after Back) replaces that care type's open job; from My jobs, a new post is a new job and Edit replaces its job.
  // Links are kept from the site root, since jobs/ sits elsewhere.
  var JOBS_STORE = "athomecare-jobs";

  function fromRoot(url) { return url.indexOf(ROOT) === 0 ? url.slice(ROOT.length) : url; }

  function loadJobs() {
    try { return JSON.parse(sessionStorage.getItem(JOBS_STORE)) || []; } catch (e) { return []; }
  }

  function firstQuestion(v) { return JOB[v].filter(function (s) { return s !== INTRO[v]; })[0]; }

  function postJob(v) {
    var d = load();
    var facts = jobFacts(v, d);
    if (!facts) return;
    var p = posting(v) ? post() : null;
    var jobs = loadJobs();
    var old = jobs.filter(function (j) {
      return p ? j.id === p.edit : j.type === v && j.status === "open";
    })[0];
    var role = (p && p.role) || (old && old.role) || cap(NOUN_ONE[v]);
    var zip = d[PREFIX[v] + "-zip"] || "";
    var city = cityFor(zip);
    var answers = {};
    JOB_KEYS[v].forEach(function (k) { if (d[k] !== undefined) answers[k] = d[k]; });
    var job = {
      id: old ? old.id : v + "-" + Date.now(),
      type: v,
      role: role,
      title: role + " needed " + (city ? "in " + city : zip ? "near " + zip : "near you"),
      noun: NOUN[v],
      posted: old ? old.posted : today(),
      status: "open",
      facts: facts,
      notes: d[PREFIX[v] + "-notes"] || "",
      answers: answers,
      edit: fromRoot(urlFor(v + "/" + firstQuestion(v))),
      browse: fromRoot(browseUrl(v, d))
    };
    var at = jobs.indexOf(old);
    if (at > -1) jobs[at] = job; else jobs.unshift(job);
    try { sessionStorage.setItem(JOBS_STORE, JSON.stringify(jobs)); } catch (e) { /* private mode: the list just isn't kept */ }
  }

  //-------------------------------------------------------//
  // Posting a job from My jobs (care.com's /app/job -> /app/job/hk/details …)
  //-------------------------------------------------------//
  // { type: "housekeeping", role: "Housekeeper", from: the care type signed up for, edit: job id or absent }
  var POST_STORE = "athomecare-post";

  function post() {
    try { return JSON.parse(sessionStorage.getItem(POST_STORE)); } catch (e) { return null; }
  }

  function setPost(p) {
    try {
      if (p) sessionStorage.setItem(POST_STORE, JSON.stringify(p)); else sessionStorage.removeItem(POST_STORE);
    } catch (e) { /* private mode */ }
  }

  // Is this page one of the job questions of the job being posted from My jobs?
  function posting(v) {
    var p = post();
    return !!(p && p.type === v && JOB[v] && JOB[v].some(function (s) { return PAGE === v + "/" + s; }));
  }

  // My jobs -> the job questions (no intro when editing) -> My jobs
  function postPath(v) {
    var steps = JOB[v].filter(function (s) { return !post().edit || s !== INTRO[v]; });
    return ["jobs"].concat(steps.map(function (s) { return v + "/" + s; }), ["posted"]);
  }

  // Opened from My jobs (?post=new&role=… or ?post=edit&job=…): a fresh job, or the job's own answers back
  function startPost(params) {
    var v = PAGE.split("/")[0];
    if (!JOB[v]) return;
    var d = load();
    var before = post();
    var p = { type: v, role: params.get("role") || cap(NOUN_ONE[v]), from: (before && before.from) || d["care-type"] || v };
    JOB_KEYS[v].forEach(function (k) { delete d[k]; });
    if (params.get("post") === "edit") {
      var job = loadJobs().filter(function (j) { return j.id === params.get("job"); })[0];
      if (job) {
        p.edit = job.id;
        p.role = job.role || p.role;
        Object.keys(job.answers || {}).forEach(function (k) { d[k] = job.answers[k]; });
      }
    }
    // Signed up for another care type: use the ZIP code already given
    if (!d[PREFIX[v] + "-zip"]) {
      var zipKey = Object.keys(d).filter(function (k) { return /-zip$/.test(k) && d[k]; })[0];
      if (zipKey) d[PREFIX[v] + "-zip"] = d[zipKey];
    }
    store(d);
    setPost(p);
  }

  // The id of this page's step in the flow: care-type pages are "housekeeping/size",
  // the shared ending is "housekeeping/email" for whichever care type was chosen.
  function currentId(v) {
    return ENDING_FILES[PAGE] ? v + "/" + PAGE : PAGE;
  }

  function render() {
    var data = load();
    var folder = PAGE.indexOf("/") > -1 ? PAGE.split("/")[0] : "";

    // Opened a care type's page directly (or from an old link): that becomes the chosen care type
    if (folder && FLOWS[folder] && data["care-type"] !== folder) {
      data["care-type"] = folder;
      store(data);
    }

    var v = vertical();
    // Left a job post half way (e.g. went back to sign-up): forget it
    if (post() && !posting(v)) setPost(null);
    var id = currentId(v);
    var list = path(v);
    // Not part of this flow (e.g. senior care's help page after choosing a community): back to its first question
    if (list.indexOf(id) < 0) { location.replace(urlFor(v ? list[2] : "care-type")); return; }

    // Don't skip ahead: go to the first earlier step that still needs an answer
    for (var i = 0; i < list.indexOf(id); i++) {
      if (!answered(list[i], data)) { location.replace(urlFor(list[i])); return; }
    }

    fill(v);
    refresh(section);

    // Posting from My jobs: no "Account created!", and Close goes back to My jobs
    if (posting(v)) {
      var editing = !!post().edit;
      document.querySelectorAll("[data-signup-only]").forEach(function (el) { el.hidden = true; });
      document.querySelectorAll(".su-close").forEach(function (a) { a.setAttribute("href", ROOT + "jobs/posts.html"); });
      var h1 = document.querySelector(".su-main h1");
      if (h1) h1.textContent = editing ? "Edit your job" : "Post a job";
      var submit = section.querySelector('[data-step-form] button[type="submit"]');
      if (editing && submit && list.indexOf(id) === list.length - 2) submit.textContent = "Save changes";
    }

    // Before a care type is chosen, measure against the child-care path so the bar doesn't jump to the end
    var full = v ? list : path("child-care");
    var pct = Math.max(4, Math.round((list.indexOf(id) / (full.length - 1)) * 100));
    if (bar) bar.style.width = pct + "%";
    if (progress) {
      progress.setAttribute("aria-valuenow", pct);
      progress.hidden = PAGE === "matching" || PAGE === "plans" || PAGE === "done"; // no bar while searching, or once signed up
    }

    // "Step 2 of 6": care.com shows it in the pet care and tutoring flows. Finding matches and the welcome screen aren't counted.
    if (counter) {
      var counted = list.filter(function (s) {
        return !/\/(matching|phone|plans|done)$/.test(s) && (JOB[v] || []).indexOf(s.split("/").pop()) < 0;
      });
      var n = counted.indexOf(id);
      counter.hidden = !STEP_COUNT[v] || n < 0;
      counter.textContent = "Step " + (n + 1) + " of " + counted.length;
    }

    var title = section.querySelector(".su-title");
    if (title) document.title = title.innerText.trim() + " · AtHomeCare"; // innerText skips the other care types' hidden wording

    // "Finding matches" moves on by itself (and Back from the email page skips over it)
    if (PAGE === "matching") {
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setTimeout(function () { location.replace(urlFor(v + "/email")); }, reduce ? 1200 : 3200);
    }
  }

  function neighbour(dir) {
    var v = vertical();
    var list = path(v);
    var i = list.indexOf(currentId(v)) + dir;
    if (dir < 0 && list[i] && /\/matching$/.test(list[i])) i += dir;
    return list[Math.max(0, Math.min(i, list.length - 1))];
  }

  //-------------------------------------------------------//
  // Children: add / remove rows, MM/YYYY typing help
  //-------------------------------------------------------//
  var kidList = document.querySelector("[data-kids]");
  var addBtn = document.querySelector("[data-add-kid]");

  function renumberKids() {
    if (!kidList) return;
    var rows = kidList.querySelectorAll("[data-kid]");
    rows.forEach(function (row, i) {
      var n = i + 1;
      var input = row.querySelector("input");
      var err = row.querySelector(".su-error");
      row.querySelector("[data-kid-name]").textContent = "Child " + n;
      input.id = "cc-child-" + n;
      row.querySelector("label").setAttribute("for", input.id);
      err.id = input.id + "-err";
      input.setAttribute("aria-describedby", err.id);
      var rm = row.querySelector("[data-remove-kid]");
      if (rm) rm.setAttribute("aria-label", "Remove child " + n);
    });
    if (addBtn) addBtn.hidden = rows.length >= MAX_KIDS;
  }

  function addKid() {
    if (!kidList) return null;
    var row = kidList.querySelector("[data-kid]").cloneNode(true);
    var input = row.querySelector("input");
    input.value = "";
    input.removeAttribute("aria-invalid");
    row.querySelector(".su-error").hidden = true;
    var rm = document.createElement("button");
    rm.type = "button";
    rm.className = "su-kid-remove";
    rm.setAttribute("data-remove-kid", "");
    rm.textContent = "Remove";
    row.querySelector(".su-kid-label").appendChild(rm);
    kidList.appendChild(row);
    renumberKids();
    return input;
  }

  if (addBtn) {
    addBtn.addEventListener("click", function () {
      var input = addKid();
      if (input) input.focus();
      refresh(addBtn.closest("[data-step]"));
    });
  }

  document.addEventListener("click", function (e) {
    var rm = e.target.closest("[data-remove-kid]");
    if (!rm) return;
    var section = rm.closest("[data-step]");
    rm.closest("[data-kid]").remove();
    renumberKids();
    if (addBtn) addBtn.focus();
    save();
    refresh(section);
  });

  document.addEventListener("input", function (e) {
    var f = e.target;
    if (f.hasAttribute && f.hasAttribute("data-month")) {
      var digits = f.value.replace(/\D/g, "").slice(0, 6);
      f.value = digits.length > 2 ? digits.slice(0, 2) + "/" + digits.slice(2) : digits;
    }
    if (f.hasAttribute && f.hasAttribute("data-phone")) {
      var n = f.value.replace(/\D/g, "").replace(/^1(?=\d)/, "").slice(0, 10);
      f.value = n.length > 6 ? "(" + n.slice(0, 3) + ") " + n.slice(3, 6) + "-" + n.slice(6) : n.length > 3 ? "(" + n.slice(0, 3) + ") " + n.slice(3) : n;
    }
    if (f.hasAttribute && f.hasAttribute("data-zip")) {
      f.value = f.value.replace(/\D/g, "").slice(0, 5);
      showCity(f);
    }
  });

  //-------------------------------------------------------//
  // Counters (bedrooms, bathrooms, pets)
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
      var v = Math.min(+input.max, Math.max(+input.min, (+input.value || 0) + +b.getAttribute("data-step-by")));
      input.value = v;
      var list = box.closest("[data-min-total]");
      if (list) list.setAttribute("data-touched", "");
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    input.addEventListener("change", function () {
      input.value = Math.min(+input.max, Math.max(+input.min, Math.round(+input.value || 0)));
      syncStepper(box);
    });
  });

  // Tick lists: the "select at least one" message only shows once someone has changed a tick
  document.querySelectorAll("[data-min]").forEach(function (list) {
    list.addEventListener("change", function () { list.setAttribute("data-touched", ""); });
  });

  // Pet dropdowns: the "valid number of pets" message only shows once someone has picked a number
  document.querySelectorAll("[data-min-total] select").forEach(function (sel) {
    sel.addEventListener("change", function () { sel.closest("[data-min-total]").setAttribute("data-touched", ""); });
  });

  //-------------------------------------------------------//
  // Show / hide password
  //-------------------------------------------------------//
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
  // Wiring: answers, Next, Back
  //-------------------------------------------------------//
  document.querySelectorAll("[data-step-form]").forEach(function (form) {
    var section = form.closest("[data-step]");
    form.addEventListener("input", function (e) {
      // A shown error goes away as soon as the field is fixed, not only on leaving it
      if (e.target.getAttribute && e.target.getAttribute("aria-invalid") === "true") showFieldError(e.target);
      refresh(section);
    });
    form.addEventListener("change", function () { save(); refresh(section); });
    form.addEventListener("focusout", function (e) {
      if (e.target.classList && e.target.classList.contains("su-input")) showFieldError(e.target);
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!stepOk(section)) return;
      save();
      // "Post my job": the last job question puts the job on My jobs
      var v = vertical();
      if (JOB[v] && PAGE === v + "/" + JOB[v][JOB[v].length - 1]) {
        postJob(v);
        // From My jobs: back to the care type signed up for, then to the list
        if (posting(v)) {
          var p = post();
          var d = load();
          d["care-type"] = p.from;
          store(d);
          setPost(null);
          location.href = urlFor("posted") + (p.edit ? "#saved" : "#posted");
          return;
        }
      }
      location.href = urlFor(neighbour(1));
    });
  });

  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-back]")) location.href = urlFor(neighbour(-1));
  });

  //-------------------------------------------------------//
  // Skip / plan buttons, start date, pay range, notes counter
  //-------------------------------------------------------//
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-skip]")) location.href = urlFor(neighbour(1));
  });

  document.querySelectorAll("[data-date]").forEach(function (d) { d.min = today(); });

  // Two sliders on one track: the low end can't pass the high end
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
      var a = time ? clock(+lo.value) : "$" + lo.value;
      var b = time ? clock(+hi.value) : "$" + hi.value + (+hi.value >= +hi.max ? "+" : "");
      out.textContent = a + "–" + b;
      lo.setAttribute("aria-valuetext", time ? a : a + " an hour");
      hi.setAttribute("aria-valuetext", time ? b : b + " an hour");
    }
    box.addEventListener("input", sync);
    box.sync = sync;
  });

  document.querySelectorAll("[data-count-of]").forEach(function (out) {
    var t = document.getElementById(out.getAttribute("data-count-of"));
    function count() { out.textContent = t.value.length + "/" + t.maxLength; }
    t.addEventListener("input", count);
    out.count = count;
  });

  // data-show-if="pc-type=One time": shown only while that answer is picked
  function showIfs() {
    document.querySelectorAll("[data-show-if]").forEach(function (el) {
      var rule = el.getAttribute("data-show-if").split("=");
      var on = document.querySelector('[name="' + rule[0] + '"]:checked');
      el.hidden = !on || on.value !== rule[1];
    });
  }
  document.addEventListener("change", function (e) { if (e.target.type === "radio") showIfs(); });

  // "Add specific times instead": swap the times-of-day chips for a time slider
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

  // From My jobs: start the job post, then drop ?post=… so a reload doesn't start it again
  var params = new URLSearchParams(location.search);
  if (params.get("post")) {
    startPost(params);
    history.replaceState(null, "", location.pathname);
  }

  restore();
  showIfs();
  if (specificBtn) showSpecific(document.querySelector("[data-specific-flag]").checked);
  document.querySelectorAll("[data-dual]").forEach(function (b) { b.sync(); });
  document.querySelectorAll("[data-count-of]").forEach(function (o) { o.count(); });
  renumberKids();
  document.querySelectorAll("[data-stepper]").forEach(syncStepper);
  render();

  var tour = document.querySelector("[data-tour]");
  if (tour && jobFacts(vertical(), load()) && !load()["tour-seen"] && tour.showModal) {
    var slides = tour.querySelectorAll("[data-slide]");
    var dots = tour.querySelectorAll(".su-tour-dots span");
    var next = tour.querySelector("[data-tour-next]");
    var at = 0;
    function show(i) {
      at = i;
      slides.forEach(function (s, k) { s.hidden = k !== i; });
      dots.forEach(function (d, k) { d.classList.toggle("on", k === i); });
      next.textContent = i === slides.length - 1 ? "Got it" : "What’s next";
    }
    next.addEventListener("click", function () { if (at < slides.length - 1) show(at + 1); else tour.close(); });
    tour.querySelector("[data-tour-close]").addEventListener("click", function () { tour.close(); });
    tour.addEventListener("close", function () { var d = load(); d["tour-seen"] = "yes"; store(d); });
    show(0);
    tour.showModal();
    next.focus();
  }
})();
