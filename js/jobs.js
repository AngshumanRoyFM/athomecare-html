/**
 * AtHomeCare: Jobs, after care.com's /app/job pages.
 * - jobs/index.html (/app/job): the care types and their caregivers. Only the account initial is set there.
 * - jobs/posts.html (/app/job/posts): Current and Previous jobs. With more than one current job, "Select job:"
 *   picks the one shown; "View or edit job" opens jobs/job.html. Previous jobs: "View or reopen".
 * - jobs/job.html?id=… (care.com's job details): the job's sections, "Edit job", "Close or pause job";
 *   a paused job can be resumed or closed, a closed one reopened.
 *
 * Jobs come from sessionStorage "athomecare-jobs". js/post-job.js adds jobs posted from "Add new" (they have
 * sections and a flow); js/signup.js adds the job posted while signing up (it has facts and notes instead).
 * Paths in a job (edit, browse) are from the site root. Changes are kept for this browser tab only.
 * Nothing is fetched or sent anywhere yet.
 */
(function () {
  "use strict";

  var STORE = "athomecare-jobs";
  var ROOT = "../";

  function $(sel) { return document.querySelector(sel); }

  try {
    var signup = JSON.parse(sessionStorage.getItem("athomecare-signup")) || {};
    if (signup["first-name"]) $("[data-initials]").textContent = signup["first-name"].charAt(0).toUpperCase();
  } catch (e) { /* no sign-up answers: keep "You" */ }

  var onList = !!$("[data-tabs]");
  var onJob = !!$("[data-job]");
  if (!onList && !onJob) return;

  function load() {
    try { return JSON.parse(sessionStorage.getItem(STORE)) || []; } catch (e) { return []; }
  }
  function store(jobs) {
    try { sessionStorage.setItem(STORE, JSON.stringify(jobs)); } catch (e) { /* private mode: changes just aren't kept */ }
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  //-------------------------------------------------------//
  // Icons and pictures
  //-------------------------------------------------------//
  var PATHS = {
    pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    pay: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
    home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    paw: '<circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>'
  };

  function icon(name, size) {
    var s = size || 20;
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (PATHS[name] || PATHS.check) + "</svg>";
  }

  var ART = {
    "child-care": "ill-child-green.webp", "senior-care": "ill-senior-green.webp", "adult-care": "ill-adult-green.webp",
    "pet-care": "ill-pet-green.webp", "housekeeping": "ill-housekeeping-green.webp", "tutoring": "ill-tutoring-green.webp"
  };
  function art(job) { return ROOT + "images/" + (ART[job.type] || ART.housekeeping); }

  //-------------------------------------------------------//
  // A job, whichever page posted it
  //-------------------------------------------------------//
  function dateOf(iso) {
    if (!iso) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) { var p = iso.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
    var d = new Date(iso);
    return isNaN(d) ? null : d;
  }
  function fmt(iso, opts) { var d = dateOf(iso); return d ? d.toLocaleDateString("en-US", opts) : ""; }
  function isoDay(iso) { var d = dateOf(iso); return d ? d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2) : ""; }

  // The start date: posted from "Add new" it's job.start; from sign-up it's the "…-start" answer
  function startOf(job) {
    if (job.start) return job.start;
    var a = job.answers || {};
    var key = Object.keys(a).filter(function (k) { return /-start$/.test(k); })[0];
    return key ? a[key] : "";
  }

  function sectionsOf(job) {
    if (job.sections) return job.sections;
    return [{ h: "Job details", items: (job.facts || []).map(function (f) { return ["check", f[0] + ": " + f[1]]; }) }];
  }

  function editUrl(job) {
    if (job.flow) return ROOT + job.edit + encodeURIComponent(job.id);
    return ROOT + job.edit + "?post=edit&job=" + encodeURIComponent(job.id);
  }

  function current(j) { return j.status !== "closed"; }

  //-------------------------------------------------------//
  // Toast
  //-------------------------------------------------------//
  var toastEl = $("[data-toast]");
  var toastTimer;
  function toast(msg) {
    if (!toastEl || !msg) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 3500);
  }

  var DONE = {
    "#posted": "Your job is posted. We’ll let you know when caregivers apply.",
    "#saved": "Your changes are saved.",
    "#closed": "Your job is closed.",
    "#paused": "Your job is paused.",
    "#reopened": "Your job is open again."
  };
  function hashToast() {
    if (DONE[location.hash]) {
      toast(DONE[location.hash]);
      history.replaceState(null, "", location.pathname + location.search);
    }
  }

  //-------------------------------------------------------//
  // jobs/posts.html
  //-------------------------------------------------------//
  if (onList) {
    var tabs = document.querySelectorAll("[data-tab]");
    var picked = new URLSearchParams(location.search).get("job");

    var selectTab = function (name, focus) {
      tabs.forEach(function (t) {
        var on = t.getAttribute("data-tab") === name;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        if (on && focus) t.focus();
      });
      document.querySelectorAll("[data-panel]").forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== name; });
    };

    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { selectTab(t.getAttribute("data-tab")); });
      t.addEventListener("keydown", function (e) {
        var to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        selectTab(tabs[(to + tabs.length) % tabs.length].getAttribute("data-tab"), true);
      });
    });

    var renderCurrent = function (jobs) {
      var box = $("[data-current]");
      var list = jobs.filter(current);
      $("[data-count=current]").textContent = list.length;
      $('[data-empty="current"]').hidden = list.length > 0;
      box.hidden = !list.length;
      if (!list.length) { box.innerHTML = ""; return; }

      var job = list.filter(function (j) { return j.id === picked; })[0] || list[0];
      var start = fmt(startOf(job), { weekday: "short", month: "short", day: "numeric" });
      var name = list.length > 1
        ? '<div class="mj-select-row"><label class="mj-select-label" for="mj-select">Select job:</label><span class="mj-select-wrap"><select id="mj-select" class="mj-select" data-select>' +
          list.map(function (j) { return '<option value="' + esc(j.id) + '"' + (j.id === job.id ? " selected" : "") + ">" + esc(j.title) + "</option>"; }).join("") +
          '</select><svg class="mj-select-icon" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span></div>'
        : '<h2 class="mj-job-name">' + esc(job.title) + "</h2>";
      var paused = job.status === "paused";
      var browse = '<a class="sp-btn ' + (paused ? "sp-btn-outline" : "sp-btn-primary") + '" href="' + ROOT + esc(job.browse) + '">' + icon("search", 20) + "Browse caregivers</a>";
      box.innerHTML =
        '<div class="mj-job-bar">' + name +
          '<p class="mj-job-meta">' + (start ? "<span>Starts " + esc(start) + "</span>" : "") +
          '<a class="mj-edit-link" href="job.html?id=' + encodeURIComponent(job.id) + '">' + icon("pencil", 18) + "View or edit job</a></p>" +
        "</div>" +
        '<article class="mj-status-card" aria-labelledby="mj-status-title">' +
          '<span class="mj-status-art"><img src="' + art(job) + '" alt="" width="160" height="120"></span>' +
          (paused
            ? '<h2 id="mj-status-title" class="mj-status-title">Your job is paused</h2><p class="mj-status-text">Caregivers can’t apply while it’s paused. Resume it when you’re ready for more applicants.</p>' +
              '<div class="mj-status-actions"><button type="button" class="sp-btn sp-btn-primary" data-resume="' + esc(job.id) + '">Resume job</button>' + browse + "</div>"
            : '<h2 id="mj-status-title" class="mj-status-title">Applicants are reviewing your job</h2><p class="mj-status-text">We’ll notify you when someone applies.</p>' +
              '<div class="mj-status-actions">' + browse +
              '<a class="sp-btn sp-btn-outline" href="' + ROOT + 'get-started/account/plans.html">Upgrade to message caregivers</a></div>') +
        "</article>";
    };

    var renderPrevious = function (jobs) {
      var list = jobs.filter(function (j) { return !current(j); });
      $('[data-empty="previous"]').hidden = list.length > 0;
      $('[data-list="previous"]').innerHTML = list.map(function (j) {
        var when = j.closed || j.posted;
        return '<li><article class="mj-prev" aria-labelledby="mj-prev-' + esc(j.id) + '">' +
          '<p class="mj-prev-top"><time datetime="' + esc(isoDay(when)) + '">' + esc(fmt(when, { month: "short", day: "numeric" })) + '</time><span class="mj-tag">Job closed</span></p>' +
          '<div class="mj-prev-main"><h2 id="mj-prev-' + esc(j.id) + '" class="mj-prev-title">' + esc(j.title) + "</h2>" +
          '<a class="sp-btn sp-btn-outline sp-btn-sm" href="job.html?id=' + encodeURIComponent(j.id) + '">View or reopen</a></div>' +
          "</article></li>";
      }).join("");
    };

    var render = function () {
      var jobs = load();
      renderCurrent(jobs);
      renderPrevious(jobs);
    };

    document.addEventListener("change", function (e) {
      if (!e.target.matches("[data-select]")) return;
      picked = e.target.value;
      history.replaceState(null, "", location.pathname + "?job=" + encodeURIComponent(picked));
      render();
      $("[data-select]").focus();
    });

    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-resume]");
      if (!b) return;
      var jobs = load();
      jobs.forEach(function (j) { if (j.id === b.getAttribute("data-resume")) j.status = "open"; });
      store(jobs);
      render();
      toast(DONE["#reopened"]);
    });

    render();
    hashToast();
  }

  //-------------------------------------------------------//
  // jobs/job.html
  //-------------------------------------------------------//
  if (onJob) {
    var id = new URLSearchParams(location.search).get("id");
    var box = $("[data-job]");
    var dialog = $("[data-close-dialog]");

    var find = function (jobs) { return jobs.filter(function (j) { return j.id === id; })[0]; };

    var renderJob = function () {
      var job = find(load());
      if (!job) {
        box.hidden = true;
        $("[data-missing]").hidden = false;
        return;
      }
      document.title = job.title + " · AtHomeCare";
      var start = fmt(startOf(job), { weekday: "long", month: "short", day: "numeric", year: "numeric" });
      var tag = job.status === "closed" ? "Job closed" : job.status === "paused" ? "Job paused" : "";
      var edit = editUrl(job);
      var text = job.description || job.notes || "";

      var sections = sectionsOf(job).map(function (sec, i) {
        var hid = "mj-sec-" + i;
        return '<section class="mj-view-sec" aria-labelledby="' + hid + '">' +
          '<div class="mj-view-sec-head"><h2 id="' + hid + '" class="mj-view-sec-title">' + esc(sec.h) + "</h2>" +
          (job.status !== "closed" ? '<a class="sp-icon-btn mj-pencil" href="' + esc(edit) + '" aria-label="Edit ' + esc(sec.h.toLowerCase()) + '">' + icon("pencil", 18) + "</a>" : "") +
          "</div>" +
          (i === 0 && text ? '<p class="mj-view-desc">' + esc(text) + "</p>" : "") +
          '<ul class="mj-view-items">' + sec.items.map(function (it) {
            return "<li>" + icon(it[0], 20) + "<span>" + esc(it[1]) + "</span></li>";
          }).join("") + "</ul></section>";
      }).join("");

      var actions;
      if (job.status === "open") {
        actions = '<a class="sp-btn sp-btn-outline" href="' + esc(edit) + '">Edit job</a>' +
          '<button type="button" class="mj-text-btn" data-close-open>Close or pause job</button>';
      } else if (job.status === "paused") {
        actions = '<button type="button" class="sp-btn sp-btn-primary" data-set="open">Resume job</button>' +
          '<a class="sp-btn sp-btn-outline" href="' + esc(edit) + '">Edit job</a>' +
          '<button type="button" class="mj-text-btn" data-set="closed">Close job</button>';
      } else {
        actions = '<button type="button" class="sp-btn sp-btn-primary" data-set="open">Reopen</button>';
      }

      box.innerHTML =
        '<header class="mj-view-head">' +
          '<span class="mj-view-art"><img src="' + art(job) + '" alt="" width="120" height="90"></span>' +
          '<h1 class="mj-view-title">' + esc(job.title) + "</h1>" +
          (start ? '<p class="mj-view-start">Starting ' + esc(start) + "</p>" : "") +
          (tag ? '<p class="mj-tag mj-view-tag">' + tag + "</p>" : "") +
        "</header>" + sections +
        '<div class="mj-view-actions">' + actions + "</div>";
    };

    var setStatus = function (status, hash) {
      var jobs = load();
      var job = find(jobs);
      if (!job) return;
      job.status = status;
      if (status === "closed") job.closed = new Date().toISOString();
      store(jobs);
      renderJob();
      toast(DONE[hash]);
      var first = box.querySelector(".mj-view-actions .sp-btn, .mj-view-actions button");
      if (first) first.focus();
    };

    var opener = null;
    document.addEventListener("click", function (e) {
      var closeBtn = e.target.closest("[data-close-open]");
      if (closeBtn) {
        opener = closeBtn;
        dialog.returnValue = "";
        dialog.showModal();
        dialog.querySelector("[data-pause-choice]").focus();
      }
      var set = e.target.closest("[data-set]");
      if (set) {
        var to = set.getAttribute("data-set");
        setStatus(to, to === "closed" ? "#closed" : "#reopened");
      }
    });

    dialog.addEventListener("close", function () {
      if (dialog.returnValue === "close") setStatus("closed", "#closed");
      else if (dialog.returnValue === "pause") setStatus("paused", "#paused");
      else if (opener) opener.focus();
    });

    renderJob();
    hashToast();
  }
})();
