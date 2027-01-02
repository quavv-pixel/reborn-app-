// Light or dark, set before the first paint so the app never flashes the wrong one.
// The choice ('light', 'dark' or 'auto') belongs to this device, not to a profile.
// Every page loads this file; src/lib/mode.js is how the app reads and changes the choice.
(function () {
  var root = document.documentElement, phone = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  // Opened from an iPhone's Home Screen: the phone draws a soft haze under the clock (see --top in index.css).
  if (navigator.standalone) root.setAttribute('data-ios-app', '');
  function apply() {
    var choice = 'light';
    try { choice = localStorage.getItem('reborn:mode') || 'light'; } catch (e) { /* storage is off: stay light */ }
    var dark = choice === 'dark' || (choice === 'auto' && !!phone && phone.matches);
    if (dark) root.setAttribute('data-mode', 'dark'); else root.removeAttribute('data-mode');
    var bar = document.querySelector('meta[name="theme-color"]');
    if (bar && !root.hasAttribute('data-look')) bar.setAttribute('content', dark ? '#14142b' : '#ffffff');
    window.dispatchEvent(new Event('trackrise:mode'));
  }
  apply();
  window.addEventListener('trackrise:mode-choice', apply);
  window.addEventListener('storage', function (e) { if (e.key === 'reborn:mode') apply(); });
  if (phone) { if (phone.addEventListener) phone.addEventListener('change', apply); else if (phone.addListener) phone.addListener(apply); }
})();
