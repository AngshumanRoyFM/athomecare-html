/**
 * AtHomeCare: caregiver screening flow, the pages in get-screened/.
 *
 * - One page per step. Each step's <form data-step-form data-next="…"> keeps its button
 *   disabled until the form is valid, then goes to the next page.
 * - Contact details are kept in sessionStorage for this tab only, so the review page can show them.
 *   Date of birth and SSN are never stored. Nothing is sent to a server yet.
 * - Also here: input masks, show/hide and clear buttons, the code boxes with a resend countdown,
 *   the "Why we screen" dialogs and the welcome-page carousel.
 */
(function () {
  "use strict";

  var STORE = "athomecare-screening";
  var KEEP = ["phone", "first-name", "last-name", "street", "city", "state", "zip", "experience-years"];
  // Multi-answer questions, kept as lists for the bio draft (plus any "Add my own answer" text)
  var LISTS = ["tasks", "skills", "motivation", "personality", "communication", "rules", "games"];

  function load() {
    try { return JSON.parse(sessionStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
  }

  function store(data) {
    try { sessionStorage.setItem(STORE, JSON.stringify(data)); } catch (e) { /* private mode: answers just don't carry */ }
  }

  function save(form) {
    var data = load();
    KEEP.forEach(function (name) {
      var f = form.elements[name];
      if (f) data[name] = f.value.trim();
    });
    LISTS.forEach(function (name) {
      if (!form.querySelector("[name=\"" + name + "\"]")) return;
      var picked = [].map.call(form.querySelectorAll("[name=\"" + name + "\"]:checked"), function (f) { return f.value; });
      var own = form.elements[name + "-own"];
      if (own && own.value.trim()) picked.push(own.value.trim());
      data[name] = picked;
    });
    store(data);
  }

  var saved = load();

  //-------------------------------------------------------//
  // Saved answers back into fields and text
  //-------------------------------------------------------//
  document.querySelectorAll("[data-step-form] [name]").forEach(function (f) {
    if (KEEP.indexOf(f.name) > -1 && saved[f.name] && !f.value) f.value = saved[f.name];
  });

  document.querySelectorAll("[data-fill]").forEach(function (el) {
    var v = saved[el.getAttribute("data-fill")];
    if (v) el.textContent = v;
  });

  //-------------------------------------------------------//
  // Masks: (720) 555-0123, 08/25/1990, 123-45-6789, 80110
  //-------------------------------------------------------//
  var MASKS = {
    phone: [10, function (d) {
      if (d.length < 4) return d;
      if (d.length < 7) return "(" + d.slice(0, 3) + ") " + d.slice(3);
      return "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6);
    }],
    date: [8, function (d) {
      return d.slice(0, 2) + (d.length > 2 ? "/" + d.slice(2, 4) : "") + (d.length > 4 ? "/" + d.slice(4) : "");
    }],
    ssn: [9, function (d) {
      return d.slice(0, 3) + (d.length > 3 ? "-" + d.slice(3, 5) : "") + (d.length > 5 ? "-" + d.slice(5) : "");
    }],
    zip: [5, function (d) { return d; }]
  };

  document.querySelectorAll("[data-mask]").forEach(function (f) {
    var mask = MASKS[f.getAttribute("data-mask")];
    if (!mask) return;
    f.addEventListener("input", function () {
      var masked = mask[1](f.value.replace(/\D/g, "").slice(0, mask[0]));
      if (masked !== f.value) f.value = masked;
    });
  });

  //-------------------------------------------------------//
  // Checks the browser can't do with pattern/required alone
  //-------------------------------------------------------//
  function dateProblem(v) {
    var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);
    if (!m) return "Enter your date of birth as MM/DD/YYYY.";
    var month = +m[1], day = +m[2], year = +m[3];
    var d = new Date(year, month - 1, day);
    if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return "That date doesn’t exist.";
    var now = new Date();
    var age = now.getFullYear() - year - (now < new Date(now.getFullYear(), month - 1, day) ? 1 : 0);
    if (age < 18) return "You need to be 18 or older to be screened.";
    if (age > 110) return "Please check the year.";
    return "";
  }

  function ssnProblem(v) {
    var m = /^(\d{3})-(\d{2})-(\d{4})$/.exec(v);
    if (!m) return "Enter all 9 digits.";
    if (m[1] === "000" || m[1] === "666" || m[1][0] === "9" || m[2] === "00" || m[3] === "0000") return "That isn’t a valid Social Security number.";
    return "";
  }

  function customChecks(form) {
    form.querySelectorAll('[data-mask="date"]').forEach(function (f) {
      f.setCustomValidity(f.value ? dateProblem(f.value) : "");
    });
    form.querySelectorAll('[data-mask="ssn"]:not([data-match])').forEach(function (f) {
      f.setCustomValidity(f.value ? ssnProblem(f.value) : "");
    });
    form.querySelectorAll("[data-match]").forEach(function (f) {
      var other = document.getElementById(f.getAttribute("data-match"));
      f.setCustomValidity(f.value && other && f.value !== other.value ? "The numbers don’t match." : "");
    });
    // Chip groups that need at least N picked ("What languages can you speak?")
    form.querySelectorAll("[data-min]").forEach(function (g) {
      var first = g.querySelector("input");
      if (first) first.setCustomValidity(answered(g) >= +g.getAttribute("data-min") ? "" : "Pick at least one.");
    });
    // "Select up to 3": once 3 are given, the rest switch off
    form.querySelectorAll("[data-max]").forEach(function (g) {
      var full = answered(g) >= +g.getAttribute("data-max");
      g.querySelectorAll("input[type=checkbox]").forEach(function (c) {
        c.disabled = full && !c.checked;
        c.closest("label").classList.toggle("sc-off", c.disabled);
      });
      var own = g.querySelector("input[type=text]");
      if (own && !own.value) own.disabled = full;
    });
  }

  // Picked options plus a typed "own answer", if any
  function answered(g) {
    var typed = [].filter.call(g.querySelectorAll("input[type=text]"), function (f) { return f.value.trim(); }).length;
    return g.querySelectorAll("input:checked").length + typed;
  }

  // Message under a field, shown once the person has left it
  function showError(f) {
    var err = document.getElementById(f.id + "-error");
    var bad = f.value !== "" && !f.validity.valid;
    f.setAttribute("aria-invalid", bad ? "true" : "false");
    if (!err) return;
    err.textContent = !bad ? "" : f.validity.customError ? f.validationMessage : f.getAttribute("data-error") || f.validationMessage;
    err.hidden = !bad;
  }

  //-------------------------------------------------------//
  // Step forms: button on when valid, then the next page
  //-------------------------------------------------------//
  document.querySelectorAll("[data-step-form]").forEach(function (form) {
    var btn = form.querySelector('[type="submit"]');

    function check() {
      customChecks(form);
      if (btn) btn.disabled = !form.checkValidity();
    }

    form.addEventListener("input", function (e) {
      check();
      if (e.target.getAttribute("aria-invalid") === "true") showError(e.target);
    });
    form.addEventListener("change", check);
    form.addEventListener("focusout", function (e) {
      if (e.target.matches(".su-input")) showError(e.target);
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      check();
      if (!form.checkValidity()) return;
      save(form);
      window.location.href = form.getAttribute("data-next");
    });

    check();
  });

  document.querySelectorAll("[data-back]").forEach(function (b) {
    b.addEventListener("click", function () { window.history.back(); });
  });

  //-------------------------------------------------------//
  // Show/hide (SSN) and clear (street address) buttons
  //-------------------------------------------------------//
  document.querySelectorAll("[data-reveal]").forEach(function (b) {
    var f = document.getElementById(b.getAttribute("data-reveal"));
    b.addEventListener("click", function () {
      var show = f.type === "password";
      f.type = show ? "text" : "password";
      b.setAttribute("aria-pressed", show ? "true" : "false");
      b.setAttribute("aria-label", (show ? "Hide " : "Show ") + b.getAttribute("data-label"));
    });
  });

  document.querySelectorAll("[data-clear]").forEach(function (b) {
    var f = document.getElementById(b.getAttribute("data-clear"));
    b.addEventListener("click", function () {
      f.value = "";
      f.focus();
      f.dispatchEvent(new Event("input", { bubbles: true }));
    });
  });

  //-------------------------------------------------------//
  // Code boxes: one digit each; typing moves on, Backspace moves back, paste fills them all
  //-------------------------------------------------------//
  var boxes = [].slice.call(document.querySelectorAll("[data-otp] input"));

  boxes.forEach(function (box, i) {
    box.addEventListener("focus", function () { box.select(); });

    box.addEventListener("input", function () {
      var d = box.value.replace(/\D/g, "");
      if (d.length > 1) {
        // Pasted or autofilled code: spread it from this box on
        for (var j = 0; j < d.length && i + j < boxes.length; j++) boxes[i + j].value = d[j];
        boxes[Math.min(i + d.length, boxes.length - 1)].focus();
        return;
      }
      box.value = d;
      if (d && boxes[i + 1]) boxes[i + 1].focus();
    });

    box.addEventListener("keydown", function (e) {
      if (e.key === "Backspace" && !box.value && boxes[i - 1]) {
        e.preventDefault();
        boxes[i - 1].value = "";
        boxes[i - 1].focus();
        boxes[i - 1].dispatchEvent(new Event("input", { bubbles: true }));
      } else if (e.key === "ArrowLeft" && boxes[i - 1]) {
        boxes[i - 1].focus();
      } else if (e.key === "ArrowRight" && boxes[i + 1]) {
        boxes[i + 1].focus();
      }
    });
  });

  // "Resend after: 30s", then the Resend link turns on
  var wait = document.querySelector("[data-resend-wait]");
  var left = document.querySelector("[data-resend-left]");
  var resend = document.querySelector("[data-resend]");
  var status = document.querySelector("[data-status]");
  var ticker;

  function countdown(seconds) {
    if (!resend) return;
    clearInterval(ticker);
    resend.disabled = true;
    wait.hidden = false;
    left.textContent = seconds;
    ticker = setInterval(function () {
      seconds -= 1;
      left.textContent = seconds;
      if (seconds > 0) return;
      clearInterval(ticker);
      wait.hidden = true;
      resend.disabled = false;
    }, 1000);
  }

  function say(text) { if (status) status.textContent = text; }

  if (resend) {
    countdown(30);
    resend.addEventListener("click", function () {
      countdown(30);
      say("We sent you a new code.");
      if (boxes[0]) boxes[0].focus();
    });
  }

  document.querySelectorAll("[data-call-me]").forEach(function (b) {
    b.addEventListener("click", function () {
      countdown(30);
      say("We’re calling you now with your code.");
    });
  });

  //-------------------------------------------------------//
  // Dialogs ("Why we screen", "Why do we ask for this?")
  //-------------------------------------------------------//
  function open(dialog) {
    if (dialog && typeof dialog.showModal === "function" && !dialog.open) dialog.showModal();
  }

  document.querySelectorAll("dialog.sc-sheet").forEach(function (dialog) {
    dialog.addEventListener("click", function (e) {
      if (e.target === dialog) dialog.close(); // a click on the dimmed backdrop
    });
    dialog.querySelectorAll("[data-sheet-close]").forEach(function (b) {
      b.addEventListener("click", function () { dialog.close(); });
    });
    // Shown once per tab when the page opens
    var once = dialog.getAttribute("data-open-once");
    if (once && !saved["seen-" + once]) {
      open(dialog);
      var data = load();
      data["seen-" + once] = true;
      store(data);
    }
  });

  document.querySelectorAll("[data-sheet]").forEach(function (b) {
    b.addEventListener("click", function () { open(document.getElementById(b.getAttribute("data-sheet"))); });
  });

  //-------------------------------------------------------//
  // Profile photo: pick one, preview it here. It stays in the browser (object URL), never uploaded or stored.
  //-------------------------------------------------------//
  var photo = document.querySelector("[data-photo]");
  if (photo) {
    var photoImg = document.querySelector("[data-photo-img]");
    var photoErr = document.getElementById(photo.id + "-error");
    var photoUrl;

    document.querySelectorAll("[data-photo-pick]").forEach(function (b) {
      b.addEventListener("click", function () { photo.click(); });
    });

    photo.addEventListener("change", function () {
      var file = photo.files[0];
      var problem = !file ? "" :
        !/^image\//.test(file.type) ? "Choose an image file, like a JPG or PNG." :
        file.size > 10 * 1024 * 1024 ? "That photo is over 10 MB. Try a smaller one." : "";
      photo.setCustomValidity(problem);
      photoErr.textContent = problem;
      photoErr.hidden = !problem;

      var ok = file && !problem;
      if (ok) {
        if (photoUrl) URL.revokeObjectURL(photoUrl);
        photoUrl = URL.createObjectURL(file);
        photoImg.src = photoUrl;
      }
      document.querySelector("[data-photo-intro]").hidden = ok;
      document.querySelector("[data-photo-preview]").hidden = !ok;
      document.querySelector("[data-photo-add]").hidden = ok;
      photo.form.querySelector('[type="submit"]').hidden = !ok;
      // After the form has re-checked itself and turned Complete on
      if (ok) setTimeout(function () { photo.form.querySelector('[type="submit"]').focus(); });
    });
  }

  //-------------------------------------------------------//
  // "More languages" / "Show more": reveal the extra chips, then the button goes away
  //-------------------------------------------------------//
  document.querySelectorAll("[data-more]").forEach(function (b) {
    b.addEventListener("click", function () {
      var list = document.getElementById(b.getAttribute("data-more"));
      list.hidden = false;
      b.setAttribute("aria-expanded", "true");
      b.hidden = true;
      var first = list.querySelector("input");
      if (first) first.focus();
    });
  });

  //-------------------------------------------------------//
  // Travel distance: minus/plus walk through data-values; the circle on the drawing grows with it
  //-------------------------------------------------------//
  document.querySelectorAll("[data-stepper]").forEach(function (box) {
    var values = box.getAttribute("data-values").split(",").map(Number);
    var input = box.querySelector('input[type="hidden"]');
    var out = box.querySelector("[data-stepper-out]");
    var text = box.querySelector("[data-stepper-text]");
    var circle = box.querySelector("[data-map-radius]");
    var minus = box.querySelector('[data-step="-1"]');
    var plus = box.querySelector('[data-step="1"]');
    var i = Math.max(0, values.indexOf(+input.value));

    function show() {
      var v = values[i];
      var words = v + (v === 1 ? " mile" : " miles");
      input.value = v;
      out.textContent = words;
      if (text) text.textContent = words;
      if (circle) circle.style.transform = "scale(" + (0.12 + 0.88 * i / (values.length - 1)) + ")";
      minus.disabled = i === 0;
      plus.disabled = i === values.length - 1;
    }

    [minus, plus].forEach(function (b) {
      b.addEventListener("click", function () {
        i = Math.min(values.length - 1, Math.max(0, i + +b.getAttribute("data-step")));
        show();
      });
    });
    show();
  });

  //-------------------------------------------------------//
  // Sliders with the value shown large: years, children, pay
  //-------------------------------------------------------//
  var WORDS = {
    years: function (v, max) { return v === 0 ? "Less than 1 year" : v === max ? max + "+ years" : v + (v === 1 ? " year" : " years"); },
    children: function (v, max) { return v === max ? max + "+ children" : v + (v === 1 ? " child" : " children"); },
    pay: function (v, max) { return "$" + v + (v === max ? "+" : "") + " an hour"; }
  };

  document.querySelectorAll("[data-range]").forEach(function (r) {
    var out = r.parentNode.querySelector("[data-range-out]");
    var words = WORDS[r.getAttribute("data-range")];
    function show() {
      var text = words(+r.value, +r.max);
      out.textContent = text;
      r.setAttribute("aria-valuetext", text);
      r.style.setProperty("--fill", ((r.value - r.min) / (r.max - r.min) * 100) + "%");
    }
    r.addEventListener("input", show);
    show();
  });

  //-------------------------------------------------------//
  // "Add my own answer": swap the button for a text field
  //-------------------------------------------------------//
  document.querySelectorAll("[data-own]").forEach(function (b) {
    b.addEventListener("click", function () {
      var box = document.getElementById(b.getAttribute("data-own"));
      box.hidden = false;
      b.hidden = true;
      b.setAttribute("aria-expanded", "true");
      box.querySelector("input").focus();
    });
  });

  //-------------------------------------------------------//
  // Bio draft, written here from the saved answers (no AI service)
  //-------------------------------------------------------//
  function joinAnd(list) {
    if (list.length < 2) return list[0] || "";
    return list.slice(0, -1).join(", ") + " and " + list[list.length - 1];
  }

  // "CPR training" stays as is; "Light housekeeping" becomes "light housekeeping"
  function lower(t) { return /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t; }
  function sentence(t) { t = t.trim(); return t && t[0].toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? "" : "."); }

  function draftBio(d) {
    var out = [];
    var list = function (k) { return (d[k] || []).map(lower); };
    (d.motivation || []).forEach(function (m) { out.push(sentence(m)); });
    var years = +d["experience-years"];
    if (d["experience-years"] !== undefined) {
      out.push(years === 0 ? "I’m new to paid child care and excited to learn." :
        "I have " + (years >= 20 ? "20+" : years) + (years === 1 ? " year" : " years") + " of paid child care experience.");
    }
    if (list("personality").length) out.push("Families would describe me as " + joinAnd(list("personality")) + ".");
    if (list("skills").length) out.push("My training and skills include " + joinAnd(list("skills")) + ".");
    if (list("tasks").length) out.push("I’m happy to help with " + joinAnd(list("tasks")) + ".");
    if (list("communication").length) out.push("To keep parents in the loop, I use " + joinAnd(list("communication")) + ".");
    (d.rules || []).forEach(function (r) { out.push(sentence(r)); });
    if (list("games").length) out.push("Some of my favorite ways to play are " + joinAnd(list("games")) + ".");
    out.push("I look forward to getting to know your family.");
    return out.join(" ");
  }

  // The draft box grows to fit, so the whole bio shows the way families will see it
  function fit(t) { t.style.height = "auto"; t.style.height = t.scrollHeight + "px"; }

  var bioBox = document.querySelector("[data-bio-draft]");
  if (bioBox) {
    bioBox.value = draftBio(saved);
    bioBox.form.dispatchEvent(new Event("input"));
    fit(bioBox);
    bioBox.addEventListener("input", function () { fit(bioBox); });
    window.addEventListener("resize", function () { fit(bioBox); });
  }

  document.querySelectorAll("[data-bio-edit]").forEach(function (b) {
    b.addEventListener("click", function () {
      bioBox.readOnly = false;
      bioBox.focus();
      bioBox.setSelectionRange(bioBox.value.length, bioBox.value.length);
      b.hidden = true;
    });
  });

  // "At least 100 characters. 42 so far."
  document.querySelectorAll("[data-count]").forEach(function (t) {
    var out = document.querySelector("[data-count-out]");
    var min = +t.getAttribute("minlength");
    t.addEventListener("input", function () {
      var n = t.value.trim().length;
      out.textContent = n < min ? "At least " + min + " characters. " + n + " so far." : n + " characters. Looks good.";
    });
  });

  //-------------------------------------------------------//
  // Request a review (no server yet: nothing is sent)
  //-------------------------------------------------------//
  var reviewForm = document.querySelector("[data-review-form]");
  if (reviewForm) {
    reviewForm.addEventListener("focusout", function (e) { if (e.target.matches(".su-input")) showError(e.target); });
    reviewForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = [].filter.call(reviewForm.querySelectorAll(".su-input"), function (f) { showError(f); return !f.validity.valid; });
      if (bad.length) { bad[0].focus(); return; }
      reviewForm.closest("dialog").close();
      say("We sent your review request to " + reviewForm.elements["reviewer-name"].value.trim() + ". Ask another family any time from your profile.");
      reviewForm.reset();
      document.querySelector("[data-review-ask]").textContent = "Ask someone else";
      var done = document.querySelector("[data-review-done]");
      done.hidden = false;
      done.focus();
    });
  }

  //-------------------------------------------------------//
  // Welcome carousel: swipe or tap a dot; moves on every 6s unless the person is using it
  //-------------------------------------------------------//
  var track = document.querySelector("[data-slides]");
  if (track) {
    var dots = [].slice.call(document.querySelectorAll("[data-slide-dot]"));
    var current = function () { return Math.round(track.scrollLeft / track.clientWidth); };
    var go = function (n) { track.scrollTo({ left: n * track.clientWidth, behavior: "smooth" }); };

    track.addEventListener("scroll", function () {
      var c = current();
      dots.forEach(function (d, i) { d.setAttribute("aria-current", i === c ? "true" : "false"); });
    }, { passive: true });

    dots.forEach(function (d, i) { d.addEventListener("click", function () { go(i); }); });

    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setInterval(function () {
        if (document.hidden || track.matches(":hover") || track.parentNode.contains(document.activeElement)) return;
        go((current() + 1) % dots.length);
      }, 6000);
    }
  }
})();
