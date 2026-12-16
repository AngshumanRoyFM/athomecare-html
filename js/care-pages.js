/**
 * AtHomeCare: previous/next arrows for the horizontal card rows (reviews, articles).
 * The rows scroll natively and snap; this only adds the arrow buttons.
 */
(function () {
  "use strict";
  document.querySelectorAll("[data-scroll-prev], [data-scroll-next]").forEach(function (btn) {
    var track = document.getElementById(btn.getAttribute("aria-controls"));
    if (!track) return;
    var dir = btn.hasAttribute("data-scroll-next") ? 1 : -1;
    function update() {
      var max = track.scrollWidth - track.clientWidth - 2;
      btn.disabled = dir < 0 ? track.scrollLeft <= 2 : track.scrollLeft >= max;
    }
    btn.addEventListener("click", function () {
      var card = track.firstElementChild;
      var step = card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 0) : track.clientWidth;
      track.scrollBy({ left: dir * step, behavior: "smooth" });
    });
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  });
})();
