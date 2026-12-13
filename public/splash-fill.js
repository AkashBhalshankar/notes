// Runs right after the splash markup, before first paint. Fills the sticky notes with the user's own data
// (saved by the app in localStorage) and adds a greeting. Uses textContent only. Without data the sample notes stay.
(function () {
  var s = document.getElementById('splash');
  if (!s) return;
  var d = {};
  try { d = JSON.parse(localStorage.getItem('a1-splash-data') || '{}') || {}; } catch (e) { d = {}; }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function note(k) { return s.querySelector('[data-live="' + k + '"]'); }
  function rows(n, list) {
    Array.prototype.slice.call(n.querySelectorAll('.r2')).forEach(function (r) { n.removeChild(r); });
    list.forEach(function (r, i) {
      var row = el('div', 'r2');
      var ck = el('i', r.d ? 'ck on' : 'ck');
      if (r.d) ck.style.setProperty('--d', i * 0.25 + 's');
      var tx = el('span', r.d ? 'dn' : '', r.t);
      if (r.d) tx.style.setProperty('--d', i * 0.25 + 's');
      row.appendChild(ck); row.appendChild(tx); n.appendChild(row);
    });
  }
  var n = note('list');
  if (n && d.list && d.list.rows && d.list.rows.length) { n.querySelector('.t').textContent = d.list.e + ' ' + d.list.t; rows(n, d.list.rows); }
  n = note('bday');
  if (n && d.bday) { n.querySelector('.t').textContent = '🎂 ' + d.bday.t; n.querySelector('.ln').textContent = d.bday.when; }
  n = note('note');
  if (n && d.note) { n.querySelector('.t').textContent = d.note.e + ' ' + d.note.t; n.querySelector('.ln').textContent = d.note.l || ''; }
  n = note('urgent');
  if (n && d.urgent) { n.querySelector('.t').textContent = d.urgent.e + ' ' + d.urgent.t; rows(n, []); }
  var now = new Date();
  function key(t) { var m = t.getMonth() + 1, dd = t.getDate(); return t.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd; }
  var today = key(now);
  var yest = key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  var h = now.getHours();
  var hi = s.querySelector('.hi');
  var who = d.name ? ', ' + d.name : '';
  var holiday = d.holidays && d.holidays[today];
  if (hi) {
    if (holiday) hi.textContent = /[^\x00-\x7F]/.test(holiday) ? holiday : (/christmas/i.test(holiday) ? 'Merry ' : 'Happy ') + holiday + (/christmas/i.test(holiday) ? ' 🎄' : ' 🎉');
    else hi.textContent = (h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 21 ? 'Good evening' : 'Good night') + who + (h < 5 ? '? 🌙' : h < 12 ? ' ☀️' : h < 17 ? ' 🌤️' : h < 21 ? ' 🌆' : ' 🌙');
  }
  var fl = s.querySelector('.fl');
  if (fl && d.streak && d.streak.n >= 2 && (d.streak.at === today || d.streak.at === yest)) fl.textContent = '🔥 ' + d.streak.n + '-day streak';
  var qt = s.querySelector('.qt');
  if (qt && d.quotes && d.quotes[today]) qt.textContent = '“' + d.quotes[today] + '”';
  var cf = s.querySelector('.cf');
  if (cf && holiday && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    var colors = ['#ff8ccd', '#ffe14d', '#7cc7ff', '#8ee29b', '#b9a7ff', '#ff9d6e'];
    for (var i = 0; i < 28; i++) {
      var p = document.createElement('i');
      p.style.left = Math.round(Math.random() * 100) + '%';
      p.style.background = colors[i % colors.length];
      p.style.setProperty('--dx', Math.round(Math.random() * 60 - 30) + 'px');
      p.style.animationDelay = (Math.random() * 1.2).toFixed(2) + 's';
      p.style.animationDuration = (2 + Math.random() * 1.6).toFixed(2) + 's';
      cf.appendChild(p);
    }
  }
})();
