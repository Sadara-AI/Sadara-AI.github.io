/* Sadara Studio — owner dashboard (/admin).
   One module: shell (sidebar + top bar, same layout as the Studio app),
   login, overview, users (staged edits + audit), sessions and settings.
   Loaded by cloud.js on /admin only; talks to Supabase through window.SadaraCloud.
   Every number here comes from the admin_* RPCs; access is enforced server-side. */
(function () {
  var U = window.SadaraCloud;
  if (!U) return;

  var VIEWS = [
    { id: 'overview', label: 'نظرة عامة', icon: 'dashboard' },
    { id: 'users', label: 'المستخدمون', icon: 'users' },
    { id: 'sessions', label: 'الجلسات', icon: 'camera' },
    { id: 'plans', label: 'الخطط', icon: 'receipt' },
    { id: 'accounts', label: 'الحسابات', icon: 'coins' },
    { id: 'settings', label: 'الإعدادات', icon: 'settings' }
  ];

  try { localStorage.removeItem('sd.admin.hdr'); } catch (e) { /* storage blocked */ }

  var S = {
    session: null,
    // sessions page filters (kept while moving between pages)
    sf: { q: '', qRaw: '', cast: '', status: '', source: '', model: '', period: '' },
    // action log filters on the users page: one account, one kind of action
    af: { who: '', kind: '', date: '' },
    email: '',
    stats: null,
    latency: 0,
    view: 'overview',
    q: '',
    users: null,
    usersError: '',
    audit: [],
    pending: {},
    saving: false,
    drawer: false,
    or: null // OpenRouter balance from the admin-openrouter function; null while loading
  };
  var host = null;

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) { return Number(n || 0).toLocaleString('en-US'); }
  function when(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    try {
      return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }) + ' · ' +
        d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    } catch (e) { return d.toISOString().slice(0, 16).replace('T', ' '); }
  }
  // a day without the time, Latin digits: the end of a paid month
  function day(iso) {
    var d = iso ? new Date(iso) : null;
    if (!d || isNaN(d)) return '';
    try { return d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short', year: 'numeric' }); }
    catch (e) { return d.toISOString().slice(0, 10); }
  }
  // the end of a month granted now: renewing the same plan before it ends adds to its end (grant_plan_month in SQL)
  function monthEnd(user, plan) {
    var until = S.periods && S.periods[user.id] ? new Date(S.periods[user.id].until) : null;
    var from = until && user.plan === plan && until > new Date() ? until : new Date();
    var d = new Date(from.getTime());
    d.setMonth(d.getMonth() + 1);
    return d.toISOString();
  }
  // a date input's value (the browser's own day) and back: the time of day of the old value is kept, else noon
  function ymd(iso) {
    var d = iso ? new Date(iso) : null;
    if (!d || isNaN(d)) return '';
    var z = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
  }
  function fromYmd(v, ref) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
    if (!m) return null;
    var r = ref ? new Date(ref) : null;
    var keep = r && !isNaN(r);
    return new Date(+m[1], +m[2] - 1, +m[3], keep ? r.getHours() : 12, keep ? r.getMinutes() : 0, keep ? r.getSeconds() : 0).toISOString();
  }
  // a row has something to save
  function staged(p) { return !!(p.plan || p.delta || p.status || p.month || 'unpaid' in p || 'since' in p || 'until' in p); }
  function initials(email) {
    var s = String(email || '?').split('@')[0].replace(/[^a-zA-Z0-9؀-ۿ]/g, '');
    return (s.slice(0, 2) || '?').toUpperCase();
  }

  var P = {
    dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
    settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    logout: '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    menu: '<path d="M4 12h16"/><path d="M4 6h16"/><path d="M4 18h16"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M2 7h20"/>',
    monitorPhone: '<path d="M18 8V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h8"/><path d="M10 19v-3.96 3.15"/><path d="M7 19h5"/><rect width="6" height="10" x="16" y="12" rx="2"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    appWindow: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M10 4v4"/><path d="M2 8h20"/><path d="M6 4v4"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
    activity: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
    key: '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
    history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    calendarPlus: '<path d="M8 2v4"/><path d="M16 2v4"/><path d="M21 13V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8"/><path d="M3 10h18"/><path d="M16 19h6"/><path d="M19 16v6"/>',
    layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
    arrowUp: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
    arrowDown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
    ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
    minus: '<path d="M5 12h14"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>'
  };
  function ico(name, cls) {
    return '<svg class="' + (cls || 'a-ico') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
  }

  function badge(text, tone) {
    return '<span class="a-badge' + (tone ? ' a-badge--' + tone : '') + '">' + esc(text) + '</span>';
  }
  var STATUS_TONE = { completed: 'ok', done: 'ok', ready: 'ok', paid: 'ok', active: 'ok', sample: '', pending: 'warn', processing: 'warn', failed: 'err', error: 'err', suspended: 'err' };
  var STATUS_LABEL = { completed: 'مكتملة', done: 'مكتملة', ready: 'جاهزة', sample: 'عيّنة', pending: 'معلّق', processing: 'قيد المعالجة', failed: 'فشلت', error: 'خطأ', paid: 'مدفوع', refunded: 'مسترد', cancelled: 'ملغى' };
  function statusBadge(s) { return badge(STATUS_LABEL[s] || s || '—', STATUS_TONE[s]); }
  var PLAN_LABEL = { free: 'مجانية', pro: 'احترافية', business: 'أعمال' };

  function empty(icon, title, sub) {
    return '<div class="a-empty">' + ico(icon, 'a-empty__ico') + '<b>' + esc(title) + '</b>' +
      (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div>';
  }

  // the logo: a model framed in a camera viewfinder (same drawing as Brand() in src/components.tsx)
  var MARK = '<svg viewBox="0 0 32 32"><path class="a-mark__frame" d="M8 12V9.2C8 8.5 8.5 8 9.2 8H12M20 8h2.8c.7 0 1.2.5 1.2 1.2V12M24 20v2.8c0 .7-.5 1.2-1.2 1.2H20M12 24H9.2C8.5 24 8 23.5 8 22.8V20"/><circle class="a-mark__fig" cx="16" cy="12.3" r="2.2"/><path class="a-mark__fig" d="M13.7 15.4h4.6l2.5 6.2h-9.6z"/></svg>';

  function toast(msg, tone) {
    var wrap = document.getElementById('a-toasts');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'a-toasts';
      wrap.className = 'a-toasts';
      wrap.setAttribute('role', 'status');
      wrap.setAttribute('aria-live', 'polite');
      document.body.appendChild(wrap);
    }
    var t = document.createElement('div');
    t.className = 'a-toast a-toast--' + (tone || 'ok');
    t.innerHTML = ico(tone === 'err' ? 'alert' : 'check') + '<span>' + esc(msg) + '</span>';
    wrap.appendChild(t);
    setTimeout(function () { t.classList.add('is-out'); }, 3200);
    setTimeout(function () { t.remove(); }, 3600);
  }

  /* ---------- mount ---------- */
  function ensureCss() {
    if (document.getElementById('adm-css')) return;
    var l = document.createElement('link');
    l.id = 'adm-css';
    l.rel = 'stylesheet';
    l.href = '/admin.css?v=11'; // raise with every admin.css change: browsers keep a version for days
    document.head.appendChild(l);
  }
  function mount() {
    var root = document.getElementById('root');
    if (root) root.style.display = 'none';
    host = document.getElementById('adm');
    if (!host) {
      host = document.createElement('div');
      host.id = 'adm';
      document.body.appendChild(host);
    }
    document.title = 'لوحة الإدارة — استوديو صدارة';
    var robots = document.head.querySelector('meta[name="robots"]');
    if (robots) robots.setAttribute('content', 'noindex, nofollow');
  }

  /* ---------- login ---------- */
  function renderLogin(msg) {
    S.session = null;
    host.innerHTML =
      '<div class="a-auth">' +
        '<section class="a-auth__card">' +
          '<div class="a-auth__brand"><span class="a-mark" aria-hidden="true">' + MARK + '</span><span><small>SADARA</small><b>لوحة المالك</b></span></div>' +
          '<h1 class="a-h1">دخول الإدارة</h1>' +
          '<p class="a-muted">هذه اللوحة تقرأ بيانات حقيقية من قاعدة المشروع. الدخول بحساب المالك فقط.</p>' +
          (msg ? '<p class="a-alert" role="alert">' + ico('alert') + '<span>' + esc(msg) + '</span></p>' : '') +
          '<form id="a-login" class="a-form" novalidate>' +
            '<label class="a-field"><span>البريد</span><input class="a-input" type="email" name="email" autocomplete="username" dir="ltr" required /></label>' +
            '<label class="a-field"><span>كلمة المرور</span><input class="a-input" type="password" name="password" autocomplete="current-password" dir="ltr" required /></label>' +
            '<div data-captcha class="a-captcha"></div>' +
            '<button class="a-btn a-btn--primary a-btn--lg" type="submit">' + ico('shield') + 'تسجيل الدخول</button>' +
          '</form>' +
          '<a class="a-auth__back" href="/">' + ico('arrowLeft', 'a-ico flip') + 'العودة للموقع</a>' +
        '</section>' +
      '</div>';

    var f = host.querySelector('#a-login');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = f.email.value.trim();
      if (!email || !f.password.value) { renderLogin('اكتب البريد وكلمة المرور.'); return; }
      var btn = f.querySelector('button');
      btn.disabled = true;
      btn.innerHTML = '<span class="a-spin"></span>جارٍ الدخول...';
      var c = U.sb();
      if (!c) { renderLogin('تعذر تحميل مكتبة الاتصال. أعد تحميل الصفحة.'); return; }
      var pass = f.password.value;
      // Cloudflare Turnstile token (cloud.js): Supabase checks it once CAPTCHA is switched on
      var tok = U.captcha ? U.captcha() : Promise.resolve(undefined);
      tok.then(function (t) {
        return c.auth.signInWithPassword({ email: email, password: pass, options: { captchaToken: t } });
      })
        .then(function (r) {
          if (U.captchaReset) U.captchaReset();
          if (r.error) { renderLogin(/captcha/i.test(r.error.message || '') ? 'تعذّر التحقق الأمني من المتصفح. حدّث الصفحة ثم حاول مرة أخرى.' : r.error.message); return; }
          boot();
        })
        .catch(function () { if (U.captchaReset) U.captchaReset(); renderLogin('تعذر الاتصال.'); });
    });
    var first = f.querySelector('input');
    if (first) first.focus();
    if (U.captchaPrepare) U.captchaPrepare().catch(function () {});
  }

  /* ---------- shell ---------- */
  function sidebar() {
    var nav = VIEWS.map(function (v) {
      var on = S.view === v.id;
      var extra = '';
      if (v.id === 'users' && S.stats) extra = '<em>' + num(S.stats.users) + '</em>';
      return '<a href="#' + v.id + '" class="a-nav' + (on ? ' is-active' : '') + '"' + (on ? ' aria-current="page"' : '') + '>' +
        ico(v.icon) + '<span>' + v.label + '</span>' + extra + '</a>';
    }).join('');
    return '' +
      '<div class="a-side__brand">' +
        '<a href="#overview" class="a-brand"><span class="a-mark" aria-hidden="true">' + MARK + '</span><span><small>SADARA</small><b>لوحة المالك</b></span></a>' +
        '<button class="a-iconbtn a-side__close" data-act="drawer-close" aria-label="إغلاق القائمة">' + ico('x') + '</button>' +
      '</div>' +
      '<div class="a-side__scroll">' +
        '<div class="a-side__label">الإدارة</div>' +
        '<nav class="a-side__nav" aria-label="الإدارة">' + nav + '</nav>' +
        '<div class="a-side__label">روابط</div>' +
        '<nav class="a-side__nav" aria-label="روابط">' +
          '<a href="/app" class="a-nav">' + ico('monitorPhone') + '<span>التطبيق</span></a>' +
          '<a href="/" class="a-nav">' + ico('arrowLeft', 'a-ico flip') + '<span>العودة للموقع</span></a>' +
        '</nav>' +
      '</div>';
  }

  function userMenu() {
    var email = (S.session && S.session.user ? S.session.user.email : '') || S.email || '';
    var who = email
      ? '<span class="a-avatar">' + esc(initials(email)) + '</span>' +
        '<span class="a-user__txt"><b>المالك</b><small dir="ltr">' + esc(email) + '</small></span>'
      : '<span class="a-avatar"></span>' +
        '<span class="a-user__txt"><span class="a-hskel a-hskel--txt"></span><span class="a-hskel a-hskel--sub"></span></span>';
    return '' +
      '<div class="a-usermenu">' +
        '<button class="a-user" data-act="user-menu" aria-haspopup="menu" aria-expanded="false" aria-controls="a-usermenu-list">' +
          who +
          ico('chevronDown', 'a-ico a-user__chev') +
        '</button>' +
        '<div class="a-menu" id="a-usermenu-list" role="menu" hidden>' +
          '<div class="a-menu__head"><span class="a-avatar">' + esc(initials(email)) + '</span>' +
            '<span><b>حساب المالك</b><small dir="ltr">' + esc(email) + '</small></span></div>' +
          '<a role="menuitem" href="#settings" class="a-menu__item">' + ico('settings') + 'الإعدادات</a>' +
          '<a role="menuitem" href="/app" class="a-menu__item">' + ico('monitorPhone') + 'التطبيق</a>' +
          '<a role="menuitem" href="/" class="a-menu__item">' + ico('arrowLeft', 'a-ico flip') + 'العودة للموقع</a>' +
          '<div class="a-menu__sep" role="separator"></div>' +
          '<button role="menuitem" class="a-menu__item a-menu__item--danger" data-act="logout">' + ico('logout') + 'تسجيل الخروج</button>' +
        '</div>' +
      '</div>';
  }

  function setMenu(open) {
    var btn = host && host.querySelector('.a-user');
    var menu = host && host.querySelector('#a-usermenu-list');
    if (!btn || !menu) return;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menu.hidden = !open;
    if (open) { var first = menu.querySelector('.a-menu__item'); if (first) first.focus(); }
  }

  function topbar() {
    var v = VIEWS.filter(function (x) { return x.id === S.view; })[0] || VIEWS[0];
    var ok = S.stats != null;
    return '' +
      '<header class="a-top">' +
        '<div class="a-top__start">' +
          '<button class="a-iconbtn a-top__burger" data-act="drawer" aria-label="فتح القائمة" aria-expanded="' + S.drawer + '">' + ico('menu') + '</button>' +
          '<nav class="a-crumbs" aria-label="مسار الصفحة"><span>الإدارة</span>' + ico('chevronLeft', 'a-ico a-crumbs__sep') + '<b>' + v.label + '</b></nav>' +
        '</div>' +
        '<div class="a-top__end">' +
          '<span class="a-health' + (ok ? '' : ' is-bad') + '" title="زمن استجابة قاعدة البيانات">' +
            '<i></i>' + (ok ? 'متصلة · <span dir="ltr">' + num(S.latency) + 'ms</span>' : 'غير متصلة') + '</span>' +
          '<button class="a-iconbtn" data-act="refresh" aria-label="تحديث البيانات" title="تحديث">' + ico('refresh') + '</button>' +
          userMenu() +
        '</div>' +
      '</header>';
  }

  function renderShell() {
    host.innerHTML =
      '<div class="a-shell' + (S.drawer ? ' is-drawer' : '') + '">' +
        '<aside class="a-side" id="a-side">' + sidebar() + '</aside>' +
        '<button class="a-scrim" data-act="drawer-close" aria-label="إغلاق القائمة" tabindex="-1"></button>' +
        '<div class="a-body">' + topbar() + '<main class="a-main" id="a-main"><div class="a-rise">' + view() + '</div>' +
          '<footer class="a-foot">استوديو صدارة · لوحة الإدارة · آخر تحديث ' + when(new Date().toISOString()) + '</footer>' +
        '</main></div>' +
        '<div id="a-modal-slot"></div>' +
      '</div>';
    wire();
    paintModal();
  }

  function view() {
    if (S.view === 'users') return viewUsers();
    if (S.view === 'plans') return viewPlans();
    if (S.view === 'accounts') return viewAccounts();
    if (S.view === 'sessions') return viewSessions();
    if (S.view === 'settings') return viewSettings();
    return viewOverview();
  }

  function pageHead(title, sub, actions) {
    return '<div class="a-pagehead"><div><h1 class="a-h1">' + title + '</h1>' +
      (sub ? '<p class="a-muted" id="a-sub">' + sub + '</p>' : '') + '</div>' +
      (actions ? '<div class="a-pagehead__actions">' + actions + '</div>' : '') + '</div>';
  }

  /* ---------- overview ---------- */
  function stat(label, value, sub, icon) {
    return '<div class="a-stat">' +
      '<div class="a-stat__top"><span class="a-stat__label">' + label + '</span><span class="a-stat__ico">' + ico(icon) + '</span></div>' +
      '<div class="a-stat__value" dir="ltr">' + value + '</div>' +
      (sub ? '<div class="a-stat__sub">' + sub + '</div>' : '') +
    '</div>';
  }

  // the studio's fashion models: sessions store the id (model_key). Keep in step with `models` in src/data.ts
  var CAST = { m1: 'ليان', m2: 'مريم', m3: 'هيا', m4: 'دانة', m5: 'نور', m6: 'فيصل', m7: 'عمر', m8: 'جنى', m9: 'يوسف', m10: 'خالد', m11: 'سارة', m12: 'أمل', m13: 'رزان' };
  function castName(key) { return key ? (CAST[key] || String(key)) : ''; }
  // a model id from OpenRouter, shown by its name from the settings list when it has one
  function modelName(id) {
    var m = GEN_MODELS.filter(function (x) { return x.id === id; })[0];
    return m ? m.label.replace(/\s*\(.*\)$/, '') : String(id || '').split('/').pop();
  }
  // which model(s) made a session's images: several when the model changed between images
  function modelCell(models) {
    if (!models) return '<span class="a-dim">—</span>';
    return '<span class="a-models">' + String(models).split(', ').map(function (id) {
      return '<span class="a-code" dir="ltr" title="' + esc(id) + '">' + esc(modelName(id)) + '</span>';
    }).join('') + '</span>';
  }
  // what a session cost on OpenRouter, and per image; sessions from before costs were recorded show a dash
  function costCell(s) {
    if (s.cost_usd == null || !Number(s.priced)) return '<span class="a-dim">—</span>';
    var per = Number(s.cost_usd) / Number(s.priced);
    return '<b dir="ltr">' + usd4(s.cost_usd) + '</b>' +
      (Number(s.priced) > 1 ? '<small class="a-cell-sub" dir="ltr">' + usd4(per) + ' / صورة</small>' : '');
  }

  function sessionsTable(list, limit) {
    var rows = (list || []).slice(0, limit || 999);
    if (!rows.length) return empty('camera', 'لا جلسات بعد', 'أول تجربة من الصفحة الرئيسية تظهر هنا.');
    return '<div class="a-tablewrap"><table class="a-table">' +
      '<thead><tr><th>المستخدم</th><th>العارض</th><th>المصدر</th><th>موديل التوليد</th><th>التاريخ</th><th>الحالة</th><th class="num">الصور</th><th class="num">الرصيد</th><th class="num">التكلفة</th></tr></thead><tbody>' +
      rows.map(function (s) {
        return '<tr>' +
          '<td><span class="a-cell-user"><span class="a-avatar a-avatar--sm">' + esc(initials(s.email || 'زائر')) + '</span><b dir="ltr">' + esc(s.email || 'زائر') + '</b></span></td>' +
          '<td>' + (s.model_key ? '<b>' + esc(castName(s.model_key)) + '</b><small class="a-cell-sub">' + (s.gender === 'f' ? 'أنثى' : s.gender === 'm' ? 'ذكر' : '') + '</small>'
            : s.gender === 'f' ? 'أنثى' : s.gender === 'm' ? 'ذكر' : '<span class="a-dim">بدون اختيار</span>') + '</td>' +
          '<td><span class="a-code">' + esc(s.source || 'demo') + '</span></td>' +
          '<td>' + modelCell(s.models) + '</td>' +
          '<td class="a-dim">' + when(s.created_at) + '</td>' +
          '<td>' + statusBadge(s.status) + '</td>' +
          '<td class="num">' + (s.images == null ? '<span class="a-dim">—</span>' : num(s.images)) + '</td>' +
          '<td class="num">' + num(s.credits_spent) + '</td>' +
          '<td class="num">' + costCell(s) + '</td>' +
        '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ---------- OpenRouter balance ---------- */
  var OR_LOW = 5; // dollars: below this the balance shows as a warning
  function usd(n) { return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  // an image costs cents, so per-image amounts keep up to 4 decimals
  function usd4(n) { return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 }); }

  /** The balance rows of the system card. Amounts are numbers from our own function, formatted here. */
  function orRows() {
    var v = S.or;
    var head = '<li><span>رصيد OpenRouter</span>';
    if (!v) return head + '<b class="a-dim">جارٍ القراءة...</b></li>';
    if (!v.ok) {
      return head + badge(v.reason === 'no_key' ? 'المفتاح غير مضبوط' : 'تعذرت القراءة', 'warn') + '</li>';
    }
    var acc = v.account || {};
    var key = v.key || {};
    // what can still be spent: the account balance, or the key's own limit when that is lower
    var left = acc.remaining != null ? acc.remaining : null;
    if (key.remaining != null && (left === null || key.remaining < left)) left = key.remaining;
    var rows = head + (left === null ? badge('غير متاح', 'warn') : badge(usd(left), left < OR_LOW ? 'warn' : 'ok')) + '</li>';
    if (acc.total != null) {
      rows += '<li><span>المستهلك من الرصيد</span><b dir="ltr">' + usd(acc.used) + ' / ' + usd(acc.total) + '</b></li>';
    }
    if (key.limit != null) {
      rows += '<li><span>حد المفتاح</span><b dir="ltr">' + usd(key.used) + ' / ' + usd(key.limit) + '</b></li>';
    }
    if (left !== null && left < OR_LOW) {
      rows += '<li class="a-kv__note"><small class="a-muted">الرصيد منخفض: اشحن حساب OpenRouter حتى لا يتوقف التوليد.</small></li>';
    }
    return rows;
  }

  function paintOr() {
    var el = document.getElementById('a-or');
    if (el) el.innerHTML = orRows();
  }

  function loadOr() {
    var c = U.sb();
    if (!c) return;
    S.or = null;
    paintOr();
    c.functions.invoke('admin-openrouter', { body: {} }).then(function (r) {
      S.or = r.error ? { ok: false, reason: 'error' } : (r.data || { ok: false, reason: 'error' });
    }).catch(function () {
      S.or = { ok: false, reason: 'error' };
    }).then(paintOr);
  }

  function listRows(items, render, emptyHtml) {
    if (!items || !items.length) return emptyHtml;
    return '<ul class="a-list">' + items.map(render).join('') + '</ul>';
  }

  function viewOverview() {
    var st = S.stats || {};
    var settings = st.settings || {};
    var users = st.recent_users || [];
    var orders = st.recent_orders || [];
    // today's generations, split by whether the visitor was signed in when it started (2026-12-30)
    var gen = S.gen || null;
    var genGuest = gen ? num(gen.guest) : '—';
    var genSigned = gen ? num(gen.signedin) : '—';
    var genCap = gen && gen.cap != null ? num(gen.cap) : esc(String(settings.trial_daily_cap == null || settings.trial_daily_cap === '' ? '30' : settings.trial_daily_cap));

    return pageHead('نظرة عامة', 'أرقام حقيقية من قاعدة المشروع، تتحدث كلما دخل مستخدم أو جرّب الصفحة.',
        '<a href="#settings" class="a-btn a-btn--secondary">' + ico('settings') + 'الإعدادات</a>') +
      '<section class="a-stats a-stats--5">' +
        stat('المستخدمون', num(st.users), '<b class="a-up">+' + num(st.users_7d) + '</b> هذا الأسبوع', 'users') +
        stat('جلسات التصوير', num(st.sessions), '<b class="a-up">+' + num(st.sessions_7d) + '</b> هذا الأسبوع', 'camera') +
        stat('الصور المولّدة', num(st.images), num(st.products) + ' منتج', 'image') +
        stat('الرصيد المستهلك', num(st.credits_spent), num(st.credits_outstanding) + ' رصيد قائم', 'coins') +
        // what the images cost on OpenRouter, recorded per image since 2026-12-19
        stat('تكلفة التوليد', usd(st.cost_usd),
          Number(st.cost_images)
            ? '<span dir="ltr">' + usd4(Number(st.cost_usd) / Number(st.cost_images)) + '</span> للصورة · <span dir="ltr">' + usd(st.cost_usd_7d) + '</span> هذا الأسبوع'
            : 'تُسجَّل من الصور الجديدة', 'receipt') +
      '</section>' +
      '<section class="a-grid">' +
        '<div class="a-card a-span2">' +
          '<div class="a-card__head"><h2 class="a-h2">' + ico('camera') + 'أحدث الجلسات</h2><a href="#sessions" class="a-link">عرض الكل' + ico('chevronLeft', 'a-ico') + '</a></div>' +
          '<div class="a-card__flush">' + sessionsTable(st.recent_sessions, 6) + '</div>' +
        '</div>' +
        '<div class="a-card">' +
          '<div class="a-card__head"><h2 class="a-h2">' + ico('activity') + 'حالة النظام</h2></div>' +
          '<ul class="a-kv">' +
            '<li><span>قاعدة البيانات</span>' + badge('متصلة · ' + num(S.latency) + 'ms', 'ok') + '</li>' +
            '<li><span>المصادقة</span>' + badge('تعمل', 'ok') + '</li>' +
            '<li><span>الموديل</span><b class="a-code" dir="ltr">' + esc(settings.generation_model || 'غير محدد') + '</b></li>' +
            '<li><span>رصيد الترحيب</span><b dir="ltr">' + esc(settings.trial_credits || '150') + '</b></li>' +
            '<li><span>تجربة اليوم</span><b dir="ltr">' + num(Number(st.trial_used_today || 0)) + ' / ' + esc(String(settings.trial_daily_cap == null || settings.trial_daily_cap === '' ? '30' : settings.trial_daily_cap)) + '</b></li>' +
            '<li><span>توليد اليوم: زائر / مسجل / السقف</span><b dir="ltr">' + genGuest + ' / ' + genSigned + ' / ' + genCap + '</b></li>' +
          '</ul>' +
          '<ul class="a-kv" id="a-or" aria-live="polite">' + orRows() + '</ul>' + '<p class="a-muted" style="font-size:12px;margin:8px 0 0;line-height:1.7">السقف يومي وللموقع كله: ' + genCap + ' تجربة في اليوم. الزائر التالي بعد امتلاء السقف يُرفض، ولا علاقة للسقف برصيد الحساب.</p>' +
          '' +
        '</div>' +
        '<div class="a-card">' +
          '<div class="a-card__head"><h2 class="a-h2">' + ico('users') + 'أحدث الحسابات</h2><a href="#users" class="a-link">إدارة' + ico('chevronLeft', 'a-ico') + '</a></div>' +
          listRows(users, function (u) {
            return '<li><span class="a-avatar a-avatar--sm">' + esc(initials(u.email)) + '</span>' +
              '<span class="a-list__main"><b dir="ltr">' + esc(u.email) + '</b><small>' + esc(PLAN_LABEL[u.plan] || u.plan || '') + ' · ' + esc(u.role || '') + ' · ' + when(u.created_at) + '</small></span>' +
              '<span class="a-list__num" dir="ltr">' + num(u.credits) + '</span></li>';
          }, empty('users', 'لا حسابات بعد')) +
        '</div>' +
        '<div class="a-card">' +
          '<div class="a-card__head"><h2 class="a-h2">' + ico('receipt') + 'الطلبات</h2><span class="a-muted">' + num(st.orders) + ' طلب · <span dir="ltr">$' + num(st.revenue_paid) + '</span></span></div>' +
          listRows(orders, function (o) {
            return '<li><span class="a-list__ico">' + ico('receipt') + '</span>' +
              '<span class="a-list__main"><b>' + esc(PLAN_LABEL[o.plan] || o.plan || 'طلب') + '</b><small>' + when(o.created_at) + '</small></span>' +
              statusBadge(o.status) +
              '<span class="a-list__num" dir="ltr">$' + num(o.amount_usd) + '</span></li>';
          }, empty('receipt', 'لا طلبات', 'الدفع غير موصول بعد.')) +
        '</div>' +
      '</section>';
  }

  /* ---------- sessions ---------- */
  // the filters of the sessions page; the boxes above the table add up whatever the filters leave
  var SF_EMPTY = { q: '', qRaw: '', cast: '', status: '', source: '', model: '', period: '' };
  var PERIODS = [{ id: '', label: 'كل الفترات' }, { id: '1', label: 'اليوم' }, { id: '7', label: 'آخر 7 أيام' }, { id: '30', label: 'آخر 30 يوماً' }];
  // Arabic number agreement: 1 and 2 have their own words, 3 to 10 take the plural, 11 and up the singular
  function arCount(n, one, two, few, many) {
    n = Number(n || 0);
    if (n === 1) return one;
    if (n === 2) return two;
    return num(n) + ' ' + (n % 100 >= 3 && n % 100 <= 10 ? few : many);
  }
  function arSessions(n) { return arCount(n, 'جلسة واحدة', 'جلستان', 'جلسات', 'جلسة'); }
  function arImages(n) { return arCount(n, 'صورة واحدة', 'صورتان', 'صور', 'صورة'); }
  function sessionModels(s) { return s.models ? String(s.models).split(', ') : []; }
  function filteredSessions() {
    var f = S.sf;
    var since = f.period ? Date.now() - Number(f.period) * 86400000 : 0;
    return ((S.stats || {}).recent_sessions || []).filter(function (s) {
      if (f.q && String(s.email || 'زائر').toLowerCase().indexOf(f.q) < 0) return false;
      if (f.cast && (s.model_key || '') !== f.cast) return false;
      if (f.status && (STATUS_LABEL[s.status] || s.status) !== f.status) return false;
      if (f.source && (s.source || 'demo') !== f.source) return false;
      if (f.model === '-' && sessionModels(s).length) return false;
      if (f.model && f.model !== '-' && sessionModels(s).indexOf(f.model) < 0) return false;
      if (since && new Date(s.created_at).getTime() < since) return false;
      return true;
    });
  }
  // one select per filter; its options come from the sessions themselves, so nothing offered is ever empty
  function sfSelect(key, label, all, opts) {
    return '<select class="a-select" data-sf="' + key + '" aria-label="' + label + '">' +
      '<option value="">' + all + '</option>' +
      opts.map(function (o) {
        return '<option value="' + esc(o.id) + '"' + (S.sf[key] === o.id ? ' selected' : '') + '>' + esc(o.label) + '</option>';
      }).join('') + '</select>';
  }
  function uniq(list) { return list.filter(function (x, i) { return x && list.indexOf(x) === i; }); }
  function sessionsToolbar() {
    var all = (S.stats || {}).recent_sessions || [];
    var statuses = uniq(all.map(function (s) { return STATUS_LABEL[s.status] || s.status; }));
    var sources = uniq(all.map(function (s) { return s.source || 'demo'; }));
    // every model in the settings list, even before it has made an image, then any other model the costs name
    var models = uniq(GEN_MODELS.map(function (m) { return m.id; }).concat([].concat.apply([], all.map(sessionModels))));
    // the fashion models in the order of the casting list, then any key the list does not know
    var keys = uniq(all.map(function (s) { return s.model_key; }));
    var cast = Object.keys(CAST).filter(function (k) { return keys.indexOf(k) >= 0; })
      .concat(keys.filter(function (k) { return !CAST[k]; }));
    var any = S.sf.q || S.sf.cast || S.sf.status || S.sf.source || S.sf.model || S.sf.period;
    return '<div class="a-toolbar a-toolbar--filters">' +
      '<label class="a-search">' + ico('search') + '<input id="a-sq" type="search" placeholder="ابحث بالبريد" value="' + esc(S.sf.qRaw || '') + '" aria-label="بحث بالبريد" /></label>' +
      '<div class="a-filters">' +
        sfSelect('cast', 'العارض', 'كل العارضين', cast.map(function (k) { return { id: k, label: castName(k) }; })) +
        sfSelect('status', 'الحالة', 'كل الحالات', statuses.map(function (x) { return { id: x, label: x }; })) +
        sfSelect('source', 'المصدر', 'كل المصادر', sources.map(function (x) { return { id: x, label: x }; })) +
        sfSelect('model', 'موديل التوليد', 'كل موديلات التوليد', models.map(function (x) { return { id: x, label: modelName(x) }; })
          .concat([{ id: '-', label: 'بدون تكلفة مسجّلة' }])) +
        '<select class="a-select" data-sf="period" aria-label="الفترة">' + PERIODS.map(function (p) {
          return '<option value="' + p.id + '"' + (S.sf.period === p.id ? ' selected' : '') + '>' + p.label + '</option>';
        }).join('') + '</select>' +
        (any ? '<button type="button" class="a-btn a-btn--ghost a-btn--sm" data-act="sf-clear">' + ico('x') + 'مسح</button>' : '') +
      '</div>' +
    '</div>';
  }
  function sessionsBoxes(list) {
    var done = 0, failed = 0, images = 0, made = 0, credits = 0, paidImgs = 0, cost = 0, priced = 0;
    list.forEach(function (s) {
      if (STATUS_TONE[s.status] === 'ok') done++;
      if (STATUS_TONE[s.status] === 'err') failed++;
      images += Number(s.images || 0);
      if (Number(s.images || 0) > 0) made++;
      credits += Number(s.credits_spent || 0);
      // free samples make images without spending credits; the per-image figure counts only charged images
      if (Number(s.credits_spent || 0) > 0) paidImgs += Number(s.images || 0);
      if (s.cost_usd != null) { cost += Number(s.cost_usd); priced += Number(s.priced || 0); }
    });
    var rate = list.length ? Math.round((failed / list.length) * 100) : 0;
    return '<section class="a-stats a-stats--5">' +
      stat('الجلسات', num(list.length), num(done) + ' مكتملة · ' + num(failed) + ' فشلت', 'camera') +
      // the average counts only sessions that made images: failed and abandoned ones are in «نسبة الفشل».
      // Rounded on the number itself (toFixed shows 0.85 as 0.8)
      stat('الصور', num(images), made ? 'متوسط ' + String(Math.round((images / made) * 10) / 10) + ' صورة للجلسة الناجحة' : '', 'image') +
      stat('الرصيد المستهلك', num(credits), paidImgs ? Math.round(credits / paidImgs) + ' للصورة' +
        (images > paidImgs ? ' · ' + arImages(images - paidImgs) + ' مجانية' : '') : '', 'coins') +
      stat('التكلفة', usd(cost), priced ? '<span dir="ltr">' + usd4(cost / priced) + '</span> للصورة · ' + arImages(priced) + ' مسعّرة' : 'لا صور مسعّرة', 'receipt') +
      stat('نسبة الفشل', rate + '%', num(failed) + ' من ' + num(list.length), 'activity') +
    '</section>';
  }
  function sessionsSub(list) {
    var all = ((S.stats || {}).recent_sessions || []).length;
    return list.length === all ? 'آخر ' + arSessions(all) + ' من الصفحة الرئيسية والتطبيق.' : 'يطابق التصفية ' + num(list.length) + ' من آخر ' + arSessions(all) + '.';
  }
  function viewSessions() {
    var list = filteredSessions();
    return pageHead('الجلسات', sessionsSub(list)) +
      '<div id="a-sess-boxes">' + sessionsBoxes(list) + '</div>' +
      '<div class="a-card a-card--flush">' + sessionsToolbar() +
        '<div id="a-sess-table">' + (list.length ? sessionsTable(list) : empty('search', 'لا جلسات تطابق التصفية', 'غيّر التصفية أو امسحها.')) + '</div>' +
      '</div>';
  }
  // a filter change repaints the boxes and the table only, so the search box keeps its focus while typing
  function paintSessions(full) {
    if (full) { var m = document.querySelector('.a-main'); if (m) { m.innerHTML = view(); return; } }
    var list = filteredSessions();
    var b = document.getElementById('a-sess-boxes'); if (b) b.innerHTML = sessionsBoxes(list);
    var t = document.getElementById('a-sess-table'); if (t) t.innerHTML = list.length ? sessionsTable(list) : empty('search', 'لا جلسات تطابق التصفية', 'غيّر التصفية أو امسحها.');
    var sub = document.getElementById('a-sub'); if (sub) sub.textContent = sessionsSub(list);
  }

  /* ---------- users ---------- */
  function pendingCount() {
    var n = 0;
    Object.keys(S.pending).forEach(function (k) {
      var p = S.pending[k];
      if (staged(p)) n++;
    });
    return n;
  }

  function usersBody() {
    if (S.users === null) {
      if (S.usersError) return empty('alert', 'تعذر تحميل المستخدمين', S.usersError);
      return '<div class="a-skel">' + [1, 2, 3, 4].map(function () { return '<i></i>'; }).join('') + '</div>';
    }
    var q = S.q;
    var rows = S.users.filter(function (u) {
      if (!q) return true;
      return ((u.email || '') + ' ' + (u.full_name || '')).toLowerCase().indexOf(q) > -1;
    });
    if (!rows.length) return empty('search', 'لا مستخدمين مطابقين', 'جرّب بريداً أو اسماً آخر.');
    return '<div class="a-tablewrap"><table class="a-table a-table--users">' +
      '<thead><tr><th>المستخدم</th><th>الباقة</th><th>البداية</th><th>النهاية</th><th>الدفع</th><th class="num">الرصيد</th><th>التسجيل</th><th>الحالة</th><th class="end">إجراءات</th></tr></thead><tbody>' +
      rows.map(function (u) {
        var pend = S.pending[u.id] || {};
        var plan = pend.plan || u.plan;
        var credits = Number(u.credits || 0) + (pend.delta || 0);
        var status = pend.status || u.status;
        var suspended = status === 'suspended';
        var dirty = staged(pend);
        var per = S.periods ? S.periods[u.id] : null;
        return '<tr data-id="' + esc(u.id) + '"' + (dirty ? ' class="is-dirty"' : '') + '>' +
          '<td><span class="a-cell-user"><span class="a-avatar a-avatar--sm">' + esc(initials(u.email)) + '</span>' +
            // the owner gets a tag beside the name; every other account is a store (no role column)
            '<span><b>' + esc(u.full_name || '—') + (u.role === 'admin' ? ' ' + badge('مالك', 'accent') : '') + '</b><small dir="ltr">' + esc(u.email || '—') + '</small></span></span></td>' +
          '<td><select class="a-select' + (pend.plan ? ' is-changed' : '') + '" data-act="plan" aria-label="الباقة">' +
            ['free', 'pro', 'business'].map(function (p) {
              return '<option value="' + p + '"' + (plan === p ? ' selected' : '') + '>' + PLAN_LABEL[p] + '</option>';
            }).join('') + '</select></td>' + planDates(u, plan, pend, per) + payCell(u, plan, pend, per) +
          '<td class="num"><span class="a-credits">' +
            '<button class="a-step" data-act="credits" data-delta="-50" aria-label="خصم 50 رصيد">' + ico('minus') + '</button>' +
            '<b dir="ltr">' + num(credits) + '</b>' +
            '<button class="a-step" data-act="credits" data-delta="50" aria-label="إضافة 50 رصيد">' + ico('plus') + '</button>' +
          '</span>' + (pend.delta ? '<small class="a-delta"><bdi dir="ltr">' + (pend.delta > 0 ? '+' : '') + num(pend.delta) + '</bdi>' + (pend.fromPlan ? ' رصيد الخطة' : '') + '</small>' : '') + '</td>' +
          '<td class="a-dim" title="' + esc(when(u.created_at)) + '">' + esc(day(u.created_at)) + '</td>' +
          '<td>' + badge(suspended ? 'موقوف' : 'نشط', suspended ? 'err' : 'ok') + (pend.status ? '<small class="a-delta">معلّق</small>' : '') + '</td>' +
          // one button; its menu (rowMenu) holds the paid month and the suspension
          '<td class="end"><button type="button" class="a-iconbtn a-rowbtn" data-act="rowmenu" data-id="' + esc(u.id) + '" aria-haspopup="menu" aria-expanded="' + (S.rowMenu === u.id) + '" aria-label="إجراءات الحساب">' + ico('more') + '</button></td>' +
        '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  // the start and end columns: the month waiting to be saved, the paid month, or a paid plan with no end (set with the
  // dropdown alone). Empty for the free plan, and until the plan-periods SQL is in place.
  function planDates(u, plan, pend, per) {
    var dash = '<span class="a-dim">—</span>';
    var cell = function (html) { return '<td class="a-date">' + html + '</td>'; };
    if (pend.month) {
      var keep = per && plan === u.plan && new Date(per.until) > new Date();
      var start = keep ? (per.since ? day(per.since) : '—') : day(new Date().toISOString());
      return cell('<span class="is-pending">' + esc(start) + '</span>') +
        cell('<span class="is-pending">' + esc(day(monthEnd(u, plan))) + '</span>');
    }
    if (plan === 'free' || !S.periods) return cell(dash) + cell(dash);
    // the plan as saved: both days can be edited (admin_set_plan_dates), staged like every other change
    if (plan === u.plan) {
      var sv = 'since' in pend ? pend.since : ymd(per && per.since);
      var uv = 'until' in pend ? pend.until : ymd(per && per.until);
      var soon2 = !('until' in pend) && per && per.until && new Date(per.until).getTime() - Date.now() < 3 * 86400000;
      var input = function (act, val, label, extra, changed) {
        return '<input type="date" class="a-input a-dateinput' + (changed ? ' is-changed' : '') + (act === 'until' && soon2 ? ' is-soon' : '') +
          '" data-act="' + act + '" value="' + esc(val) + '" aria-label="' + label + '"' + extra + (act === 'until' ? ' required' : '') + ' />';
      };
      return cell(input('since', sv, 'بداية الاشتراك', uv ? ' max="' + esc(uv) + '"' : '', 'since' in pend)) +
        cell(input('until', uv, 'نهاية الاشتراك', sv ? ' min="' + esc(sv) + '"' : '', 'until' in pend));
    }
    if (per && per.until && plan === u.plan) {
      var soon = new Date(per.until).getTime() - Date.now() < 3 * 86400000;
      return cell(per.since ? esc(day(per.since)) : dash) +
        cell('<span' + (soon ? ' class="is-soon" title="تنتهي خلال 3 أيام"' : '') + '>' + esc(day(per.until)) + '</span>');
    }
    return cell(dash) + cell('<span class="a-dim">بلا نهاية</span>');
  }

  // the payment column: where the paid month stands (the month itself is recorded from the row's menu)
  function payCell(u, plan, pend, per) {
    var state;
    // not paid (plan_unpaid, or «غير مدفوع» waiting to be saved) wins over the month: the plan and its dates stay
    var unpaid = 'unpaid' in pend ? pend.unpaid : !!(per && per.unpaid);
    if (pend.month) state = badge('شهر جديد', 'accent') +
      (pend.pay && pend.pay.amount > 0 ? '<small class="a-delta"><bdi dir="ltr">' + esc(num(pend.pay.amount) + ' ' + pend.pay.currency) + '</bdi> دخل</small>' : '');
    else if (plan !== 'free' && S.periods && unpaid) state = badge('غير مدفوع', 'err') + ('unpaid' in pend
        ? '<small class="a-delta">' + (per && per.income ? 'يُحذف دخل <bdi dir="ltr">' + esc(num(per.income.amount) + ' ' + per.income.currency) + '</bdi>' : 'معلّق') + '</small>' : '');
    else if ('unpaid' in pend && plan !== 'free') state = badge('مدفوع', 'ok') + '<small class="a-delta">' +
        (pend.pay && pend.pay.amount > 0 ? '<bdi dir="ltr">' + esc(num(pend.pay.amount) + ' ' + pend.pay.currency) + '</bdi> دخل' : 'معلّق') + '</small>';
    else if (plan === 'free' || !S.periods) state = '<span class="a-dim">—</span>';
    else if (per && per.until && plan === u.plan) {
      var soon = new Date(per.until).getTime() - Date.now() < 3 * 86400000;
      state = soon ? badge('ينتهي قريباً', 'warn') : badge('مدفوع', 'ok');
    } else state = '<span title="باقة دون شهر مسجّل: سجّله من القائمة بشهر مدفوع">' + badge('بلا شهر', 'warn') + '</span>';
    return '<td class="a-pay">' + state + '</td>';
  }

  /* the row menu: one floating list beside the shell (a menu inside the table would be clipped by its scroll box).
     Its items stage changes like the row's own controls; nothing is saved until حفظ التغييرات. */
  function rowMenu(btn) {
    var shell = host.querySelector('.a-shell');
    var id = btn.getAttribute('data-id');
    var u = (S.users || []).filter(function (x) { return x.id === id; })[0];
    if (!shell || !u) return;
    var pend = S.pending[id] || {};
    var plan = pend.plan || u.plan;
    var suspended = (pend.status || u.status) === 'suspended';
    var items = '';
    // a paid month (admin_plan_month) needs a paid plan and the plan-periods SQL
    if (plan !== 'free' && S.periods) {
      items += '<button type="button" role="menuitem" class="a-menu__item" data-act="month" data-id="' + esc(id) + '">' +
        ico(pend.month ? 'x' : 'calendarPlus') + (pend.month ? 'إلغاء الشهر المدفوع' : 'شهر مدفوع') + '</button>';
    }
    // the payment status only: the plan, its dates and the credits stay (not while a paid month is pending, which pays it)
    if (plan !== 'free' && S.periods && !pend.month) {
      var per3 = S.periods[id];
      var unpaidNow = 'unpaid' in pend ? pend.unpaid : !!(per3 && per3.unpaid);
      items += '<button type="button" role="menuitem" class="a-menu__item" data-act="unpaid" data-id="' + esc(id) + '" title="' +
        (unpaidNow ? 'يُسجَّل الدفع ودخله، دون تغيير الباقة أو التواريخ' : 'يبقى الحساب على باقته وتواريخه ورصيده، ويُحذف دخل الشهر الحالي') + '">' +
        ico(unpaidNow ? 'check' : 'alert') + (unpaidNow ? 'تعليم كمدفوع' : 'غير مدفوع') + '</button>';
    }
    if (items) items += '<div class="a-menu__sep"></div>';
    items += '<button type="button" role="menuitem" class="a-menu__item' + (suspended ? '' : ' a-menu__item--danger') + '" data-act="status" data-id="' + esc(id) + '" data-status="' + (suspended ? 'active' : 'suspended') + '">' +
      ico(suspended ? 'check' : 'ban') + (suspended ? 'تنشيط الحساب' : 'إيقاف الحساب') + '</button>';
    var m = document.getElementById('a-rowmenu');
    if (!m) { m = document.createElement('div'); m.id = 'a-rowmenu'; m.className = 'a-menu a-rowmenu'; m.setAttribute('role', 'menu'); shell.appendChild(m); }
    m.innerHTML = items;
    m.hidden = false;
    S.rowMenu = id;
    btn.setAttribute('aria-expanded', 'true');
    // under the button, its start edge on the button's start edge; above it when the page has no room below
    var r = btn.getBoundingClientRect();
    var h = m.offsetHeight, w = m.offsetWidth;
    var top = r.bottom + 6 + h > window.innerHeight ? r.top - 6 - h : r.bottom + 6;
    var left = document.documentElement.dir === 'rtl' || getComputedStyle(shell).direction === 'rtl' ? r.left : r.right - w;
    m.style.top = Math.max(8, top) + 'px';
    m.style.left = Math.max(8, Math.min(left, window.innerWidth - w - 8)) + 'px';
    var first = m.querySelector('.a-menu__item');
    if (first) first.focus({ preventScroll: true });
  }
  function closeRowMenu(refocus) {
    var m = document.getElementById('a-rowmenu');
    var id = S.rowMenu;
    S.rowMenu = null;
    if (m) m.hidden = true;
    var b = id && document.querySelector('#a-users [data-act="rowmenu"][data-id="' + id + '"]');
    if (b) { b.setAttribute('aria-expanded', 'false'); if (refocus) b.focus({ preventScroll: true }); }
  }

  function saveBar() {
    var n = pendingCount();
    return '<div class="a-savebar' + (n ? ' is-on' : '') + '" id="a-savebar">' +
      '<span>' + (n ? ico('alert') + 'تعديلات غير محفوظة على ' + n + (n === 1 ? ' مستخدم' : ' مستخدمين') : 'لا تعديلات معلّقة') + '</span>' +
      '<div><button class="a-btn a-btn--ghost" data-act="cancel"' + (n ? '' : ' disabled') + '>إلغاء</button>' +
      '<button class="a-btn a-btn--primary" data-act="save"' + (n && !S.saving ? '' : ' disabled') + '>' +
        (S.saving ? '<span class="a-spin"></span>جارٍ الحفظ...' : ico('check') + 'حفظ التغييرات') + '</button></div>' +
    '</div>';
  }

  /* the log is read by a person: every action becomes a sentence with its real numbers, never a code and JSON */
  function at(ar, en) { return (String(document.documentElement.lang || '').indexOf('en') === 0) ? en : ar }
  function planWord(id) {
    // profiles say 'free' for the starter plan; the name comes from the plans table when it is loaded
    var k = String(id || '') === 'free' ? 'starter' : String(id || '');
    var live = (S.plans || []).filter(function (p) { return p.id === k; })[0];
    if (live && live.name) return String(live.name);
    var m = { starter: at('المبتدئة', 'Starter'), pro: at('الاحترافية', 'Pro'), business: at('الأعمال', 'Business') };
    return m[k] || String(id || at('غير معروفة', 'unknown'));
  }
  function auditText(a) {
    var d = a.details && typeof a.details === 'object' ? a.details : {};
    var act = String(a.action || '');
    var has = function (k) { return Object.prototype.hasOwnProperty.call(d, k) };
    var n = function (v) { return Number(v || 0).toLocaleString('en-US') };
    var left = has('result') && d.result !== null && d.result !== undefined
      ? (at('، فأصبح الرصيد ', ', balance now ') + n(d.result))
      : '';
    if (act === 'add_credits' || act === 'admin_add_credits') {
      var delta = Number(d.delta || 0);
      if (delta > 0) return at('أضاف ', 'Added ') + n(delta) + at(' رصيداً', ' credits') + left;
      if (delta < 0) return at('خصم ', 'Deducted ') + n(Math.abs(delta)) + at(' رصيداً', ' credits') + left;
      return at('ضبط الرصيد دون تغيير', 'Adjusted credits without a change') + left;
    }
    if (act === 'set_plan' || act === 'admin_set_plan') return at('غيّر الخطة إلى ', 'Changed the plan to ') + planWord(d.plan || d.p_plan);
    if (act === 'plan_dates') return at('عدّل مدة الاشتراك: ', 'Edited the subscription: ') + (d.since ? day(d.since) + at(' حتى ', ' to ') : at('حتى ', 'until ')) + day(d.until);
    if (act === 'plan_unpaid') {
      var rm = d.removed && typeof d.removed === 'object' ? d.removed : null;
      return d.unpaid
        ? at('علّم الدفع غير مدفوع (', 'Marked as not paid (') + planWord(d.plan) + ')' + (rm ? at('، وحُذف دخل ', ', removed income ') + n(rm.amount) + ' ' + String(rm.currency || '') : '')
        : at('علّم الدفع مدفوعاً (', 'Marked as paid (') + planWord(d.plan) + ')' + (Number(d.amount) > 0 ? at('، ودخل ', ', income ') + n(d.amount) + ' ' + String(d.currency || '') : '');
    }
    if (act === 'plan_month') return at('فعّل شهراً مدفوعاً من ', 'Granted a paid month of ') + planWord(d.plan) + (d.until ? at(' حتى ', ' until ') + day(d.until) : '') +
      (Number(d.amount) > 0 ? at('، ودخل ', ', income ') + n(d.amount) + ' ' + String(d.currency || '') : '');
    if (act === 'suspend' || (act === 'set_status' && String(d.status || d.p_status) === 'suspended')) return at('أوقف الحساب', 'Suspended the account');
    if (act === 'reactivate' || act === 'activate' || (act === 'set_status' && String(d.status || d.p_status) === 'active')) return at('فعّل الحساب من جديد', 'Reactivated the account');
    if (act === 'set_status') return at('غيّر حالة الحساب إلى ', 'Changed the account status to ') + String(d.status || d.p_status || '');
    if (act === 'set_setting' || act === 'admin_set_setting') return at('غيّر إعداداً في اللوحة', 'Changed an admin setting');
    if (act === 'delete_user' || act === 'delete') return at('حذف الحساب', 'Deleted the account');
    // anything new keeps its code in small text, but never its JSON
    return at('إجراء إداري', 'Admin action') + ' · ' + act;
  }
  // the icon and tone of one action: a suspension stands out, a plan or credit change does not
  function auditKind(a) {
    var act = String(a.action || ''), d = a.details && typeof a.details === 'object' ? a.details : {};
    var st = String(d.status || d.p_status || '');
    if (act === 'set_plan' || act === 'admin_set_plan' || act === 'plan_month' || act === 'plan_dates') return { icon: 'layers', tone: '' };
    if (act === 'plan_unpaid') return d.unpaid ? { icon: 'alert', tone: 'err' } : { icon: 'check', tone: 'ok' };
    if (act === 'add_credits' || act === 'admin_add_credits') return { icon: Number(d.delta || 0) < 0 ? 'minus' : 'coins', tone: '' };
    if (act === 'suspend' || st === 'suspended' || act === 'delete_user' || act === 'delete') return { icon: 'ban', tone: 'err' };
    if (act === 'reactivate' || act === 'activate' || st === 'active') return { icon: 'check', tone: 'ok' };
    return { icon: 'history', tone: '' };
  }
  // one save writes a plan change and its credit change as two rows: same account, same admin, seconds apart.
  // They read as one line, in the order they happened.
  function auditType(a) {
    var act = String(a.action || ''), d = a.details && typeof a.details === 'object' ? a.details : {};
    if (act === 'set_plan' || act === 'admin_set_plan' || act === 'plan_month' || act === 'plan_dates' || act === 'plan_unpaid') return 'plan';
    if (act === 'add_credits' || act === 'admin_add_credits') return 'credits';
    if (act === 'suspend' || act === 'reactivate' || act === 'activate' || act === 'set_status' || d.status || d.p_status) return 'status';
    return 'other';
  }
  var AUDIT_TYPES = [['plan', 'تغيير الخطة'], ['credits', 'تعديل الرصيد'], ['status', 'إيقاف وتفعيل'], ['other', 'إجراءات أخرى']];
  var AUDIT_DATES = [['today', 'اليوم'], ['7', 'آخر 7 أيام'], ['30', 'آخر 30 يوماً']];
  function auditRows() {
    var f = S.af || {};
    var since = 0;
    if (f.date === 'today') { var d0 = new Date(); d0.setHours(0, 0, 0, 0); since = d0.getTime(); }
    else if (f.date) since = Date.now() - Number(f.date) * 86400000;
    return (S.audit || []).filter(function (a) {
      return (!f.who || String(a.target_email || '') === f.who) && (!f.kind || auditType(a) === f.kind) &&
        (!since || new Date(a.created_at).getTime() >= since);
    });
  }
  // how a plan ranks: by its monthly price in the plans table, else the usual order
  function planRank(id) {
    var k = String(id || '') === 'free' ? 'starter' : String(id || '');
    var live = (S.plans || []).filter(function (p) { return p.id === k; })[0];
    if (live && live.monthly != null) return Number(live.monthly) || 0;
    return { starter: 0, pro: 1, business: 2 }[k];
  }
  // the colored arrow before a line: credits up or down, and a plan change compared with the account's previous
  // plan in the log (the log only stores the new plan; with no earlier change there is no arrow)
  function auditChange(a) {
    var act = String(a.action || ''), d = a.details && typeof a.details === 'object' ? a.details : {};
    var chip = function (up, txt) {
      return '<span class="a-chg ' + (up ? 'is-up' : 'is-down') + '">' + ico(up ? 'arrowUp' : 'arrowDown') + '<bdi>' + txt + '</bdi></span>';
    };
    if (act === 'add_credits' || act === 'admin_add_credits') {
      var dl = Number(d.delta || 0);
      if (dl) return chip(dl > 0, (dl > 0 ? '+' : '−') + num(Math.abs(dl)));
    }
    if (act === 'set_plan' || act === 'admin_set_plan') {
      var all = S.audit || [], i = all.indexOf(a), prev = null;
      for (var j = i + 1; j < all.length; j++) {
        var b = all[j];
        if ((b.target_id || b.target_email) === (a.target_id || a.target_email) && (b.action === 'set_plan' || b.action === 'admin_set_plan')) { prev = b; break; }
      }
      if (prev) {
        var now = planRank(d.plan || d.p_plan), was = planRank((prev.details || {}).plan || (prev.details || {}).p_plan);
        if (now != null && was != null && now !== was) return chip(now > was, now > was ? 'ترقية' : 'تخفيض');
      }
    }
    return '';
  }
  // the two selects above the log; the account list comes from the log itself
  function auditFilters() {
    if (!S.audit || !S.audit.length) return '';
    var f = S.af || {}, seen = {};
    var emails = S.audit.map(function (a) { return String(a.target_email || ''); })
      .filter(function (e) { if (!e || seen[e]) return false; seen[e] = true; return true; }).sort();
    var kinds = AUDIT_TYPES.filter(function (k) { return S.audit.some(function (a) { return auditType(a) === k[0]; }); });
    return '<div class="a-audit__filters">' +
      '<select class="a-select" data-af="who" aria-label="الحساب"><option value="">كل الحسابات</option>' +
        emails.map(function (e) { return '<option value="' + esc(e) + '"' + (f.who === e ? ' selected' : '') + '>' + esc(e) + '</option>'; }).join('') + '</select>' +
      '<select class="a-select" data-af="kind" aria-label="نوع الإجراء"><option value="">كل الإجراءات</option>' +
        kinds.map(function (k) { return '<option value="' + k[0] + '"' + (f.kind === k[0] ? ' selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select>' +
      '<select class="a-select" data-af="date" aria-label="الفترة"><option value="">كل الأوقات</option>' +
        AUDIT_DATES.map(function (k) { return '<option value="' + k[0] + '"' + (f.date === k[0] ? ' selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select>' +
    '</div>';
  }
  function auditGroups() {
    var out = [];
    auditRows().forEach(function (a) {
      var g = out[out.length - 1], t = new Date(a.created_at).getTime();
      // at most one action of each kind per line, so separate saves made in the same minute stay separate lines
      var kind = String(a.action || '');
      if (g && g.target === (a.target_id || a.target_email) && g.admin === (a.admin_id || a.admin_email) && Math.abs(g.t - t) <= 10000 &&
          !g.rows.some(function (x) { return String(x.action || '') === kind; })) {
        g.rows.unshift(a); g.t = t;
      } else out.push({ target: a.target_id || a.target_email, admin: a.admin_id || a.admin_email, t: t, rows: [a] });
    });
    return out;
  }
  function auditList() {
    if (!S.audit.length) return empty('history', 'لا إجراءات بعد', 'كل تعديل على باقة أو رصيد أو حالة يُسجل هنا.');
    var me = String(S.email || '').toLowerCase();
    var groups = auditGroups(), shown = groups.slice(0, S.auditShow || 10);
    if (!groups.length) {
      return '<div class="a-empty">' + ico('search', 'a-empty__ico') + '<b>لا إجراءات مطابقة</b><span>جرّب حساباً أو نوع إجراء أو فترة أخرى.</span>' +
        '<button type="button" class="a-btn a-btn--sm a-btn--ghost" data-act="audit-clear">مسح الفلتر</button></div>';
    }
    var label = {}; AUDIT_TYPES.forEach(function (x) { label[x[0]] = x[1]; });
    return '<div class="a-tablewrap"><table class="a-table a-table--audit">' +
      '<thead><tr><th>الإجراء</th><th>التفاصيل</th><th>الحساب</th><th>التاريخ</th></tr></thead><tbody>' +
      shown.map(function (g) {
        var first = g.rows[0], last = g.rows[g.rows.length - 1];
        // the strongest kind in the group sets the icon (a suspension beats a credit change)
        var kinds = g.rows.map(auditKind), k = kinds.filter(function (x) { return x.tone === 'err'; })[0] || kinds[0];
        var type = auditType(first), who = String(first.admin_email || '');
        return '<tr>' +
          '<td><span class="a-audit__type"><span class="a-audit__ico' + (k.tone ? ' is-' + k.tone : '') + '">' + ico(k.icon) + '</span>' + esc(label[type] || 'إجراء') + '</span></td>' +
          '<td class="a-audit__text">' + g.rows.map(function (r) { return '<div>' + auditChange(r) + '<span dir="auto">' + esc(auditText(r)) + '</span></div>'; }).join('') + '</td>' +
          '<td><span dir="ltr" class="a-audit__who">' + esc(first.target_email || '—') + '</span></td>' +
          '<td class="a-dim a-audit__when">' + when(last.created_at) +
            (who && who.toLowerCase() !== me ? '<small dir="ltr">' + esc(who) + '</small>' : '') + '</td>' +
        '</tr>';
      }).join('') + '</tbody></table></div>' +
      (groups.length > shown.length
        ? '<div class="a-card__foot"><button type="button" class="a-btn a-btn--sm a-btn--ghost" data-act="audit-more">عرض المزيد (' + num(groups.length - shown.length) + ')</button></div>'
        : '');
  }

  function usersSub() {
    return S.users ? num(S.users.length) + ' حساب مسجّل. التعديلات تُجمع ثم تُحفظ مرة واحدة.' : 'إدارة الباقات والرصيد وحالة الحسابات.';
  }

  function viewUsers() {
    return pageHead('المستخدمون', usersSub()) +
      '<div class="a-card a-card--flush">' +
        '<div class="a-toolbar">' +
          '<label class="a-search">' + ico('search') + '<input id="a-q" type="search" placeholder="ابحث بالاسم أو البريد" value="' + esc(S.q) + '" aria-label="بحث" /></label>' +
        '</div>' +
        '<div id="a-users">' + usersBody() + '</div>' +
        '<div id="a-savebar-host">' + saveBar() + '</div>' +
      '</div>' +
      '<div class="a-card">' +
        '<div class="a-card__head a-card__head--wrap"><h2 class="a-h2">' + ico('history') + 'سجل الإجراءات</h2><div id="a-audit-filters">' + auditFilters() + '</div></div>' +
        '<div id="a-audit">' + auditList() + '</div>' +
      '</div>';
  }

  /** A stable name for a users-table control, so focus can find the same button after a repaint. */
  function controlKey(el) {
    if (!el || !el.closest || !el.closest('#a-users')) return null;
    var row = el.closest('tr[data-id]');
    var act = el.getAttribute('data-act');
    if (!row || !act) return null;
    return '#a-users tr[data-id="' + row.getAttribute('data-id') + '"] [data-act="' + act + '"]' +
      (el.getAttribute('data-delta') ? '[data-delta="' + el.getAttribute('data-delta') + '"]' : '');
  }

  function paintUsers() {
    var b = document.getElementById('a-users');
    // the table is rebuilt on every staged change: keep the sideways scroll (on a phone the credit buttons are
    // far along the row), the page position and the focused button, or the view jumps after each tap
    var wrap = b && b.querySelector('.a-tablewrap');
    var x = wrap ? wrap.scrollLeft : 0;
    var y = window.scrollY;
    var key = controlKey(document.activeElement);
    if (b) b.innerHTML = usersBody();
    var wrap2 = b && b.querySelector('.a-tablewrap');
    if (wrap2) wrap2.scrollLeft = x;
    if (key) {
      var again = document.querySelector(key);
      if (again && !again.disabled) again.focus({ preventScroll: true });
    }
    if (window.scrollY !== y) window.scrollTo(window.scrollX, y);
    var s = document.getElementById('a-savebar-host');
    if (s) s.innerHTML = saveBar();
    var a = document.getElementById('a-audit');
    if (a) a.innerHTML = auditList();
    // the filters are redrawn only while nobody is using them, so an open select never closes under the hand
    var af = document.getElementById('a-audit-filters');
    if (af && !af.contains(document.activeElement)) af.innerHTML = auditFilters();
    var sub = document.getElementById('a-sub');
    if (sub) sub.textContent = usersSub();
  }

  function loadUsers() {
    var c = U.sb();
    if (!c) return;
    c.rpc('admin_list_users').then(function (r) {
      if (r.error) { S.users = null; S.usersError = r.error.message; }
      else { S.users = r.data || []; S.usersError = ''; }
      if (S.view === 'users') paintUsers();
      if (S.view === 'accounts') paintMain();
    });
    // null until the plan-periods SQL is run: then the users table simply shows no paid months
    c.rpc('admin_plan_periods').then(function (r) {
      var m = null;
      if (!r.error) { m = {}; (r.data || []).forEach(function (x) { m[x.id] = { since: x.plan_since || null, until: x.plan_until, unpaid: !!x.plan_unpaid,
          income: x.income_amount != null ? { amount: Number(x.income_amount), currency: x.income_currency } : null }; }); }
      S.periods = m;
      if (S.view === 'users') paintUsers();
    });
    c.rpc('admin_audit_list').then(function (r) {
      S.audit = r.data || [];
      if (S.view === 'users') paintUsers();
    });
  }

  function stage(el) {
    // a control in the row, or an item of the row's menu (which sits outside the table and names the account)
    var row = el.closest('tr');
    var id = el.getAttribute('data-id') || (row && row.getAttribute('data-id'));
    if (!id || !S.users) return;
    var user = S.users.filter(function (u) { return u.id === id; })[0];
    if (!user) return;
    if (!S.pending[id]) S.pending[id] = {};
    var p = S.pending[id];
    var act = el.getAttribute('data-act');
    if (act === 'unpaid') {
      // only the payment status flips (admin_set_unpaid); the plan, its dates and the credits stay
      var per2 = S.periods ? S.periods[id] : null;
      var saved = !!(per2 && per2.unpaid);
      var now2 = 'unpaid' in p ? p.unpaid : saved;
      if (!now2 === saved) { delete p.unpaid; if (!p.month) delete p.pay; }
      else { p.unpaid = !now2; if (!p.unpaid && el.pay) p.pay = el.pay; }
    } else if (act === 'month') {
      // one paid month of the chosen plan: the balance becomes its monthly credits, as a plan change does. Turned on
      // from the payment popup (monthForm), which also brings what was paid (p.pay)
      if (p.month) { delete p.month; delete p.pay; if (p.fromPlan) { delete p.delta; delete p.fromPlan; } }
      else {
        p.month = true;
        if (el.pay) p.pay = el.pay;
        delete p.since; delete p.until; delete p.unpaid; // a paid month marks the plan paid
        var go = function () {
          var mp = { plan: p.plan || user.plan };
          planCredits(user, mp);
          if (mp.delta) p.delta = mp.delta; else delete p.delta;
          p.fromPlan = true;
        };
        if (S.plans) go();
        else Promise.resolve(loadPlans()).then(function () { if (S.pending[id] === p && p.month) { go(); paintUsers(); } });
      }
    } else if (act === 'since' || act === 'until') {
      // a day typed by hand; back to the saved day drops the change, and the end cannot be emptied
      var per0 = S.periods ? S.periods[id] : null;
      var was = ymd(per0 && per0[act]);
      if (el.value === was || (act === 'until' && !el.value)) delete p[act];
      else p[act] = el.value;
    } else if (act === 'status') {
      var next = el.getAttribute('data-status');
      if (next === user.status) delete p.status; else p.status = next;
    } else if (act === 'plan') {
      // a new plan brings its monthly credits: the balance becomes that plan's allowance (still adjustable with ±50
      // before saving); going back to the current plan drops the change
      if (p.month && el.value === 'free') delete p.month;
      delete p.since; delete p.until;
      if (el.value === user.plan) { delete p.plan; if (p.fromPlan) { delete p.delta; delete p.fromPlan; } }
      else {
        p.plan = el.value;
        // the plans list loads beside the users; a pick made before it arrives waits for it
        if (S.plans) planCredits(user, p);
        else Promise.resolve(loadPlans()).then(function () { if (S.pending[id] === p && p.plan) { planCredits(user, p); paintUsers(); } });
      }
    } else {
      if (p.month) { delete p.month; if (p.fromPlan) delete p.delta; }
      p.delta = (p.delta || 0) + parseInt(el.getAttribute('data-delta'), 10);
      if (!p.delta) delete p.delta;
      delete p.fromPlan;
    }
    paintUsers();
  }

  // the pending balance becomes the chosen plan's monthly credits
  function planCredits(user, p) {
    // profiles say 'free' where the plans table says 'starter' (planInfo in src/cloud.ts maps them the same way)
    var pid = p.plan === 'free' ? 'starter' : p.plan;
    var info = (S.plans || []).filter(function (x) { return x.id === pid; })[0];
    if (info && info.credits != null) {
      p.delta = Math.round(Number(info.credits) || 0) - Number(user.credits || 0);
      p.fromPlan = true;
      if (!p.delta) delete p.delta;
    } else toast('تعذّر قراءة رصيد الخطة، فلم يتغيّر الرصيد. عدّله يدوياً.', 'err');
  }

  function commit() {
    var c = U.sb();
    if (!c) return;
    var ids = Object.keys(S.pending).filter(function (k) {
      var p = S.pending[k];
      return staged(p);
    });
    if (!ids.length) return;
    S.saving = true;
    paintUsers();
    var chain = Promise.resolve();
    var failed = [];
    function call(fn, args) {
      chain = chain.then(function () {
        return c.rpc(fn, args).then(function (r) { if (r.error) failed.push(r.error.message); });
      });
    }
    ids.forEach(function (id) {
      var p = S.pending[id];
      // a paid month sets the plan, its end and the balance in one call; otherwise the plan and the credits as before
      if (p.month) {
        var u0 = (S.users || []).filter(function (x) { return x.id === id; })[0];
        var pay = p.pay || {};
        call('admin_plan_month', {
          p_user: id, p_plan: p.plan || (u0 && u0.plan), p_amount: pay.amount != null ? pay.amount : null,
          p_currency: pay.currency || null, p_method: pay.method || null, p_received_on: pay.received_on || null
        });
      } else {
        if (p.plan) call('admin_set_plan', { p_user: id, p_plan: p.plan });
        if (p.delta) call('admin_add_credits', { p_user: id, p_delta: p.delta });
        if ('since' in p || 'until' in p) {
          var per1 = (S.periods && S.periods[id]) || {};
          var since = 'since' in p ? fromYmd(p.since, per1.since) : (per1.since || null);
          var until = 'until' in p ? fromYmd(p.until, per1.until) : (per1.until || null);
          if (!until) failed.push('أدخل تاريخ نهاية الاشتراك.');
          else if (since && since >= until) failed.push('تاريخ النهاية يجب أن يأتي بعد البداية.');
          else call('admin_set_plan_dates', { p_user: id, p_since: since, p_until: until });
        }
      }
      if ('unpaid' in p) {
        var pp = (!p.unpaid && p.pay) || {};
        call('admin_set_unpaid', {
          p_user: id, p_unpaid: !!p.unpaid, p_amount: pp.amount != null ? pp.amount : null,
          p_currency: pp.currency || null, p_method: pp.method || null, p_received_on: pp.received_on || null
        });
      }
      if (p.status) call('admin_set_status', { p_user: id, p_status: p.status });
    });
    chain.catch(function (e) { failed.push(e && e.message ? e.message : 'خطأ'); }).then(function () {
      S.pending = {};
      S.saving = false;
      if (failed.length) toast('تعذر حفظ بعض التغييرات: ' + failed[0], 'err');
      else toast('تم حفظ التغييرات.');
      loadUsers();
    });
  }

  /* ---------- settings ---------- */
  function state(s, key) {
    var v = s[key];
    if (v === 'set') return badge('مضبوط', 'ok');
    if (v === 'empty' || v == null || v === '') return badge('غير مضبوط', 'warn');
    return '<span class="a-badge a-badge--val" dir="ltr">' + esc(v) + '</span>';
  }
  function field(s, key, label, type, ph, hint) {
    return '<label class="a-field"><span>' + label + ' ' + state(s, key) + '</span>' +
      '<input class="a-input" type="' + type + '" name="' + key + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') +
      // Chrome ignores autocomplete="off" on password fields and filled the site login password into the API key
      // (and the email into the field before it); "new-password" stops the fill, and the rest opt out as well
      (type === 'password' ? ' autocomplete="new-password"' : ' autocomplete="off"') +
      ' data-lpignore="true" data-1p-ignore' + (type === 'number' ? ' min="0" step="10"' : '') + ' dir="ltr" />' +
      (hint ? '<small>' + hint + '</small>' : '') +
      (type === 'password' && s[key] === 'set'
        ? '<span class="a-check"><input type="checkbox" name="' + key + '__clear" />امسح المفتاح الحالي عند الحفظ</span>'
        : '') +
      '</label>';
  }

  // image models the generate function supports; the value is the OpenRouter id
  var GEN_MODELS = [
    { id: 'google/gemini-nano-banana-3', label: 'Nano Banana 3 (Google)' },
    { id: 'bytedance-seed/seedream-5-5', label: 'Seedream 5.5 (ByteDance)' },
    { id: 'openai/gpt-image-2.6-sunburst', label: 'GPT Image 2.6 (OpenAI)' }
  ];
  function modelSelect(s, key, label, hint) {
    key = key || 'generation_model';
    label = label || 'موديل التوليد';
    var cur = s[key] || '';
    var opts = GEN_MODELS.map(function (m) {
      return '<option value="' + esc(m.id) + '"' + (m.id === cur ? ' selected' : '') + '>' + esc(m.label) + '</option>';
    });
    // an unset model stays a real choice, so the trial cannot inherit the app model by accident
    opts.unshift('<option value=""' + (cur ? '' : ' selected') + '>بدون اختيار</option>');
    // a value set earlier that is not in the list stays selectable, so saving never changes it by accident
    if (cur && !GEN_MODELS.some(function (m) { return m.id === cur })) opts.unshift('<option value="' + esc(cur) + '" selected>' + esc(cur) + '</option>');
    return '<label class="a-field"><span>' + label + '</span>' +
      '<select class="a-select a-select--wide" name="' + key + '" aria-label="' + label + '">' + opts.join('') + '</select>' +
      (hint ? '<small>' + hint + '</small>' : '') + '</label>';
  }
  // the cap only means something next to what it has already let through today
  function trialToday(s) {
    var cap = Number(String(s.trial_daily_cap == null ? '' : s.trial_daily_cap).replace(/[^0-9.-]/g, ''));
    if (!isFinite(cap)) cap = 30;
    var used = Number((S.stats && S.stats.trial_used_today) || 0);
    if (cap === 0) return 'التجربة متوقفة الآن · مستخدم اليوم ' + num(used) + ' صورة';
    return 'مستخدم اليوم ' + num(used) + ' من ' + num(cap) + ' صورة · يتجدد مع بداية اليوم بتوقيت القاهرة';
  }
  function viewSettings() {
    var s = (S.stats && S.stats.settings) || {};
    return pageHead('الإعدادات', 'المفاتيح تُحفظ في قاعدة البيانات ولا تُعاد إلى المتصفح. الحقول الفارغة لا تغيّر القيمة الحالية.') +
      '<form id="a-settings" class="a-settings" autocomplete="off">' +
        '<section class="a-card"><div class="a-card__head"><h2 class="a-h2">' + ico('sparkles') + 'التوليد</h2></div>' +
          '<div class="a-fields">' +
            modelSelect(s) +
            modelSelect(s, 'phone_model', 'موديل وضعيات الجوال', 'لوضعيات الجوال الثلاث وحدها. إن كان «بدون اختيار» تستخدم موديل التوليد مثل باقي الوضعيات.') +
            modelSelect(s, 'trial_model', 'موديل التجربة من برة', 'لتجربة الصفحة الرئيسية وحدها، منفصل عن موديل التطبيق. إن كان «بدون اختيار» تبقى التجربة مغلقة.') +
            field(s, 'trial_daily_cap', 'سقف التجربة اليومي (صورة في اليوم)', 'number', '30', 'أقصى عدد صور تجربة في اليوم لكل الموقع. 0 يعني إيقاف التجربة، والحد الأقصى 500.') +
            '<p class="a-muted a-trialcount">' + trialToday(s) + '</p>' +
            field(s, 'openrouter_api_key', 'مفتاح OpenRouter', 'password', 'sk-or-v1-...', 'يُستخدم للتوليد. اتركه فارغاً للإبقاء على المفتاح الحالي.') +
          '</div></section>' +
        '<section class="a-card"><div class="a-card__head"><h2 class="a-h2">' + ico('coins') + 'الحسابات الجديدة</h2></div>' +
          '<div class="a-fields">' +
            field(s, 'trial_credits', 'رصيد الترحيب عند إنشاء حساب', 'number', '150', 'يُمنح مرة واحدة لكل حساب جديد. هذا ليس حد التجربة من برة.') +
          '</div></section>' +
        '<div class="a-savebar is-on a-savebar--sticky"><span class="a-muted" id="a-settings-msg">احفظ لتطبيق التغييرات على كل المستخدمين.</span>' +
          '<div><button class="a-btn a-btn--primary" type="submit" disabled>' + ico('check') + 'حفظ الإعدادات</button></div></div>' +
      '</form>';
  }

  // The save button means "there are changes to save": it starts disabled, turns on the moment a field differs
  // from the value the page loaded, and goes back off when the field is put back or the settings are saved.
  function settingsDirtyWatch() {
    var sf = document.getElementById('a-settings');
    if (!sf) return;
    var btn = sf.querySelector('button[type=submit]');
    if (!btn) return;
    var keys = ['openrouter_api_key', 'generation_model', 'phone_model', 'trial_credits', 'trial_model', 'trial_daily_cap'];
    var snap = {};
    keys.forEach(function (k) { var el = sf.elements[k]; if (el) snap[k] = String(el.value == null ? '' : el.value); });
    var clear = sf.elements['openrouter_api_key__clear'];
    var clearSnap = clear ? !!clear.checked : false;
    function check() {
      var dirty = false;
      keys.forEach(function (k) {
        var el = sf.elements[k];
        if (el && String(el.value == null ? '' : el.value) !== snap[k]) dirty = true;
      });
      if (clear && !!clear.checked !== clearSnap) dirty = true;
      btn.disabled = !dirty;
      var bar = sf.querySelector('.a-savebar');
      if (bar) bar.classList.toggle('is-dirty', dirty);
    }
    sf.addEventListener('input', check);
    sf.addEventListener('change', check);
    check();
  }

  function saveSettings(sf) {
    var c = U.sb();
    if (!c) return;
    var msg = document.getElementById('a-settings-msg');
    var fields = ['openrouter_api_key', 'generation_model', 'phone_model', 'trial_credits', 'trial_model', 'trial_daily_cap'];
    var calls = [];
    var bad = '';
    fields.forEach(function (k) {
      var el = sf.elements[k];
      if (!el) return;
      // key fields are never filled from the server, so an empty one means "leave as is";
      // a key is cleared only through its own "clear" checkbox
      var clear = sf.elements[k + '__clear'];
      if (clear && clear.checked) { calls.push(c.rpc('admin_set_setting', { p_key: k, p_value: '' })); return; }
      var v = String(el.value == null ? '' : el.value).trim();
      // the model pickers save an empty value on purpose: "no model" is a real state for the trial
      if (v === '' && (k === 'trial_model' || k === 'generation_model' || k === 'phone_model')) { calls.push(c.rpc('admin_set_setting', { p_key: k, p_value: '' })); return; }
      if (v === '') return;
      if (k === 'trial_daily_cap') {
        var n = Number(v);
        if (!isFinite(n) || Math.floor(n) !== n || n < 0 || n > 500) { bad = 'سقف التجربة اليومي لازم يكون رقماً صحيحاً بين 0 و500.'; return; }
        v = String(n);
      }
      calls.push(c.rpc('admin_set_setting', { p_key: k, p_value: v }));
    });
    if (bad) { if (msg) msg.textContent = bad; toast(bad, 'err'); return; }
    var btn = sf.querySelector('button[type=submit]');
    btn.disabled = true;
    btn.innerHTML = '<span class="a-spin"></span>جارٍ الحفظ...';
    Promise.all(calls).then(function (res) {
      var err = (res || []).filter(function (r) { return r && r.error; })[0];
      if (err) throw err.error;
      toast('تم حفظ الإعدادات.');
      btn.disabled = true;
      setTimeout(function () { boot(); }, 600);
    }).catch(function (e) {
      btn.disabled = false;
      btn.innerHTML = ico('check') + 'حفظ الإعدادات';
      if (msg) msg.textContent = 'فشل الحفظ: ' + (e && e.message ? e.message : 'خطأ');
      toast('فشل حفظ الإعدادات.', 'err');
    });
  }

  /* ---------- plans ---------- */
  // The plans the studio sells, as rows in public.plans. Saving here writes the plan itself: it does not
  // touch any account's plan or credits (that is still the users page). The pricing page, billing and the
  // app sidebar read the active rows (usePlans() in src/cloud.ts), with src/data.ts only as their fallback.
  var PLAN_EMPTY = { id: '', name: '', latin: '', blurb: '', monthly: 0, yearly: 0, currency: 'USD', credits: 0, featured: false, active: true, sort: 0, prices: {} };
  // the countries with their own price; any other country sees the plan's own price and currency
  var PLAN_COUNTRIES = [{ id: 'SA', cur: 'SAR', name: 'السعودية', unit: 'ر.س' }, { id: 'EG', cur: 'EGP', name: 'مصر', unit: 'ج.م' }];
  function localPrice(p, c) {
    var v = p && p.prices && p.prices[c];
    return v && Number(v.monthly) > 0 ? { monthly: Number(v.monthly), yearly: Number(v.yearly) || 0 } : null;
  }

  function paintMain() {
    var m = document.getElementById('a-main');
    if (m) m.innerHTML = '<div class="a-rise">' + view() + '</div>';
    paintModal();
  }

  // The plan form opens in a popup over the page. It lives in #a-modal-slot, outside .a-rise,
  // whose transform animation would otherwise pin a position:fixed child to the page instead of the screen.
  function paintModal() {
    var slot = document.getElementById('a-modal-slot');
    if (!slot) return;
    var isPlan = S.view === 'plans' && !!S.planEdit, isAcc = S.view === 'accounts' && !!S.accModal;
    var isMonth = S.view === 'users' && !!S.monthModal;
    var open = isPlan || isAcc || isMonth;
    var wasOpen = !!slot.firstChild;
    slot.innerHTML = open
      ? '<div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="' + (isPlan ? 'a-plan-title' : 'a-modal-title') + '">' +
          '<button class="a-modal__scrim" type="button" data-act="modal-cancel" aria-label="إغلاق" tabindex="-1"></button>' +
          '<div class="a-modal__box">' + (isPlan ? planForm(S.planEdit) : isMonth ? monthForm() : accForm()) + '</div></div>'
      : '';
    document.body.style.overflow = open ? 'hidden' : (S.drawer ? 'hidden' : '');
    if (open && !wasOpen) {
      var f = slot.querySelector(S.modalFocus || 'form input, form select');
      if (f) f.focus({ preventScroll: true });
    }
    if (!open && wasOpen && S.modalFrom) {
      var back = document.querySelector(S.modalFrom);
      if (back) back.focus({ preventScroll: true });
      S.modalFrom = '';
    }
  }

  // opens a popup and remembers what to focus inside it and which button to return focus to
  function openModal(from, focus) { S.modalFrom = from; S.modalFocus = focus || ''; paintModal(); }
  function closeModal() { S.planEdit = null; S.accModal = null; S.monthModal = null; paintModal(); }

  function loadPlans() {
    if (!U.sb()) return;
    return U.sb().rpc('admin_plans_list').then(function (r) {
      if (r.error) { S.plans = []; S.plansErr = r.error.message; }
      else { S.plans = r.data || []; S.plansErr = ''; }
      if (S.view === 'plans') paintMain();
      if (S.view === 'users') paintUsers();
    });
  }

  function planSubs(id) {
    var ids = (id === 'starter') ? ['starter', 'free'] : [id]; return (S.users || []).filter(function (u) { return ids.indexOf(u.plan) > -1; }).length;
  }

  function planRow(p) {
    var cur = esc(p.currency || 'USD');
    return '<tr>' +
      '<td class="a-plancell"><b>' + esc(p.name || p.id) + '</b><div class="a-cell-sub" title="' + esc((p.latin || '') + (p.blurb ? ' · ' + p.blurb : '')) + '">' + esc(p.latin || '') + (p.blurb ? ' · ' + esc(p.blurb) : '') + '</div></td>' +
      '<td><span class="a-code" dir="ltr">' + esc(p.id) + '</span></td>' +
      '<td class="num" dir="ltr">' + cur + ' ' + num(p.monthly) +
        PLAN_COUNTRIES.map(function (c) { var l = localPrice(p, c.id); return l ? '<div class="a-cell-sub">' + c.cur + ' ' + num(l.monthly) + '</div>' : ''; }).join('') + '</td>' +
      '<td class="num" dir="ltr">' + cur + ' ' + num(p.yearly) +
        PLAN_COUNTRIES.map(function (c) { var l = localPrice(p, c.id); return l ? '<div class="a-cell-sub">' + c.cur + ' ' + num(l.yearly) + '</div>' : ''; }).join('') + '</td>' +
      '<td class="num" dir="ltr">' + num(p.credits) + '</td>' +
      '<td class="num" dir="ltr">' + num(planSubs(p.id)) + '</td>' +
      '<td>' + (p.active ? badge('مفعّلة', 'ok') : badge('مؤرشفة')) + (p.featured ? ' ' + badge('مميّزة', 'accent') : '') + '</td>' +
      '<td class="num"><button class="a-btn a-btn--sm a-btn--ghost" data-act="plan-edit" data-id="' + esc(p.id) + '">تعديل</button></td>' +
    '</tr>';
  }

  function viewPlans() {
    var head = pageHead('الخطط',
      'الباقات التي يبيعها الاستوديو. الحفظ هنا يغيّر صفحة الأسعار وصفحة الرصيد والشريط الجانبي في التطبيق عند تحميلها التالي، ولا يغيّر باقة أي حساب ولا رصيده.',
      '<button class="a-btn a-btn--primary" data-act="plan-new">' + ico('plus') + 'خطة جديدة</button>');
    if (S.plans === null || S.plans === undefined) { loadPlans(); return head + '<div class="a-loading"><span class="a-spin a-spin--lg"></span>جارٍ التحميل...</div>'; }
    if (S.plansErr) return head + '<div class="a-alert" role="alert">' + ico('alert') + '<span>' + esc(S.plansErr) + '</span></div>';
    var list = S.plans.length
      ? '<div class="a-tablewrap"><table class="a-table"><thead><tr><th>الخطة</th><th>المعرّف</th><th>شهري</th><th>سنوي</th><th>الرصيد الشهري</th><th>المشتركون</th><th>الحالة</th><th></th></tr></thead><tbody>' +
        S.plans.map(planRow).join('') + '</tbody></table></div>'
      : empty('receipt', 'لا خطط بعد', 'أضف أول خطة، وستظهر هنا وفي أي شاشة تقرأ الخطط.');
    return head +
      '<section class="a-card"><div class="a-card__head"><h2 class="a-h2">' + ico('receipt') + 'الخطط (' + S.plans.length + ')</h2></div>' +
      '<div class="a-card__flush">' + list + '</div></section>';
  }

  function inp(key, label, type, ph, hint, val, ltr) {
    var has = val !== '' && val !== null && val !== undefined;
    return '<label class="a-field"><span>' + label + '</span>' +
      '<input class="a-input" type="' + type + '" name="' + key + '"' +
      (has ? ' value="' + esc(String(val)) + '"' : '') +
      (ph ? ' placeholder="' + esc(ph) + '"' : '') +
      (ltr ? ' dir="ltr"' : '') +
      (type === 'number' ? ' min="0" step="any"' : '') +
      ' autocomplete="off" data-lpignore="true" data-1p-ignore />' +
      (hint ? '<small>' + hint + '</small>' : '') + '</label>';
  }

  function planForm(f) {
    var editing = !!(f && f.id && (S.plans || []).some(function (x) { return x.id === f.id; }));
    var v = f || PLAN_EMPTY;
    var box = function (key, label, on) {
      return '<label class="a-check"><input type="checkbox" name="' + key + '"' + (on ? ' checked' : '') + ' /><span>' + label + '</span></label>';
    };
    return '<section class="a-card" id="a-plan-card"><div class="a-card__head"><h2 class="a-h2" id="a-plan-title">' + ico(editing ? 'settings' : 'plus') + (editing ? 'تعديل خطة' : 'خطة جديدة') + '</h2>' +
        '<button type="button" class="a-btn a-btn--sm a-btn--ghost" data-act="plan-cancel">إلغاء</button></div>' +
      '<form class="a-form a-settings" id="a-plan-form" novalidate>' +
        '<div class="a-fields">' +
          inp('id', 'المعرّف', 'text', 'pro', editing ? 'لا يمكن تغييره بعد الإنشاء.' : 'حروف إنجليزية صغيرة بلا مسافات، مثل pro أو business.', v.id, true) +
          inp('name', 'الاسم بالعربية', 'text', 'الاحترافية', '', v.name) +
          inp('latin', 'الاسم اللاتيني', 'text', 'Pro', '', v.latin) +
          inp('blurb', 'سطر الوصف', 'text', 'للمتاجر الصغيرة', '', v.blurb) +
          inp('monthly', 'السعر الشهري (باقي الدول)', 'number', '20', '', v.monthly, true) +
          inp('yearly', 'السعر السنوي (باقي الدول)', 'number', '180', 'سعر السنة كاملة. يُحسب من الشهري والخصم، أو اكتبه فيُحسب الشهري.', v.yearly, true) +
          inp('discount', 'خصم السنوي %', 'number', '25', 'لا يُحفظ: يُستنتج من السعرين، ويعيد حساب السنوي في كل الدول إذا غيّرته.', planDiscount(v), true) +
          inp('currency', 'العملة (باقي الدول)', 'text', 'USD', 'ثلاثة أحرف، مثل USD.', v.currency, true) +
        '</div>' +
        '<p class="a-plan-note">سعر كل دولة بعملتها. اتركه فارغاً لتُعرض هذه الخطة فيها بسعر باقي الدول.</p>' +
        '<div class="a-fields">' +
          PLAN_COUNTRIES.map(function (c) {
            var l = localPrice(v, c.id), k = c.id.toLowerCase();
            return inp(k + '_monthly', 'الشهري في ' + c.name + ' (' + c.unit + ')', 'number', '', '', l ? l.monthly : '', true) +
              inp(k + '_yearly', 'السنوي في ' + c.name + ' (' + c.unit + ')', 'number', '', '', l ? l.yearly : '', true);
          }).join('') +
        '</div>' +
        '<div class="a-fields">' +
          inp('credits', 'الرصيد الشهري', 'number', '1200', 'كم رصيداً يحصل عليه المشترك كل شهر.', v.credits, true) +
          inp('sort', 'الترتيب', 'number', '1', 'الأصغر يظهر أولاً.', v.sort, true) +
        '</div>' +
        '<div class="a-fields">' + box('featured', 'خطة مميّزة', v.featured) + box('active', 'مفعّلة للبيع', v.active) + '</div>' +
        '<div class="a-pagehead__actions"><button class="a-btn a-btn--primary" type="submit">' + ico('check') + 'حفظ الخطة</button>' +
          (editing ? '<button type="button" class="a-btn a-btn--danger-ghost" data-act="plan-delete" data-id="' + esc(v.id) + '">حذف</button>' : '') +
        '</div>' +
      '</form></section>';
  }

  // yearly is the price of a whole year; the discount is how far it sits below 12 monthly payments
  function round2(n) { return Math.round(n * 100) / 100; }
  function planDiscount(v) {
    var m = Number(v && v.monthly) || 0, y = Number(v && v.yearly) || 0;
    if (m <= 0) return '';
    return round2((1 - y / (m * 12)) * 100);
  }
  function planCalc(input) {
    var f = input.form, el = f.elements;
    var m = Number(el.monthly.value), y = Number(el.yearly.value), d = Number(el.discount.value) || 0;
    var k = 1 - d / 100;
    if (input.name === 'monthly' || input.name === 'discount') {
      if (el.monthly.value !== '' && m >= 0 && k >= 0) el.yearly.value = round2(m * 12 * k);
    } else if (input.name === 'yearly') {
      if (el.yearly.value !== '' && y >= 0 && k > 0) el.monthly.value = round2(y / (12 * k));
    }
    // each country's pair follows the same discount
    PLAN_COUNTRIES.forEach(function (c) {
      var mk = c.id.toLowerCase() + '_monthly', yk = c.id.toLowerCase() + '_yearly';
      var lm = el[mk], ly = el[yk];
      if (!lm || !ly) return;
      if ((input.name === mk || input.name === 'discount') && lm.value !== '' && Number(lm.value) >= 0 && k >= 0) ly.value = round2(Number(lm.value) * 12 * k);
      else if (input.name === yk && ly.value !== '' && Number(ly.value) >= 0 && k > 0) lm.value = round2(Number(ly.value) / (12 * k));
    });
  }

  function planArgs(el) {
    var g = function (k) { return el.elements[k] ? el.elements[k].value.trim() : ''; };
    return {
      p_id: g('id'), p_name: g('name'), p_latin: g('latin'), p_blurb: g('blurb'),
      p_monthly: Number(g('monthly') || 0), p_yearly: Number(g('yearly') || 0),
      p_currency: (g('currency') || 'USD').toUpperCase(),
      p_credits: Math.round(Number(g('credits') || 0)),
      // the form has no field for features yet, so an edit keeps the list the plan already has
      p_features: (S.planEdit && Array.isArray(S.planEdit.features)) ? S.planEdit.features : [],
      p_featured: !!(el.elements.featured && el.elements.featured.checked),
      p_active: !!(el.elements.active && el.elements.active.checked),
      p_sort: Math.round(Number(g('sort') || 0)),
      // an empty monthly price means no local price in that country
      p_prices: PLAN_COUNTRIES.reduce(function (o, c) {
        var k = c.id.toLowerCase(), m = Number(g(k + '_monthly') || 0);
        if (m > 0) o[c.id] = { currency: c.cur, monthly: m, yearly: Number(g(k + '_yearly') || 0) };
        return o;
      }, {})
    };
  }

  function savePlan(el) {
    var btn = el.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="a-spin"></span>جارٍ الحفظ...'; }
    var a = planArgs(el);
    U.sb().rpc('admin_plan_save', a).then(function (r) {
      if (btn) { btn.disabled = false; btn.innerHTML = ico('check') + 'حفظ الخطة'; }
      if (r.error) { toast('تعذّر حفظ الخطة: ' + r.error.message, 'err'); return; }
      toast('حُفظت الخطة ' + a.p_id);
      S.planEdit = null;
      loadPlans();
    }).catch(function () {
      if (btn) { btn.disabled = false; btn.innerHTML = ico('check') + 'حفظ الخطة'; }
      toast('تعذّر حفظ الخطة.', 'err');
    });
  }

  function deletePlan(id) {
    U.sb().rpc('admin_plan_delete', { p_id: id }).then(function (r) {
      if (r.error) { toast('تعذّر حذف الخطة: ' + r.error.message, 'err'); return; }
      var d = r.data || {};
      if (!d.ok) {
        toast('الخطة عليها ' + d.subscribers + ' مشترك، فلم تُحذف. أرشفها بإيقاف «مفعّلة للبيع».', 'err');
        return;
      }
      toast('حُذفت الخطة ' + id);
      S.planEdit = null;
      loadPlans();
    });
  }

  /* ---------- accounts: income, expenses and profit by month, in one base currency ---------- */
  // Rows keep their own currency; acc_settings gives the base currency and the rate of every other one
  // (rates.USD = 50 means 1 USD = 50 base units). A currency with no rate is left out of the totals and named
  // in a warning, never guessed. The generation cost comes from job_costs (USD) and counts as an expense.
  var MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var EXP_CATS = [['ai', 'الذكاء الاصطناعي وواجهات API'], ['hosting', 'الاستضافة والخوادم'], ['marketing', 'التسويق والإعلانات'],
    ['salaries', 'الرواتب والأتعاب'], ['tools', 'الأدوات والاشتراكات'], ['fees', 'رسوم الدفع والبنوك'], ['other', 'أخرى']];
  var PAY_METHODS = [['bank', 'تحويل بنكي'], ['card', 'بطاقة'], ['wallet', 'محفظة إلكترونية'], ['cash', 'نقداً'], ['other', 'أخرى']];
  var CHART_IN = '#2b8f65', CHART_OUT = '#b4462a'; // chart-only steps, checked for colour-blind separation

  function pairLabel(list, k) { var x = list.filter(function (p) { return p[0] === k; })[0]; return x ? x[1] : (k || '—'); }
  function monthKey(d) {
    var x = d ? new Date(d) : new Date();
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0');
  }
  function monthLabel(key) {
    var p = String(key || '').split('-');
    return (MONTHS_AR[Number(p[1] || 1) - 1] || '') + ' ' + (p[0] || '');
  }
  function round2(n) { return Math.round(Number(n || 0) * 100) / 100; }
  function money(v, cur) { return (cur || 'USD') + ' ' + Number(round2(v)).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function todayIso() { return new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function monthDefaultDate() { return S.accMonth && S.accMonth !== monthKey() ? S.accMonth + '-01' : todayIso(); }

  function accBase() { return String((S.acc && S.acc.settings && S.acc.settings.base_currency) || 'EGP').toUpperCase(); }
  function accRates() { return (S.acc && S.acc.settings && S.acc.settings.rates) || {}; }
  function accRate(cur) {
    cur = String(cur || 'USD').toUpperCase();
    if (cur === accBase()) return 1;
    var r = Number(accRates()[cur]);
    return r > 0 ? r : null;
  }
  // amount in the base currency; a currency with no rate adds 0 and is noted in miss
  function toBase(amount, cur, miss) {
    var a = Number(amount || 0);
    if (!a) return 0;
    var r = accRate(cur);
    if (r === null) { miss[String(cur || 'USD').toUpperCase()] = 1; return 0; }
    return a * r;
  }
  function sumMap(map, miss) {
    var t = 0;
    Object.keys(map || {}).forEach(function (c) { t += toBase(map[c], c, miss); });
    return t;
  }

  function loadAccounts() {
    if (!U.sb()) return;
    if (!S.accMonth) S.accMonth = monthKey();
    return U.sb().rpc('admin_accounts_report', { p_month: S.accMonth + '-01' }).then(function (r) {
      if (r.error) { S.acc = null; S.accErr = r.error.message; }
      else { S.acc = r.data || {}; S.accErr = ''; }
      if (S.view === 'accounts') paintMain();
    });
  }

  // the chosen month, worked out in the base currency
  function accMonthPL() {
    var a = S.acc || {}, miss = {};
    var income = (a.income || []).reduce(function (t, i) { return t + toBase(i.amount, i.currency, miss); }, 0);
    var orders = toBase(a.orders_usd, 'USD', miss);
    var cats = {};
    (a.expenses || []).forEach(function (e) {
      var k = e.category || 'other';
      cats[k] = (cats[k] || 0) + toBase(e.amount, e.currency, miss);
    });
    var ai = toBase(a.ai_cost_usd, 'USD', miss);
    var spent = Object.keys(cats).reduce(function (t, k) { return t + cats[k]; }, 0) + ai;
    var revenue = income + orders;
    var net = revenue - spent;
    return { income: income, orders: orders, revenue: revenue, cats: cats, ai: ai, spent: spent, net: net,
      margin: revenue > 0 ? (net / revenue) * 100 : null, miss: Object.keys(miss) };
  }
  function accTrend() {
    var miss = {};
    var rows = ((S.acc && S.acc.trend) || []).map(function (m) {
      var inc = sumMap(m.income, miss) + toBase(m.orders_usd, 'USD', miss);
      var out = sumMap(m.expenses, miss) + toBase(m.ai_cost_usd, 'USD', miss);
      return { month: m.month, income: inc, spent: out, net: inc - out };
    });
    return { rows: rows, miss: Object.keys(miss) };
  }

  function signed(v, cur) {
    var n = round2(v);
    return '<span class="' + (n < 0 ? 'a-neg' : '') + '">' + (n < 0 ? '−' : '') + money(Math.abs(n), cur) + '</span>';
  }

  function accKpis(pl) {
    var a = S.acc || {}, base = accBase();
    var nIn = (a.income || []).length + Number(a.orders_count || 0);
    return '<div class="a-stats">' +
      stat('الدخل', money(pl.revenue, base), num(nIn) + ' دفعة في ' + esc(monthLabel(S.accMonth)), 'coins') +
      stat('المصروفات', money(pl.spent, base), 'تشمل تكلفة توليد الصور', 'receipt') +
      stat('تكلفة التوليد', money(pl.ai, base),
        'USD ' + num(round2(a.ai_cost_usd)) + ' · ' + num(a.ai_images) + ' صورة · ' + num(a.credits_spent) + ' رصيد مستهلك', 'sparkles') +
      '<div class="a-stat"><div class="a-stat__top"><span class="a-stat__label">صافي الربح</span><span class="a-stat__ico">' + ico('activity') + '</span></div>' +
        '<div class="a-stat__value" dir="ltr">' + signed(pl.net, base) + '</div>' +
        '<div class="a-stat__sub">' + (pl.margin === null ? 'لا دخل في هذا الشهر' : 'هامش الربح ' + num(Math.round(pl.margin)) + '%') + '</div></div>' +
    '</div>';
  }

  function accStatement(pl) {
    var base = accBase(), a = S.acc || {};
    var line = function (label, v, cls, sub) {
      return '<tr class="' + (cls || '') + '"><td>' + label + (sub ? '<div class="a-cell-sub">' + sub + '</div>' : '') + '</td><td class="num" dir="ltr">' + signed(v, base) + '</td></tr>';
    };
    var pct = function (v) { return pl.spent > 0 ? num(Math.round((v / pl.spent) * 100)) + '% من المصروفات' : ''; };
    var rows = '<tr class="a-pl__group"><td colspan="2">الإيرادات</td></tr>' +
      line('دخل مسجّل', pl.income, 'a-pl__item', num((a.income || []).length) + ' دفعة') +
      (Number(a.orders_usd) > 0 ? line('طلبات مدفوعة عبر الموقع', pl.orders, 'a-pl__item', num(a.orders_count) + ' طلب') : '') +
      line('إجمالي الإيرادات', pl.revenue, 'a-pl__total') +
      '<tr class="a-pl__group"><td colspan="2">المصروفات</td></tr>' +
      line('تكلفة توليد الصور', pl.ai, 'a-pl__item', pct(pl.ai)) +
      EXP_CATS.filter(function (c) { return pl.cats[c[0]]; }).map(function (c) {
        return line(esc(c[1]), pl.cats[c[0]], 'a-pl__item', pct(pl.cats[c[0]]));
      }).join('') +
      line('إجمالي المصروفات', pl.spent, 'a-pl__total') +
      line('صافي الربح', pl.net, 'a-pl__net', pl.margin === null ? '' : 'هامش ' + num(Math.round(pl.margin)) + '%');
    return '<section class="a-card"><div class="a-card__head"><h2 class="a-h2">' + ico('receipt') + 'قائمة الدخل · ' + esc(monthLabel(S.accMonth)) + '</h2></div>' +
      '<div class="a-card__flush"><div class="a-tablewrap"><table class="a-table a-pl"><tbody>' + rows + '</tbody></table></div></div></section>';
  }

  function accChart() {
    var tr = accTrend(), rows = tr.rows, base = accBase();
    if (!rows.length) return '';
    var W = 720, H = 240, L = 56, R = 8, T = 12, B = 28;
    var max = rows.reduce(function (m, r) { return Math.max(m, r.income, r.spent); }, 0);
    var step = (function () { if (!max) return 1; var raw = max / 4, p = Math.pow(10, Math.floor(Math.log10(raw))); var f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; })();
    var top = step * 4;
    var y = function (v) { return T + (H - T - B) * (1 - v / top); };
    var gw = (W - L - R) / rows.length, bw = Math.max(4, Math.min(18, (gw - 10) / 2));
    var compact = function (v) { return v >= 1e6 ? round2(v / 1e6) + 'M' : v >= 1e3 ? round2(v / 1e3) + 'K' : String(round2(v)); };
    var bar = function (x, v, color) {
      if (v <= 0) return '';
      var y0 = y(0), y1 = Math.min(y(v), y0 - 2), r = Math.min(4, (y0 - y1) / 2, bw / 2);
      return '<path fill="' + color + '" d="M' + x + ' ' + y0 + 'V' + (y1 + r) + 'Q' + x + ' ' + y1 + ' ' + (x + r) + ' ' + y1 +
        'H' + (x + bw - r) + 'Q' + (x + bw) + ' ' + y1 + ' ' + (x + bw) + ' ' + (y1 + r) + 'V' + y0 + 'Z"/>';
    };
    var grid = '';
    for (var i = 0; i <= 4; i++) {
      var gy = y(step * i);
      grid += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + gy + '" y2="' + gy + '" class="a-chart__grid"/>' +
        '<text x="' + (L - 8) + '" y="' + (gy + 4) + '" text-anchor="end" class="a-chart__axis">' + compact(step * i) + '</text>';
    }
    var marks = rows.map(function (r, idx) {
      var gx = L + idx * gw, cx = gx + gw / 2;
      var mm = Number(String(r.month).split('-')[1] || 1);
      return '<g>' + bar(cx - bw - 1, r.income, CHART_IN) + bar(cx + 1, r.spent, CHART_OUT) +
        '<text x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle" class="a-chart__axis">' + esc(MONTHS_AR[mm - 1] || '') + '</text>' +
        '<rect class="a-chart__hit" x="' + gx + '" y="' + T + '" width="' + gw + '" height="' + (H - T - B) + '" data-tm="' + idx + '" tabindex="0" ' +
          'aria-label="' + esc(monthLabel(r.month) + ': الدخل ' + money(r.income, base) + '، المصروفات ' + money(r.spent, base) + '، الصافي ' + money(r.net, base)) + '"/></g>';
    }).join('');
    var tableRows = rows.slice().reverse().map(function (r) {
      return '<tr><td>' + esc(monthLabel(r.month)) + '</td><td class="num" dir="ltr">' + money(r.income, base) + '</td><td class="num" dir="ltr">' + money(r.spent, base) + '</td><td class="num" dir="ltr">' + signed(r.net, base) + '</td></tr>';
    }).join('');
    return '<section class="a-card"><div class="a-card__head"><h2 class="a-h2">' + ico('activity') + 'آخر 12 شهراً</h2>' +
        '<div class="a-legend"><span><i style="background:' + CHART_IN + '"></i>الدخل</span><span><i style="background:' + CHART_OUT + '"></i>المصروفات</span></div></div>' +
      '<div class="a-card__pad"><div class="a-chart" id="a-chart">' +
        '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="الدخل والمصروفات لآخر 12 شهراً بعملة ' + esc(base) + '" dir="ltr">' + grid + marks + '</svg>' +
        '<div class="a-chart__tip" id="a-chart-tip" hidden></div></div>' +
      '<details class="a-chart__table"><summary>عرض الأرقام جدولاً</summary><div class="a-tablewrap"><table class="a-table"><thead><tr><th>الشهر</th><th>الدخل</th><th>المصروفات</th><th>الصافي</th></tr></thead><tbody>' + tableRows + '</tbody></table></div></details>' +
      '</div></section>';
  }
  function chartTip(target, show) {
    var tip = document.getElementById('a-chart-tip'), box = document.getElementById('a-chart');
    if (!tip || !box) return;
    if (!show) { tip.hidden = true; return; }
    var r = accTrend().rows[Number(target.getAttribute('data-tm'))];
    if (!r) return;
    var base = accBase();
    tip.innerHTML = '<b>' + esc(monthLabel(r.month)) + '</b>' +
      '<span><i style="background:' + CHART_IN + '"></i>الدخل <em dir="ltr">' + money(r.income, base) + '</em></span>' +
      '<span><i style="background:' + CHART_OUT + '"></i>المصروفات <em dir="ltr">' + money(r.spent, base) + '</em></span>' +
      '<span>الصافي <em dir="ltr">' + signed(r.net, base) + '</em></span>';
    tip.hidden = false;
    var b = box.getBoundingClientRect(), t = target.getBoundingClientRect();
    var x = t.left - b.left + t.width / 2;
    tip.style.left = Math.max(8, Math.min(b.width - tip.offsetWidth - 8, x - tip.offsetWidth / 2)) + 'px';
  }

  function delBtn(act, id) {
    var armed = S.accDel === act + ':' + id;
    return '<button class="a-btn a-btn--sm a-btn--danger-ghost' + (armed ? ' is-armed' : '') + '" data-act="' + act + '" data-id="' + esc(id) + '">' + (armed ? 'تأكيد الحذف' : 'حذف') + '</button>';
  }
  function inBase(amount, cur) {
    var c = String(cur || 'USD').toUpperCase();
    if (c === accBase()) return '';
    var r = accRate(c);
    return '<div class="a-cell-sub" dir="ltr">' + (r === null ? 'لا سعر صرف' : '≈ ' + money(Number(amount || 0) * r, accBase())) + '</div>';
  }

  function accIncomeCard() {
    var list = (S.acc && S.acc.income) || [];
    var body = list.length
      ? '<div class="a-tablewrap"><table class="a-table"><thead><tr><th>التاريخ</th><th>البيان</th><th>الخطة</th><th>الطريقة</th><th>المبلغ</th><th></th></tr></thead><tbody>' +
        list.map(function (i) {
          var id = String(i.id || '');
          return '<tr><td class="num" dir="ltr">' + esc(i.received_on || '') + '</td>' +
            '<td><b>' + esc(i.label || '') + '</b>' + (i.note ? '<div class="a-cell-sub">' + esc(i.note) + '</div>' : '') + '</td>' +
            '<td>' + (i.plan ? '<span class="a-code" dir="ltr">' + esc(i.plan) + '</span>' : '—') + '</td>' +
            '<td>' + esc(pairLabel(PAY_METHODS, i.method)) + '</td>' +
            '<td class="num" dir="ltr">' + money(i.amount, String(i.currency || 'USD').toUpperCase()) + inBase(i.amount, i.currency) + '</td>' +
            '<td class="num"><button class="a-btn a-btn--sm a-btn--ghost" data-act="inc-edit" data-id="' + esc(id) + '">تعديل</button> ' + delBtn('inc-delete', id) + '</td></tr>';
        }).join('') + '</tbody></table></div>'
      : empty('coins', 'لا دخل مسجّلاً في هذا الشهر', 'سجّل كل دفعة تصلك: من العميل، والمبلغ، وطريقة الدفع.');
    return '<section class="a-card"><div class="a-card__head"><h2 class="a-h2">' + ico('coins') + 'الدخل المسجّل</h2>' +
      '<button class="a-btn a-btn--primary a-btn--sm" data-act="inc-new">' + ico('plus') + 'دخل جديد</button></div>' +
      '<div class="a-card__flush">' + body + '</div></section>';
  }

  function accExpenseCard() {
    var list = (S.acc && S.acc.expenses) || [];
    var body = list.length
      ? '<div class="a-tablewrap"><table class="a-table"><thead><tr><th>التاريخ</th><th>البند</th><th>التصنيف</th><th>المبلغ</th><th></th></tr></thead><tbody>' +
        list.map(function (e) {
          var id = String(e.id || '');
          var when = e.recurring
            ? badge('شهري', 'accent') + '<div class="a-cell-sub">منذ ' + esc(monthLabel(String(e.spent_on || '').slice(0, 7))) + (e.ended_on ? ' حتى ' + esc(monthLabel(String(e.ended_on).slice(0, 7))) : '') + '</div>'
            : '<span dir="ltr">' + esc(e.spent_on || '') + '</span>';
          return '<tr><td>' + when + '</td>' +
            '<td><b>' + esc(e.label || '') + '</b>' + (e.note ? '<div class="a-cell-sub">' + esc(e.note) + '</div>' : '') + '</td>' +
            '<td>' + esc(pairLabel(EXP_CATS, e.category || 'other')) + '</td>' +
            '<td class="num" dir="ltr">' + money(e.amount, String(e.currency || 'USD').toUpperCase()) + inBase(e.amount, e.currency) + '</td>' +
            '<td class="num"><button class="a-btn a-btn--sm a-btn--ghost" data-act="exp-edit" data-id="' + esc(id) + '">تعديل</button> ' + delBtn('exp-delete', id) + '</td></tr>';
        }).join('') + '</tbody></table></div>'
      : empty('receipt', 'لا مصروفات في هذا الشهر', 'سجّل المصروفات، واجعل المتكرر منها شهرياً ليُحسب كل شهر تلقائياً.');
    var aiNote = Number((S.acc && S.acc.ai_cost_usd) || 0) > 0
      ? '<div class="a-card__foot a-muted">تكلفة توليد الصور (USD ' + num(round2(S.acc.ai_cost_usd)) + ') تُحسب تلقائياً من سجل التوليد، فلا تُسجّلها هنا.</div>' : '';
    return '<section class="a-card"><div class="a-card__head"><h2 class="a-h2">' + ico('receipt') + 'المصروفات</h2>' +
      '<button class="a-btn a-btn--primary a-btn--sm" data-act="exp-new">' + ico('plus') + 'مصروف جديد</button></div>' +
      '<div class="a-card__flush">' + body + '</div>' + aiNote + '</section>';
  }

  function viewAccounts() {
    var base = S.acc ? accBase() : '';
    var head = pageHead('الحسابات',
      'دخل الاستوديو ومصروفاته وصافي ربحه بالشهر' + (base ? '، محسوبة بعملة ' + esc(base) : '') + '.',
      '<input class="a-input a-input--month" type="month" id="a-acc-month" value="' + esc(S.accMonth || monthKey()) + '" dir="ltr" aria-label="الشهر" />' +
      '<button class="a-btn a-btn--secondary" data-act="fx-edit">' + ico('settings') + 'أسعار الصرف</button>' +
      '<button class="a-btn a-btn--secondary" data-act="acc-csv">' + ico('receipt') + 'تنزيل CSV</button>');
    if (S.accErr) {
      var hint = /admin_accounts_report|function/i.test(S.accErr) ? ' شغّل ملف supabase/sql/2026-12-20-accounts-system.sql في Supabase أولاً.' : '';
      return head + '<div class="a-alert" role="alert">' + ico('alert') + '<span>' + esc(S.accErr) + esc(hint) + '</span></div>';
    }
    if (S.acc === null || S.acc === undefined) {
      loadAccounts();
      return head + '<div class="a-loading"><span class="a-spin a-spin--lg"></span>جارٍ التحميل...</div>';
    }
    if (S.plans === null || S.plans === undefined) loadPlans();
    var pl = accMonthPL();
    var miss = pl.miss.concat(accTrend().miss).filter(function (c, i, all) { return all.indexOf(c) === i; });
    var warn = miss.length
      ? '<div class="a-alert a-alert--warn" role="status">' + ico('alert') + '<span>لا يوجد سعر صرف لـ ' + esc(miss.join('، ')) + ' إلى ' + esc(accBase()) +
        '، فلم تُحسب مبالغها في الإجماليات. <button type="button" class="a-link" data-act="fx-edit">أضف السعر</button></span></div>'
      : '';
    return head + warn + accKpis(pl) + '<div class="a-grid a-grid--acc">' + accStatement(pl) + accChart() + '</div>' + accIncomeCard() + accExpenseCard();
  }

  /* ---------- accounts: the popup forms ---------- */
  function sel(key, label, opts, val, hint) {
    return '<label class="a-field"><span>' + label + '</span><select class="a-select a-select--wide" name="' + key + '">' +
      opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val || '') ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') +
      '</select>' + (hint ? '<small>' + hint + '</small>' : '') + '</label>';
  }
  function modalHead(title) {
    return '<div class="a-card__head"><h2 class="a-h2" id="a-modal-title">' + title + '</h2>' +
      '<button type="button" class="a-btn a-btn--sm a-btn--ghost" data-act="modal-cancel">إلغاء</button></div>';
  }
  /* «شهر مدفوع»: what was paid, pre-filled with the plan's price; it becomes an income row when the month is saved
     (admin_plan_month). The month itself still waits for حفظ التغييرات like every change in the table. */
  var MONTH_CURS = ['USD', 'SAR', 'EGP'];
  function planPriceIn(planId, cur) {
    var p = (S.plans || []).filter(function (x) { return x.id === planId; })[0];
    if (!p) return '';
    if (cur === (p.currency || 'USD')) return Number(p.monthly) || 0;
    var c = PLAN_COUNTRIES.filter(function (x) { return x.cur === cur; })[0];
    var lp = c && localPrice(p, c.id);
    return lp ? lp.monthly : '';
  }
  function monthForm() {
    var m = S.monthModal || {};
    var u = (S.users || []).filter(function (x) { return x.id === m.id; })[0] || {};
    var plan = (S.plans || []).filter(function (x) { return x.id === m.plan; })[0] || {};
    var paidAgain = m.mode === 'paid';
    var per = S.periods ? S.periods[m.id] : null;
    return '<section class="a-card">' + modalHead(paidAgain ? 'تعليم كمدفوع' : 'شهر مدفوع') +
      '<form class="a-form a-settings" id="a-month-form" novalidate><div class="a-fields">' +
        '<p class="a-dim" style="margin:0;grid-column:1/-1">' + esc(u.email || '') + ' · ' + esc(plan.name || PLAN_LABEL[m.plan] || m.plan || '') +
          (paidAgain
            ? (per && per.until ? ' · حتى ' + esc(day(per.until)) : '') + ' · الباقة والتواريخ والرصيد لا تتغيّر'
            : ' · حتى ' + esc(day(monthEnd(u, m.plan))) + ' · الرصيد يصبح ' + num(plan.credits || 0)) + '</p>' +
        inp('amount', 'المبلغ المدفوع', 'number', '0', 'يُضاف إلى الدخل في «الحسابات». اكتب 0 ' + (paidAgain ? 'إن لم يُدفع مبلغ.' : 'لشهر هدية دون دخل.'), m.amount, true) +
        sel('currency', 'العملة', MONTH_CURS.map(function (c) { return [c, c]; }), m.currency || 'USD') +
        sel('method', 'طريقة الدفع', PAY_METHODS, 'bank') +
        inp('received_on', 'تاريخ الاستلام', 'date', '', '', todayIso(), true) +
      '</div><div class="a-pagehead__actions"><button class="a-btn a-btn--primary" type="submit">' + ico('check') + (paidAgain ? 'تعليم كمدفوع' : 'إضافة الشهر') + '</button></div>' +
      '<p class="a-dim" style="margin:8px 0 0;font-size:.76rem">' + (paidAgain ? 'يُحفظ الدفع والدخل' : 'يُحفظ الشهر والدخل') + ' معاً عند «حفظ التغييرات».</p></form></section>';
  }
  function saveMonthForm(el) {
    var m = S.monthModal || {};
    var raw = formVal(el, 'amount');
    var amt = raw === '' ? NaN : Number(raw);
    if (!(amt >= 0)) { toast('اكتب المبلغ المدفوع، أو 0 لشهر هدية.', 'err'); return; }
    var pay = { amount: Math.round(amt * 100) / 100, currency: formVal(el, 'currency') || 'USD', method: formVal(el, 'method') || 'bank', received_on: formVal(el, 'received_on') || todayIso() };
    var id = m.id, act = m.mode === 'paid' ? 'unpaid' : 'month';
    S.monthModal = null;
    paintModal();
    stage({ getAttribute: function (k) { return k === 'data-act' ? act : k === 'data-id' ? id : null; }, closest: function () { return null; }, pay: pay });
    var bk = document.querySelector('#a-users [data-act="rowmenu"][data-id="' + id + '"]');
    if (bk) bk.focus({ preventScroll: true });
  }

  function accForm() {
    var m = S.accModal || {}, v = m.row || {};
    if (m.kind === 'income') {
      var plans = [['', 'بلا خطة']].concat((S.plans || []).map(function (p) { return [p.id, (p.name || p.id) + ' · ' + p.id]; }));
      return '<section class="a-card">' + modalHead(v.id ? 'تعديل دخل' : 'دخل جديد') +
        '<form class="a-form a-settings" id="a-inc-form" novalidate><div class="a-fields">' +
          inp('received_on', 'تاريخ الاستلام', 'date', '', '', v.received_on || monthDefaultDate(), true) +
          inp('label', 'البيان', 'text', 'اسم العميل أو بريده', '', v.label) +
          inp('amount', 'المبلغ', 'number', '0', '', v.amount, true) +
          inp('currency', 'العملة', 'text', 'USD', 'ثلاثة أحرف، مثل USD أو EGP أو SAR.', v.currency || 'USD', true) +
          sel('plan', 'الخطة', plans, v.plan) +
          sel('method', 'طريقة الدفع', PAY_METHODS, v.method || 'bank') +
          inp('note', 'ملاحظة', 'text', 'اختياري', '', v.note) +
        '</div><div class="a-pagehead__actions"><button class="a-btn a-btn--primary" type="submit">' + ico('check') + 'حفظ الدخل</button></div></form></section>';
    }
    if (m.kind === 'expense') {
      return '<section class="a-card">' + modalHead(v.id ? 'تعديل مصروف' : 'مصروف جديد') +
        '<form class="a-form a-settings" id="a-exp-form" novalidate><div class="a-fields">' +
          inp('spent_on', v.recurring ? 'يبدأ من' : 'التاريخ', 'date', '', '', v.spent_on || monthDefaultDate(), true) +
          inp('label', 'البند', 'text', 'اشتراك استضافة', '', v.label) +
          inp('amount', 'المبلغ', 'number', '0', '', v.amount, true) +
          inp('currency', 'العملة', 'text', accBase(), 'ثلاثة أحرف، مثل EGP أو USD أو SAR.', v.currency || accBase(), true) +
          sel('category', 'التصنيف', EXP_CATS, v.category || 'other') +
          inp('note', 'ملاحظة', 'text', 'اختياري', '', v.note) +
        '</div><div class="a-fields">' +
          '<label class="a-check"><input type="checkbox" name="recurring"' + (v.recurring ? ' checked' : '') + ' /><span>مصروف شهري: يُحسب كل شهر من تاريخ البدء</span></label>' +
          inp('ended_on', 'ينتهي في', 'date', '', 'للمصروف الشهري فقط. اتركه فارغاً ليستمر. تعديل المبلغ يغيّر كل الأشهر، فلتغيير السعر من شهر معيّن أنهِ هذا البند وأضف بنداً جديداً.', v.ended_on, true) +
        '</div><div class="a-pagehead__actions"><button class="a-btn a-btn--primary" type="submit">' + ico('check') + 'حفظ المصروف</button></div></form></section>';
    }
    if (m.kind === 'fx') {
      var base = accBase(), rates = accRates();
      var curs = ['USD', 'EGP', 'SAR'];
      var add = function (c) { c = String(c || '').toUpperCase(); if (/^[A-Z]{3}$/.test(c) && curs.indexOf(c) < 0) curs.push(c); };
      Object.keys(rates).forEach(add);
      ((S.acc && S.acc.income) || []).forEach(function (i) { add(i.currency); });
      ((S.acc && S.acc.expenses) || []).forEach(function (e) { add(e.currency); });
      var st = (S.acc && S.acc.settings) || {}, auto = st.rates_auto !== false;
      var status = st.rates_error
        ? '<div class="a-alert a-alert--warn" role="status">' + ico('alert') + '<span>تعذّر آخر تحديث تلقائي (' + esc(when(st.rates_checked_at)) + '): ' + esc(st.rates_error) + '. الأسعار المعروضة هي آخر أسعار محفوظة.</span></div>'
        : (st.rates_at ? '<p class="a-muted a-form__note" role="status">أسعار يوم ' + esc(when(st.rates_at)) + '، من <a class="a-link" href="https://www.exchangerate-api.com" target="_blank" rel="noopener">ExchangeRate-API</a>.</p>' : '');
      return '<section class="a-card">' + modalHead('أسعار الصرف') +
        '<form class="a-form a-settings" id="a-fx-form" novalidate><div class="a-fields">' +
          sel('base', 'العملة الأساسية', curs.map(function (c) { return [c, c]; }), base, 'كل الإجماليات والأرباح تُعرض بها.') +
          '<label class="a-check"><input type="checkbox" name="auto"' + (auto ? ' checked' : '') + ' /><span>تحديث تلقائي يومي: تُجلب الأسعار كل يوم بعد منتصف الليل (UTC)</span></label>' +
        '</div>' + status + '<div class="a-fields a-fx-rates">' +
          curs.map(function (c) {
            var h = inp('rate_' + c, 'سعر 1 ' + c + ' بالعملة الأساسية', 'number', '', c === base ? 'هذه العملة الأساسية: سعرها 1 ولا يُحفظ.' : (auto ? 'يُحدَّث تلقائياً.' : 'اتركه فارغاً إن لم تستخدمها.'), c === base ? '' : rates[c], true);
            return auto ? h.replace('<input ', '<input readonly ') : h;
          }).join('') +
        '</div><p class="a-muted a-form__note">المبالغ تُحفظ بعملتها الأصلية، والسعر يُطبّق على كل الأشهر عند العرض. ' +
          (auto ? 'مع التحديث التلقائي تُجلب أسعار العملة الأساسية الجديدة فور الحفظ.' : 'إن غيّرت العملة الأساسية فأعد كتابة الأسعار بها.') + '</p>' +
        '<div class="a-pagehead__actions"><button class="a-btn a-btn--primary" type="submit">' + ico('check') + 'حفظ الأسعار</button>' +
          '<button class="a-btn a-btn--secondary" type="button" data-act="fx-refresh">' + ico('refresh') + 'تحديث الآن</button></div></form></section>';
    }
    return '';
  }

  function formVal(el, k) { return el.elements[k] ? String(el.elements[k].value || '').trim() : ''; }
  function busyBtn(el, on, label) {
    var btn = el.querySelector('button[type=submit]');
    if (!btn) return;
    btn.disabled = on;
    btn.innerHTML = on ? '<span class="a-spin"></span>جارٍ الحفظ...' : ico('check') + label;
  }
  function accSaved(msg) { toast(msg); S.accModal = null; S.accDel = ''; paintModal(); loadAccounts(); }
  function accCheck(el) {
    if (!formVal(el, 'label')) { toast('اكتب البيان أولاً.', 'err'); return false; }
    var amt = Number(formVal(el, 'amount'));
    if (!(amt > 0)) { toast('اكتب مبلغاً أكبر من صفر.', 'err'); return false; }
    if (!/^[A-Za-z]{3}$/.test(formVal(el, 'currency'))) { toast('العملة ثلاثة أحرف، مثل USD.', 'err'); return false; }
    return true;
  }

  function saveIncome(el) {
    if (!accCheck(el)) return;
    busyBtn(el, true, 'حفظ الدخل');
    var row = (S.accModal && S.accModal.row) || {};
    U.sb().rpc('admin_income_save', {
      p_id: row.id || null, p_received_on: formVal(el, 'received_on') || todayIso(), p_label: formVal(el, 'label'),
      p_plan: formVal(el, 'plan') || null, p_amount: Number(formVal(el, 'amount')), p_currency: formVal(el, 'currency').toUpperCase(),
      p_method: formVal(el, 'method') || 'bank', p_note: formVal(el, 'note') || null
    }).then(function (r) {
      busyBtn(el, false, 'حفظ الدخل');
      if (r.error) { toast('تعذّر حفظ الدخل: ' + r.error.message, 'err'); return; }
      accSaved('حُفظ الدخل');
    }, function () { busyBtn(el, false, 'حفظ الدخل'); toast('تعذّر حفظ الدخل.', 'err'); });
  }

  function saveExpense(el) {
    if (!accCheck(el)) return;
    var recurring = !!(el.elements.recurring && el.elements.recurring.checked);
    var start = formVal(el, 'spent_on') || todayIso(), end = formVal(el, 'ended_on');
    if (recurring && end && end < start) { toast('تاريخ الانتهاء قبل تاريخ البدء.', 'err'); return; }
    busyBtn(el, true, 'حفظ المصروف');
    var row = (S.accModal && S.accModal.row) || {};
    U.sb().rpc('admin_expense_save', {
      p_id: row.id || null, p_spent_on: start, p_label: formVal(el, 'label'), p_amount: Number(formVal(el, 'amount')),
      p_currency: formVal(el, 'currency').toUpperCase(), p_note: formVal(el, 'note') || null,
      p_category: formVal(el, 'category') || 'other', p_recurring: recurring, p_ended_on: recurring && end ? end : null
    }).then(function (r) {
      busyBtn(el, false, 'حفظ المصروف');
      if (r.error) { toast('تعذّر حفظ المصروف: ' + r.error.message, 'err'); return; }
      accSaved('حُفظ المصروف');
    }, function () { busyBtn(el, false, 'حفظ المصروف'); toast('تعذّر حفظ المصروف.', 'err'); });
  }

  function saveFx(el) {
    var base = formVal(el, 'base') || 'EGP', rates = {}, bad = '';
    Array.prototype.forEach.call(el.elements, function (f) {
      var m = /^rate_([A-Z]{3})$/.exec(f.name || '');
      if (!m || m[1] === base || String(f.value).trim() === '') return;
      var v = Number(f.value);
      if (v > 0) rates[m[1]] = v; else bad = m[1];
    });
    if (bad) { toast('سعر ' + bad + ' يجب أن يكون أكبر من صفر.', 'err'); return; }
    busyBtn(el, true, 'حفظ الأسعار');
    var auto = !!(el.elements.auto && el.elements.auto.checked);
    U.sb().rpc('admin_acc_settings_save', { p_base: base, p_rates: rates, p_auto: auto }).then(function (r) {
      busyBtn(el, false, 'حفظ الأسعار');
      if (r.error) { toast('تعذّر حفظ الأسعار: ' + r.error.message, 'err'); return; }
      if (r.data && r.data.rates_error) { toast('حُفظت الإعدادات، لكن تعذّر جلب الأسعار: ' + r.data.rates_error, 'err'); S.accModal = null; paintModal(); loadAccounts(); return; }
      accSaved(auto ? 'حُفظت الإعدادات وحُدّثت الأسعار' : 'حُفظت أسعار الصرف');
    }, function () { busyBtn(el, false, 'حفظ الأسعار'); toast('تعذّر حفظ الأسعار.', 'err'); });
  }
  // «تحديث الآن»: fetch today's rates on the server, then redraw the popup with them
  function refreshFx(btn) {
    btn.disabled = true;
    U.sb().rpc('admin_fx_refresh').then(function (r) {
      btn.disabled = false;
      if (r.error) { toast('تعذّر تحديث الأسعار: ' + r.error.message, 'err'); return; }
      if (r.data && r.data.rates_error) { toast('تعذّر جلب الأسعار: ' + r.data.rates_error, 'err'); }
      else toast('حُدّثت أسعار الصرف');
      if (S.acc) S.acc.settings = r.data || S.acc.settings;
      paintModal(); paintMain();
    }, function () { btn.disabled = false; toast('تعذّر تحديث الأسعار.', 'err'); });
  }

  // two clicks: the first arms the button for 4 seconds, the second deletes
  function accDelete(kind, id) {
    var key = kind + ':' + id;
    if (S.accDel !== key) {
      S.accDel = key;
      paintMain();
      clearTimeout(S.accDelT);
      S.accDelT = setTimeout(function () { if (S.accDel === key) { S.accDel = ''; if (S.view === 'accounts') paintMain(); } }, 4000);
      return;
    }
    S.accDel = '';
    var fn = kind === 'inc-delete' ? 'admin_income_delete' : 'admin_expense_delete';
    U.sb().rpc(fn, { p_id: id }).then(function (r) {
      if (r.error) { toast('تعذّر الحذف: ' + r.error.message, 'err'); return; }
      toast(kind === 'inc-delete' ? 'حُذف الدخل' : 'حُذف المصروف');
      loadAccounts();
    });
  }

  function csvCell(v) {
    var s = String(v === null || v === undefined ? '' : v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function accountsCsv() {
    var m = S.accMonth || monthKey(), base = accBase(), pl = accMonthPL(), a = S.acc || {};
    var rows = [['month', 'section', 'item', 'amount', 'currency', 'amount_in_base', 'base_currency', 'note']];
    var add = function (section, item, amount, cur, inb, note) { rows.push([m, section, item, amount === '' ? '' : round2(amount), cur, inb === '' ? '' : round2(inb), base, note || '']); };
    add('summary', 'revenue', '', '', pl.revenue);
    add('summary', 'expenses', '', '', pl.spent);
    add('summary', 'generation_cost', a.ai_cost_usd || 0, 'USD', pl.ai, num(a.ai_images) + ' images');
    add('summary', 'net_profit', '', '', pl.net, pl.margin === null ? '' : 'margin ' + Math.round(pl.margin) + '%');
    EXP_CATS.forEach(function (c) { if (pl.cats[c[0]]) add('expense_category', c[0], '', '', pl.cats[c[0]]); });
    (a.income || []).forEach(function (i) {
      var r = accRate(i.currency);
      add('income', (i.received_on || '') + ' ' + (i.label || ''), i.amount, String(i.currency || '').toUpperCase(), r === null ? '' : Number(i.amount) * r,
        [i.plan || '', i.method || '', i.note || ''].filter(Boolean).join(' / '));
    });
    if (Number(a.orders_usd) > 0) add('income', 'paid site orders', a.orders_usd, 'USD', pl.orders, num(a.orders_count) + ' orders');
    (a.expenses || []).forEach(function (e) {
      var r = accRate(e.currency);
      add('expense', (e.recurring ? 'monthly since ' + e.spent_on : e.spent_on || '') + ' ' + (e.label || ''), e.amount, String(e.currency || '').toUpperCase(),
        r === null ? '' : Number(e.amount) * r, [e.category || 'other', e.note || ''].filter(Boolean).join(' / '));
    });
    rows.push([]);
    rows.push(['month', 'income_in_base', 'expenses_in_base', 'net_in_base', 'base_currency']);
    accTrend().rows.forEach(function (r) { rows.push([r.month, round2(r.income), round2(r.spent), round2(r.net), base]); });
    var miss = pl.miss;
    if (miss.length) { rows.push([]); rows.push(['note', 'no exchange rate for ' + miss.join(' ') + ': left out of the base totals']); }
    return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
  }
  function downloadCsv(name, text) {
    var blob = new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* ---------- events ---------- */
  function setDrawer(open) {
    S.drawer = !!open;
    var sh = host && host.querySelector('.a-shell');
    if (sh) sh.classList.toggle('is-drawer', !!open);
    document.body.style.overflow = open ? 'hidden' : '';
    var btn = host && host.querySelector('[data-act="drawer"]');
    if (btn) {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'إغلاق القائمة' : 'فتح القائمة');
    }
  }

  function wire() {
    settingsDirtyWatch();
    var shell = host.querySelector('.a-shell');
    if (!shell || shell.__wired) return;
    shell.__wired = true;

    shell.addEventListener('click', function (e) {
      var t = e.target.closest('[data-act]');
      if (!t || t.getAttribute('data-act') !== 'user-menu') setMenu(false);
      if (S.rowMenu && (!t || t.getAttribute('data-act') !== 'rowmenu')) closeRowMenu(false);
      if (!t) {
        if (e.target.closest('.a-nav') && S.drawer) setDrawer(false);
        return;
      }
      var act = t.getAttribute('data-act');
      if (act === 'user-menu') { setMenu(t.getAttribute('aria-expanded') !== 'true'); return; }
      if (act === 'rowmenu') {
        var again = S.rowMenu === t.getAttribute('data-id');
        if (S.rowMenu) closeRowMenu(false);
        if (!again) rowMenu(t);
        return;
      }
      if (act === 'drawer') { setDrawer(!S.drawer); }
      else if (act === 'drawer-close') { setDrawer(false); }
      else if (act === 'refresh') { S.plans = null; S.acc = null; S.accErr = ''; boot(); }
      else if (act === 'logout') {
        var c = U.sb();
        if (c) c.auth.signOut();
        history.replaceState(null, '', location.pathname);
        renderLogin(null);
      }
      else if (act === 'month' && !((S.pending[t.getAttribute('data-id')] || {}).month) && t.closest('#a-rowmenu')) {
        var mid = t.getAttribute('data-id');
        var mu = (S.users || []).filter(function (x) { return x.id === mid; })[0];
        var mplan = (S.pending[mid] && S.pending[mid].plan) || (mu && mu.plan);
        var open2 = function () {
          S.monthModal = { id: mid, plan: mplan, mode: 'month', currency: 'USD', amount: planPriceIn(mplan, 'USD') };
          openModal('#a-users [data-act="rowmenu"][data-id="' + mid + '"]', 'input[name=amount]');
        };
        if (S.plans) open2(); else Promise.resolve(loadPlans()).then(open2);
      }
      else if (act === 'unpaid' && t.closest('#a-rowmenu') && !('unpaid' in (S.pending[t.getAttribute('data-id')] || {})) &&
               S.periods && S.periods[t.getAttribute('data-id')] && S.periods[t.getAttribute('data-id')].unpaid) {
        // paid again: what was paid becomes the month's income (admin_set_unpaid)
        var pid = t.getAttribute('data-id');
        var pu = (S.users || []).filter(function (x) { return x.id === pid; })[0];
        var open3 = function () {
          S.monthModal = { id: pid, plan: pu && pu.plan, mode: 'paid', currency: 'USD', amount: planPriceIn(pu && pu.plan, 'USD') };
          openModal('#a-users [data-act="rowmenu"][data-id="' + pid + '"]', 'input[name=amount]');
        };
        if (S.plans) open3(); else Promise.resolve(loadPlans()).then(open3);
      }
      else if (act === 'credits' || act === 'status' || act === 'month' || act === 'unpaid') {
        var fromMenu = !!t.closest('#a-rowmenu');
        stage(t);
        if (fromMenu) { var bk = document.querySelector('#a-users [data-act="rowmenu"][data-id="' + t.getAttribute('data-id') + '"]'); if (bk) bk.focus({ preventScroll: true }); }
      }
      else if (act === 'cancel') { S.pending = {}; paintUsers(); }
      else if (act === 'sf-clear') { S.sf = Object.assign({}, SF_EMPTY); paintSessions(true); }
      else if (act === 'save') commit();
      else if (act === 'plan-new') { S.planEdit = Object.assign({}, PLAN_EMPTY); openModal('[data-act="plan-new"]'); }
      else if (act === 'plan-edit') {
        var pid = t.getAttribute('data-id');
        S.planEdit = (S.plans || []).filter(function (x) { return x.id === pid; })[0] || null;
        openModal('[data-act="plan-edit"][data-id="' + pid.replace(/["\\]/g, '') + '"]', '#a-plan-form input[name="name"]');
      }
      else if (act === 'plan-cancel' || act === 'modal-cancel') closeModal();
      else if (act === 'plan-delete') deletePlan(t.getAttribute('data-id'));
      else if (act === 'acc-csv') downloadCsv('sadara-accounts-' + (S.accMonth || monthKey()) + '.csv', accountsCsv());
      else if (act === 'inc-new' || act === 'exp-new') {
        S.accModal = { kind: act === 'inc-new' ? 'income' : 'expense', row: null };
        openModal('[data-act="' + act + '"]', 'form input[name="label"]');
      }
      else if (act === 'inc-edit' || act === 'exp-edit') {
        var rid = String(t.getAttribute('data-id'));
        var list = ((S.acc && S.acc[act === 'inc-edit' ? 'income' : 'expenses']) || []);
        var row = list.filter(function (x) { return String(x.id) === rid; })[0];
        if (row) {
          S.accModal = { kind: act === 'inc-edit' ? 'income' : 'expense', row: row };
          openModal('[data-act="' + act + '"][data-id="' + rid.replace(/["\\]/g, '') + '"]', 'form input[name="label"]');
        }
      }
      else if (act === 'fx-refresh') refreshFx(t);
      else if (act === 'audit-clear') { S.af = { who: '', kind: '', date: '' }; S.auditShow = 10; paintUsers(); }
      else if (act === 'audit-more') { S.auditShow = (S.auditShow || 10) + 20; var au = document.getElementById('a-audit'); if (au) au.innerHTML = auditList(); }
      else if (act === 'fx-edit') { S.accModal = { kind: 'fx' }; openModal('.a-pagehead [data-act="fx-edit"]'); }
      else if (act === 'inc-delete' || act === 'exp-delete') accDelete(act, t.getAttribute('data-id'));
    });
    var tipOn = function (e) { var h = e.target.closest && e.target.closest('[data-tm]'); if (h) chartTip(h, true); };
    var tipOff = function (e) { if (e.target.closest && e.target.closest('[data-tm]')) chartTip(null, false); };
    shell.addEventListener('mouseover', tipOn);
    shell.addEventListener('focusin', tipOn);
    shell.addEventListener('mouseout', tipOff);
    shell.addEventListener('focusout', tipOff);
    shell.addEventListener('change', function (e) {
      // the payment popup: a new currency brings the plan's price in it, unless the amount was typed by hand
      if (e.target.name === 'currency' && e.target.form && e.target.form.id === 'a-month-form' && S.monthModal) {
        var f = e.target.form, a = f.elements.amount;
        if (!a.value || Number(a.value) === Number(S.monthModal.amount)) {
          var v = planPriceIn(S.monthModal.plan, e.target.value);
          a.value = v === '' ? '' : v;
          S.monthModal.amount = v;
        }
        S.monthModal.currency = e.target.value;
        return;
      }
      if (e.target.matches('select[data-af]')) {
        S.af[e.target.getAttribute('data-af')] = e.target.value;
        S.auditShow = 10;
        var au = document.getElementById('a-audit');
        if (au) au.innerHTML = auditList();
        return;
      }
      // the typed rates are only editable while the daily update is off
      if (e.target.name === 'auto' && e.target.closest('#a-fx-form')) {
        var on = e.target.checked;
        Array.prototype.forEach.call(e.target.form.querySelectorAll('.a-fx-rates input'), function (i) { i.readOnly = on; });
        return;
      }
      if (e.target.matches('select[data-sf]')) {
        S.sf[e.target.getAttribute('data-sf')] = e.target.value;
        // the clear button appears or goes with the first and last filter, so the toolbar is redrawn then too
        paintSessions(true);
        var again = document.querySelector('select[data-sf="' + e.target.getAttribute('data-sf') + '"]');
        if (again) again.focus({ preventScroll: true });
        return;
      }
      if (e.target.matches('select[data-act="plan"], input[data-act="since"], input[data-act="until"]')) stage(e.target);
      if (e.target.id === 'a-acc-month') {
        S.accMonth = e.target.value || monthKey();
        S.acc = null;
        S.accErr = '';
        loadAccounts();
        paintMain();
      }
    });
    shell.addEventListener('input', function (e) {
      if (e.target.form && e.target.form.getAttribute('id') === 'a-plan-form' && /^(monthly|yearly|discount|sa_monthly|sa_yearly|eg_monthly|eg_yearly)$/.test(e.target.name)) { planCalc(e.target); return; }
      if (e.target.id === 'a-sq') {
        S.sf.qRaw = e.target.value;
        S.sf.q = e.target.value.trim().toLowerCase();
        paintSessions(false);
        return;
      }
      if (e.target.id === 'a-q') {
        S.q = e.target.value.trim().toLowerCase();
        var b = document.getElementById('a-users');
        if (b) b.innerHTML = usersBody();
      }
    });
    // on the document, once: wire() runs again for every new shell (the refresh button), and a second
    // listener would save every form twice
    if (document.__admSubmit) return;
    document.__admSubmit = true;
    document.addEventListener('submit', function (e) {
      if (e.target.getAttribute('id') === 'a-settings') { e.preventDefault(); saveSettings(e.target); }
      if (e.target.getAttribute('id') === 'a-plan-form') { e.preventDefault(); savePlan(e.target); }
      if (e.target.getAttribute('id') === 'a-exp-form') { e.preventDefault(); saveExpense(e.target); }
      if (e.target.getAttribute('id') === 'a-inc-form') { e.preventDefault(); saveIncome(e.target); }
      if (e.target.getAttribute('id') === 'a-month-form') { e.preventDefault(); saveMonthForm(e.target); }
      if (e.target.getAttribute('id') === 'a-fx-form') { e.preventDefault(); saveFx(e.target); }
    });
  }

  function fromHash() {
    var h = (location.hash || '').replace('#', '');
    return VIEWS.some(function (v) { return v.id === h; }) ? h : 'overview';
  }

  window.addEventListener('hashchange', function () {
    if (!S.session) return;
    S.view = fromHash();
    S.drawer = false;
    S.planEdit = null;
    S.accModal = null;
    S.accDel = '';
    renderShell();
    window.scrollTo(0, 0);
    if (S.view === 'users' && S.users === null) loadUsers();
    if (S.view === 'users' && !S.plans) loadPlans();
    if (S.view === 'plans' && !S.plans) loadPlans();
    if (S.view === 'accounts') loadAccounts();
  });

  window.addEventListener('beforeunload', function (e) {
    if (pendingCount()) { e.preventDefault(); e.returnValue = ''; }
  });

  document.addEventListener('click', function (e) {
    if (host && !e.target.closest('.a-usermenu')) setMenu(false);
    if (S.rowMenu && !e.target.closest('#a-rowmenu, [data-act="rowmenu"]')) closeRowMenu(false);
  });
  window.addEventListener('scroll', function () { if (S.rowMenu) closeRowMenu(false); }, true);
  window.addEventListener('resize', function () { if (S.rowMenu) closeRowMenu(false); });

  document.addEventListener('keydown', function (e) {
    var rm = S.rowMenu && document.getElementById('a-rowmenu');
    if (rm && !rm.hidden) {
      var its = Array.prototype.slice.call(rm.querySelectorAll('.a-menu__item'));
      var k = its.indexOf(document.activeElement);
      if (e.key === 'Escape') { closeRowMenu(true); return; }
      if (e.key === 'Tab') { closeRowMenu(false); }
      if (e.key === 'ArrowDown') { e.preventDefault(); its[(k + 1) % its.length].focus(); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); its[(k - 1 + its.length) % its.length].focus(); return; }
    }
    var menu = host && host.querySelector('#a-usermenu-list');
    if (menu && !menu.hidden) {
      var items = Array.prototype.slice.call(menu.querySelectorAll('.a-menu__item'));
      var i = items.indexOf(document.activeElement);
      if (e.key === 'Escape') { setMenu(false); var b = host.querySelector('.a-user'); if (b) b.focus(); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); return; }
    }
    if (e.key === 'Escape' && document.querySelector('#a-modal-slot .a-modal')) { closeModal(); return; }
    if (e.key === 'Escape' && S.drawer) setDrawer(false);
  });

  /* ---------- boot ---------- */
  function boot() {
    ensureCss();
    mount();
    if (!S.session) host.innerHTML = '<div class="a-loading"><span class="a-spin a-spin--lg"></span>جارٍ التحميل...</div>';
    U.ready(function () {
      var c = U.sb();
      if (!c) { renderLogin('تعذر تحميل مكتبة الاتصال. أعد تحميل الصفحة.'); return; }
      c.auth.getSession().then(function (r) {
        var session = r && r.data ? r.data.session : null;
        if (!session) { renderLogin(null); return; }
        var email = session.user && session.user.email;
        // who is an admin is decided by the server's is_admin() (profiles.role), the same check every admin_* RPC makes
        var t0 = Date.now();
        c.rpc('is_admin').then(function (a) {
          if (a.error) { renderLogin('تعذر التحقق من صلاحية الحساب. أعد تحميل الصفحة.'); return; }
          if (a.data !== true) {
            c.auth.signOut();
            renderLogin('هذا الحساب ليس حساب إدارة: ' + email);
            return;
          }
          return c.rpc('admin_stats').then(function (res) {
            if (res.error) { renderLogin('قاعدة البيانات رفضت الطلب: ' + res.error.message); return; }
            S.session = session;
            S.email = email || '';
            S.stats = res.data || {};
            // a separate RPC so a slow count never holds up the whole dashboard
            c.rpc('admin_generations_today').then(function (g) {
              if (!g || g.error) return;
              S.gen = g.data || null;
              if (S.stats && S.view === 'overview') renderShell();
            }).catch(function () {});
            S.latency = Date.now() - t0;
            S.view = fromHash();
            renderShell();
            loadUsers();
            if (!S.plans) loadPlans();
            loadOr();
          });
        }).catch(function () { renderLogin('تعذر قراءة البيانات.'); });
      });
    });
  }

  boot();
})();
