/* Sadara Studio — landing trial flow (vanilla, ships beside the built bundle).
   photo -> gender -> "وريني النتيجة" -> sample result -> one-trial offer. */
(function () {
  var KEY = 'sadara.trialUsed'
  var STYLE_ID = 'sadara-flow-style'

  var SAMPLES = {
    female: { before: '/img/product-abaya.jpg', after: '/img/look-abaya.jpg' },
    male: { before: '/img/product-polo.jpg', after: '/img/look-polo.jpg' }
  }

  function used() {
    try {
      if (localStorage.getItem(KEY) === '1') return true
      if (document.cookie.indexOf(KEY + '=') > -1) return true
    } catch (e) {}
    return false
  }

  function markUsed() {
    try { localStorage.setItem(KEY, '1') } catch (e) {}
    try { document.cookie = KEY + '=1; path=/; max-age=31536000; SameSite=Lax' } catch (e) {}
  }

  function el(tag, cls, html) {
    var n = document.createElement(tag)
    if (cls) n.className = cls
    if (html != null) n.innerHTML = html
    return n
  }

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return
    var s = document.createElement('style')
    s.id = STYLE_ID
    s.textContent = [
      '.uploader .uploader__row .btn--clay{display:none !important}',
      '#sadara-flow{margin-top:18px}',
      '#sadara-flow .grid{grid-template-columns:1fr 1fr;gap:10px}',
      '#sadara-flow .gender{display:flex;gap:8px;margin:12px 0}',
      '#sadara-flow .gender button{min-height:44px}',
      '#sadara-flow .hook{border:1px solid var(--ink);border-radius:14px;padding:18px;background:var(--white)}',
      '@media (max-width:400px){#sadara-flow .grid{grid-template-columns:1fr 1fr}}'
    ].join('\n')
    document.head.appendChild(s)
  }

  function dropCard() {
    var c = el('div', 'card')
    c.id = 'sadara-flow'
    return c
  }

  function resultPair(gender) {
    var sm = SAMPLES[gender] || SAMPLES.female
    var grid = el('div', 'grid')
    var a = el('div', 'plate plate--3x4')
    var ia = el('img'); ia.src = sm.before; ia.alt = 'صورة المنتج'
    a.appendChild(ia)
    a.appendChild(el('div', 'plate__cap', '<span>صورتك</span><span>مسطّحة</span>'))
    var b = el('div', 'plate plate--3x4')
    var ib = el('img'); ib.src = sm.after; ib.alt = 'النتيجة على عارض'
    b.appendChild(ib)
    b.appendChild(el('div', 'plate__cap', '<span>النتيجة</span><span>على عارض</span>'))
    grid.appendChild(a)
    grid.appendChild(b)
    return grid
  }

  function hookCard() {
    var box = el('div', 'hook')
    box.appendChild(el('span', 'tag tag--clay', 'التجربة المجانية صورة واحدة'))
    var h = el('h3', null, 'خلّصت صورتك المجانية')
    h.style.marginTop = '10px'
    h.style.fontSize = '1.15rem'
    box.appendChild(h)
    var p = el('div', 'small muted',
      'الباقة المبتدئة مجانية كل شهر: 150 رصيداً، نحو 5 صور، جودة HD، خلفيتان، وحفظ 7 أيام. أنشئ حساباً لتوليد صور منتجاتك فعلياً.')
    p.style.marginTop = '6px'
    box.appendChild(p)
    var row = el('div', 'row gap-12 wrapflex')
    row.style.marginTop = '12px'
    var a = el('a', 'btn btn--clay', 'أنشئ حساباً مجاناً'); a.href = '/signup'
    var b = el('a', 'btn btn--ghost', 'تسجيل الدخول'); b.href = '/login'
    row.appendChild(a); row.appendChild(b)
    box.appendChild(row)
    return box
  }

  function renderHook(host, gender) {
    host.innerHTML = ''
    host.appendChild(resultPair(gender || 'female'))
    var note = el('div', 'tiny muted', 'النتيجة من عيّنة جاهزة مطابقة للجنس الذي اخترته، وليست معالجة لصورتك.')
    note.style.marginTop = '8px'
    host.appendChild(note)
    host.appendChild(hookCard())
  }

  function renderForm(host) {
    host.innerHTML = ''
    var gender = null

    var title = el('div', null, '<b>اختر الجنس ثم اضغط وريني النتيجة</b>')
    title.style.fontFamily = 'var(--display)'
    host.appendChild(title)

    var g = el('div', 'gender')
    var opts = [['male', 'ذكر'], ['female', 'أنثى']]
    var btns = []
    opts.forEach(function (o) {
      var b = el('button', 'chip', o[1])
      b.type = 'button'
      b.setAttribute('aria-pressed', 'false')
      b.addEventListener('click', function () {
        gender = o[0]
        btns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false') })
      })
      btns.push(b)
      g.appendChild(b)
    })
    host.appendChild(g)

    var run = el('button', 'btn btn--clay btn--block', 'وريني النتيجة')
    run.type = 'button'
    run.style.marginTop = '4px'
    host.appendChild(run)

    var note = el('div', 'tiny muted', 'صورة واحدة مجانية، بدون حساب. النتيجة من عيّنة جاهزة حتى يتصل التوليد الحقيقي.')
    note.style.marginTop = '10px'
    host.appendChild(note)

    run.addEventListener('click', function () {
      var hasImage = !!document.querySelector('.uploader__drop img')
      if (!hasImage) {
        var drop = document.querySelector('.uploader__drop')
        if (drop) {
          drop.scrollIntoView({ behavior: 'smooth', block: 'center' })
          drop.style.borderColor = 'var(--clay)'
          setTimeout(function () { drop.style.borderColor = '' }, 1600)
        }
        return
      }
      if (!gender) {
        g.style.outline = '2px solid var(--clay)'
        g.style.borderRadius = '10px'
        setTimeout(function () { g.style.outline = '' }, 1400)
        return
      }
      run.disabled = true
      host.innerHTML = ''
      var head = el('div', 'row between small')
      head.appendChild(el('span', null, 'جارٍ تجهيز النتيجة…'))
      var pct = el('span', 'mono', '0%')
      head.appendChild(pct)
      host.appendChild(head)
      var bar = el('div', 'progress'); bar.style.marginTop = '8px'
      var fill = el('i'); fill.style.width = '0%'
      bar.appendChild(fill)
      host.appendChild(bar)
      var p = 0
      var t = setInterval(function () {
        p = Math.min(100, p + 8)
        fill.style.width = p + '%'
        pct.textContent = p + '%'
        if (p >= 100) {
          clearInterval(t)
          markUsed()
          setTimeout(function () { renderResult(host, gender) }, 350)
        }
      }, 110)
    })
  }

  function renderResult(host, gender) {
    host.innerHTML = ''
    host.appendChild(resultPair(gender))
    var note = el('div', 'tiny muted',
      'نموذج توضيحي: الصورة الناتجة من عيّنة جاهزة مطابقة للجنس الذي اخترته، وليست نتيجة معالجة لصورتك. التوليد الحقيقي يعمل داخل الاستوديو.')
    note.style.marginTop = '8px'
    host.appendChild(note)
    var row = el('div', 'row gap-12 wrapflex')
    row.style.marginTop = '12px'
    var again = el('button', 'btn btn--ghost', 'جرّب تاني')
    again.type = 'button'
    again.addEventListener('click', function () { renderHook(host, gender) })
    var cta = el('a', 'btn btn--clay', 'أنشئ حساباً لتوليد صورك')
    cta.href = '/signup'
    row.appendChild(cta)
    row.appendChild(again)
    host.appendChild(row)
  }

  function build() {
    var uploader = document.querySelector('.uploader')
    if (!uploader || document.getElementById('sadara-flow')) return false
    ensureStyle()
    var host = dropCard()
    uploader.parentNode.insertBefore(host, uploader.nextSibling)
    if (used()) renderHook(host, 'female')
    else renderForm(host)
    return true
  }

  // The old demo card is retired: remove it wherever it appears.
  function killDemo() {
    var d = document.getElementById('sadara-demo')
    if (d && d.parentNode) d.parentNode.removeChild(d)
  }

  var tries = 0
  var iv = setInterval(function () {
    tries++
    killDemo()
    if (build() || tries > 60) clearInterval(iv)
  }, 250)

  var mo = new MutationObserver(killDemo)
  mo.observe(document.documentElement, { childList: true, subtree: true })
})()
