/* Sadara Studio — loader: pulls the cloud layer with a cache-busting stamp. */
(function () {
  var s = document.createElement('script');
  s.src = '/cloud.js?t=' + Date.now();
  s.defer = true;
  document.head.appendChild(s);
})();
