// Runs before first paint. The first launch of each day plays the slow splash; other launches use the faster one.
(function () {
  try {
    var day = new Date().toDateString();
    var seen = localStorage.getItem('a1-splash-day') === day;
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!seen && !calm) document.documentElement.setAttribute('data-splash', 'slow');
    localStorage.setItem('a1-splash-day', day);
  } catch (e) { /* storage blocked: quick splash */ }
})();
