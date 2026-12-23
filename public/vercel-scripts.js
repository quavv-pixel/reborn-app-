// Loads Vercel's analytics + speed scripts. Lives in its own file (not inline in index.html)
// so the site's Content-Security-Policy can say script-src 'self' with NO inline-script
// exceptions. The files below only exist once deployed on Vercel; elsewhere they just 404.
// This file is web-only: index.html leaves it out of the store (Capacitor) build.
['/_vercel/insights/script.js', '/_vercel/speed-insights/script.js'].forEach(function (src) {
  var s = document.createElement('script');
  s.defer = true;
  s.src = src;
  document.body.appendChild(s);
});
