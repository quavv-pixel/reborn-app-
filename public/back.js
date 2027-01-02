// "Back to Trackrise" on the pages that open on their own (Privacy, Terms ...). Goes back to
// where you came from when that was Trackrise; otherwise the link simply opens the app.
document.querySelectorAll('[data-back]').forEach(function (a) {
  a.addEventListener('click', function (e) {
    if (history.length > 1 && document.referrer && new URL(document.referrer).origin === location.origin) { e.preventDefault(); history.back(); }
  });
});
