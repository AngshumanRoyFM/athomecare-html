/**
 * AtHomeCare: Resources pages (resources/*.html).
 * - Tabs: [data-tabs] holds [role="tab"] buttons (aria-controls -> [role="tabpanel"]); arrow keys move between tabs.
 * - Load more: [data-load-more] (aria-controls -> list) shows hidden cards six at a time.
 * - Pay rate calculator: [data-rate-calc] form, Hourly/Weekly/Monthly/Yearly [data-rate-unit] tabs and a [data-rate-out] result.
 */
(function () {
  "use strict";

  //-------------------------------------------------------//
  // Tabs
  //-------------------------------------------------------//
  document.querySelectorAll("[data-tabs]").forEach(function (list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));

    function select(tab, focus) {
      // hide every panel first, then show the chosen one (tabs may share one panel, like the calculator's units)
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = true;
      });
      var shown = document.getElementById(tab.getAttribute("aria-controls"));
      if (shown) shown.hidden = false;
      if (focus) tab.focus();
      list.dispatchEvent(new CustomEvent("tabchange", { detail: tab }));
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () {
        select(tab, false);
      });
      tab.addEventListener("keydown", function (e) {
        var next = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") next = tabs[(i + 1) % tabs.length];
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === "Home") next = tabs[0];
        if (e.key === "End") next = tabs[tabs.length - 1];
        if (next) {
          e.preventDefault();
          select(next, true);
        }
      });
    });

    // a link to a panel (e.g. help.html#caregivers) opens its tab
    var fromHash = tabs.filter(function (t) {
      return location.hash && t.getAttribute("aria-controls") === location.hash.slice(1);
    })[0];
    if (fromHash) select(fromHash, false);
  });

  //-------------------------------------------------------//
  // "Load more": [data-load-more] reveals the hidden cards in the list it controls
  //-------------------------------------------------------//
  document.querySelectorAll("[data-load-more]").forEach(function (btn) {
    var list = document.getElementById(btn.getAttribute("aria-controls"));
    if (!list) return;
    btn.addEventListener("click", function () {
      var hidden = list.querySelectorAll("li[hidden]");
      for (var i = 0; i < hidden.length && i < 6; i++) hidden[i].hidden = false;
      if (hidden[0]) hidden[0].querySelector("a").focus();
      if (!list.querySelector("li[hidden]")) btn.parentNode.hidden = true;
    });
  });

  //-------------------------------------------------------//
  // Pay rate calculator
  //-------------------------------------------------------//
  var form = document.querySelector("[data-rate-calc]");
  if (!form) return;

  var out = document.querySelector("[data-rate-out]");
  var unitLabel = document.querySelector("[data-rate-unit-label]");
  var units = document.querySelector("[data-rate-units]");
  var base = parseFloat(form.getAttribute("data-base-rate")) || 26;
  var unit = "weekly";
  var money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  var labels = { hourly: "per hour", weekly: "per week", monthly: "per month", yearly: "per year" };

  function calculate() {
    var exp = parseFloat(form.elements.experience.value) || 1;
    var hours = parseFloat(form.elements.hours.value) || 40;
    var hourly = Math.round(base * exp * 4) / 4; // rates are quoted in quarter dollars
    var weekly = hourly * hours;
    var value = { hourly: hourly, weekly: weekly, monthly: (weekly * 52) / 12, yearly: weekly * 52 }[unit];
    out.textContent = money.format(value);
    if (unitLabel) unitLabel.textContent = labels[unit];
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    calculate();
  });
  if (units) {
    units.addEventListener("tabchange", function (e) {
      unit = e.detail.getAttribute("data-rate-unit");
      calculate();
    });
  }
  calculate();
})();
