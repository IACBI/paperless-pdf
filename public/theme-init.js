// Applies the saved theme before first paint. A separate file because the CSP
// forbids inline scripts. Keep in step with src/lib/theme.ts.
(function () {
  var stored = null;
  try {
    stored = localStorage.getItem('paperless-theme');
  } catch (e) {
    // Storage can be blocked; fall through to the system setting.
  }
  var known = ['daylight', 'sage', 'lamplight', 'midnight'];
  var dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme =
    known.indexOf(stored) !== -1 ? stored : dark ? 'midnight' : 'daylight';
})();
