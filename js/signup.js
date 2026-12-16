/**
 * AtHomeCare: sign-up flow ("I need a caregiver") on get-started.html.
 *
 * - Every screen is a <section data-step="…"> in the page; this shows one at a time.
 * - The step lives in the address (#child-care/when), so the browser's Back button works too.
 * - Answers are kept in sessionStorage for this tab only. The password is never stored.
 * - Next stays disabled until the step is answered. Nothing is sent to a server yet.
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
  var ENDING = ["matching", "email", "account", "done"];
  var PREFIX = { "child-care": "cc", "senior-care": "sc", "adult-care": "ac", "housekeeping": "hk", "pet-care": "pc", "tutoring": "tu" };
  var NOUN = {
    "child-care": "caregivers", "senior-care": "senior caregivers", "adult-care": "caregivers",
    "housekeeping": "housekeepers", "pet-care": "pet caregivers", "tutoring": "tutors"
  };
  var STORE = "athomecare-signup";
  var MAX_KIDS = 6;

  var steps = {};
  document.querySelectorAll("[data-step]").forEach(function (el) { steps[el.getAttribute("data-step")] = el; });
  var bar = document.querySelector("[data-progress]");
  var progress = bar && bar.parentNode;
  var counter = document.querySelector("[data-step-count]");
  var STEP_COUNT = { "pet-care": true, "tutoring": true };
  var matchTimer = null;
  var firstRender = true;

  //-------------------------------------------------------//
  // Saved answers
  //-------------------------------------------------------//
  function load() {
    try { return JSON.parse(sessionStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
  }

  function save() {
    var data = {};
    document.querySelectorAll("[data-step-form] [name]").forEach(function (f) {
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
    try { sessionStorage.setItem(STORE, JSON.stringify(data)); } catch (e) { /* private mode: answers just aren't kept */ }
    return data;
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

  function answer(name) {
    var checked = document.querySelector('[name="' + name + '"]:checked');
    return checked ? checked.value : "";
  }

  //-------------------------------------------------------//
  // Which steps apply, in order
  //-------------------------------------------------------//
  function vertical() { return answer("care-type"); }

  function path(v) {
    var list = ["start", "care-type"];
    if (!v) return list;
    FLOWS[v].forEach(function (s) {
      // Senior living communities skip the in-home help question
      if (v === "senior-care" && s === "help" && answer("sc-setting") && answer("sc-setting") !== "IN_HOME") return;
      list.push(v + "/" + s);
    });
    ENDING.forEach(function (s) { list.push(v + "/" + s); });
    return list;
  }

  function sectionFor(id) {
    return steps[id] || steps[id.split("/").pop()];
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

  function fieldOk(f) {
    var v = f.value.trim();
    if (f.hasAttribute("data-zip")) return /^\d{5}$/.test(v);
    if (f.hasAttribute("data-month")) return v === "" || monthOk(v);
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

    // Text fields
    form.querySelectorAll("input.su-input").forEach(function (f) { if (!fieldOk(f)) ok = false; });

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

  function fill(v) {
    var data = save();
    var zip = data[(PREFIX[v] || "") + "-zip"] || "";
    var city = cityFor(zip);
    var values = {
      noun: NOUN[v] || "caregivers", zip: zip || "you", first: data["first-name"] || "friend",
      place: city ? "in " + city : zip ? "near " + zip : "near you",
      count: zip ? 120 + (+zip % 90) : 150 // placeholder: how many are "near you"
    };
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
      a.setAttribute("href", "find%20care/" + (v || "child-care") + ".html");
    });
  }

  function go(id, replace) {
    if (replace) history.replaceState(null, "", "#" + id);
    else location.hash = id;
    if (replace) render();
  }

  function render() {
    clearTimeout(matchTimer);
    var id = decodeURIComponent(location.hash.slice(1)) || "start";
    var v = id.indexOf("/") > -1 ? id.split("/")[0] : "";

    // A care type in the address that wasn't chosen (or a stale link): start that type's questions
    if (v && FLOWS[v] && vertical() !== v) {
      var tile = document.querySelector('[name="care-type"][value="' + v + '"]');
      if (tile) { tile.checked = true; save(); }
    }

    var list = path(vertical());
    if (list.indexOf(id) < 0) { go("start", true); return; }

    // Don't skip ahead: stop at the first step that still needs an answer
    for (var i = 0; i < list.indexOf(id); i++) {
      var s = sectionFor(list[i]);
      if (s && !stepOk(s)) { go(list[i], true); return; }
    }

    var section = sectionFor(id);
    Object.keys(steps).forEach(function (k) { steps[k].hidden = steps[k] !== section; });
    fill(v);
    refresh(section);

    // Before a care type is chosen, measure against the child-care path so the bar doesn't jump to the end
    var full = vertical() ? list : path("child-care");
    var pct = Math.max(4, Math.round((list.indexOf(id) / (full.length - 1)) * 100));
    if (bar) bar.style.width = pct + "%";
    if (progress) {
      progress.setAttribute("aria-valuenow", pct);
      progress.hidden = id.split("/").pop() === "matching"; // care.com drops the bar while it searches
    }

    // "Step 2 of 6": care.com shows it in the pet care and tutoring flows. Finding matches and the welcome screen aren't counted.
    if (counter) {
      var counted = list.filter(function (s) { return !/\/(matching|done)$/.test(s); });
      var n = counted.indexOf(id);
      counter.hidden = !STEP_COUNT[v] || n < 0;
      counter.textContent = "Step " + (n + 1) + " of " + counted.length;
    }

    var title = section.querySelector(".su-title");
    if (title) {
      document.title = title.innerText.trim() + " · AtHomeCare"; // innerText skips the other care types' hidden wording
      if (!firstRender) title.focus({ preventScroll: true }); // tells screen readers the step changed
    }
    firstRender = false;
    window.scrollTo(0, 0);

    // "Finding matches" moves on by itself, and Back skips over it
    if (id.split("/").pop() === "matching") {
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      matchTimer = setTimeout(function () { location.replace("#" + v + "/email"); }, reduce ? 1200 : 3200);
    }
  }

  function neighbour(dir) {
    var id = decodeURIComponent(location.hash.slice(1)) || "start";
    var list = path(vertical());
    var i = list.indexOf(id) + dir;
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
  // Wiring: answers, Next, Back, the get-started cards
  //-------------------------------------------------------//
  document.querySelectorAll("[data-step-form]").forEach(function (form) {
    var section = form.closest("[data-step]");
    form.addEventListener("input", function () { refresh(section); });
    form.addEventListener("change", function () { save(); refresh(section); });
    form.addEventListener("focusout", function (e) {
      if (e.target.classList && e.target.classList.contains("su-input")) showFieldError(e.target);
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!stepOk(section)) return;
      save();
      go(neighbour(1));
    });
  });

  document.addEventListener("click", function (e) {
    var back = e.target.closest("[data-back]");
    if (back) { go(neighbour(-1)); return; }
    var to = e.target.closest("[data-go]");
    if (to) go(to.getAttribute("data-go"));
  });

  window.addEventListener("hashchange", render);

  restore();
  renumberKids();
  document.querySelectorAll("[data-stepper]").forEach(syncStepper);
  render();
})();
