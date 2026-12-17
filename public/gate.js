/* Sadara Studio — Western digits everywhere.
   Routing and access live in the app itself (a real Supabase session), not here. */
(function () {
  // English pages live under /en: set the language and direction before the first paint (src/i18n.tsx keeps them in step)
  if (/^\/en(\/|$)/.test(location.pathname)) {
    document.documentElement.lang = 'en'
    document.documentElement.dir = 'ltr'
  }
})();

(function () {
  var MAP = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9', '٫': '.', '٬': ',' }
  var RE = /[٠-٩۰-۹٫٬]/g

  function latin(s) {
    return s.replace(RE, function (ch) { return MAP[ch] || ch })
  }

  function fixNode(node) {
    if (node.nodeType === 3) {
      var v = node.nodeValue
      if (v && RE.test(v)) node.nodeValue = latin(v)
      RE.lastIndex = 0
    } else if (node.nodeType === 1) {
      if (node.tagName === 'SCRIPT' || node.tagName === 'STYLE') return
      var attrs = node.attributes
      for (var i = 0; i < attrs.length; i++) {
        var a = attrs[i]
        if (a.value && RE.test(a.value)) {
          a.value = latin(a.value)
          RE.lastIndex = 0
        }
      }
      for (var j = 0; j < node.childNodes.length; j++) fixNode(node.childNodes[j])
    }
  }

  function sweep(root) {
    if (!root) return
    try { fixNode(root) } catch (e) {}
  }

  var obs = new MutationObserver(function (records) {
    for (var i = 0; i < records.length; i++) {
      var r = records[i]
      if (r.type === 'characterData') sweep(r.target)
      for (var k = 0; k < r.addedNodes.length; k++) sweep(r.addedNodes[k])
    }
  })

  function startDigits() {
    sweep(document.body)
    obs.observe(document.body, { childList: true, subtree: true, characterData: true })
    // React re-renders whole subtrees; a light interval catches the rest.
    setInterval(function () { sweep(document.body) }, 400)
  }

  if (document.body) startDigits()
  else document.addEventListener('DOMContentLoaded', startDigits)
})()
