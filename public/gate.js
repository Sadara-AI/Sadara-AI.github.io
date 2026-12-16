/* Sadara Studio — front-end session gate (UI only, not real auth)
   plus a display rule: all digits render in Western/Latin form. */
(function () {
  var KEY = 'sadara.session'
  var LAST = 'sadara.lastPath'
  var INTENT = 'sadara.intent'

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch (e) { return null }
  }
  function write(v) {
    try { localStorage.setItem(KEY, JSON.stringify(v)) } catch (e) {}
  }
  function clear() {
    try { localStorage.removeItem(KEY) } catch (e) {}
  }
  function lastPath() {
    try { return sessionStorage.getItem(LAST) || '' } catch (e) { return '' }
  }
  function markPath(p) {
    try { sessionStorage.setItem(LAST, p) } catch (e) {}
  }
  function armIntent() {
    try { sessionStorage.setItem(INTENT, String(Date.now())) } catch (e) {}
  }
  function takeIntent() {
    var raw = null
    try { raw = sessionStorage.getItem(INTENT) } catch (e) {}
    if (!raw) return false
    try { sessionStorage.removeItem(INTENT) } catch (e) {}
    return Date.now() - Number(raw) < 120000
  }
  function norm(p) {
    var n = (p || '/').replace(/\/+$/, '')
    return n === '' ? '/' : n
  }
  function isApp(p) { return p === '/app' || p.indexOf('/app/') === 0 }
  function isAuth(p) { return p === '/login' || p === '/signup' }

  // Any press of a submit control on the auth screens counts as signing in.
  document.addEventListener('click', function (e) {
    var t = e.target
    var btn = t && t.closest ? t.closest('button, input[type=submit], a') : null
    if (!btn) return
    var form = btn.closest ? btn.closest('form') : null
    if (!form) return
    armIntent()
  }, true)
  document.addEventListener('submit', function () { armIntent() }, true)

  var leaving = false

  function injectOut() {
    if (!read()) return
    var bar = document.querySelector('.appbar')
    // The app header has its own account menu with sign-out; only add the fallback button without it.
    if (!bar || bar.querySelector('.gate-out, .um')) return
    var btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'btn btn--ghost btn--sm gate-out'
    btn.textContent = 'خروج'
    btn.style.marginInlineStart = '8px'
    btn.addEventListener('click', function () {
      leaving = true
      clear()
      try { sessionStorage.removeItem(LAST) } catch (e) {}
      try { sessionStorage.removeItem(INTENT) } catch (e) {}
      location.replace('/')
    })
    bar.appendChild(btn)
  }

  // ---- Western digits everywhere ----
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

  var current = norm(location.pathname)

  function tick() {
    if (leaving) return
    var now = norm(location.pathname)
    var session = read()

    if (isApp(now) && !session) {
      if (takeIntent()) {
        write({ via: 'auth', at: Date.now() })
      } else {
        markPath(now)
        location.replace('/login?next=' + encodeURIComponent(now))
        return
      }
    }
    if (isAuth(now) && read()) {
      markPath('/app')
      location.replace('/app')
      return
    }
    if (now !== current) current = now
    markPath(now)
    injectOut()
  }

  tick()
  setInterval(tick, 250)

  if (document.body) startDigits()
  else document.addEventListener('DOMContentLoaded', startDigits)
})()
