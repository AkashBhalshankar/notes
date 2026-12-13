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
  var h = new Date().getHours();
  var hi = s.querySelector('.hi');
  if (hi) hi.textContent = h < 5 ? 'Still up? 🌙' : h < 12 ? 'Good morning ☀️' : h < 17 ? 'Good afternoon 🌤️' : h < 21 ? 'Good evening 🌆' : 'Good night 🌙';
})();
