# AGENTS.md: rules for any coding model working on this repo

Read this whole file before you touch anything. Then read `.agents/memory.md`.
These rules apply to every agent (Claude, Codex, Gemini, OpenCode, Cursor and any other).

---

## 1. What this project is

**استوديو صدارة (Sadara Studio)** is an Arabic-first, right-to-left site for an AI fashion photography
studio. A store uploads one product photo and gets catalog images of that product on generated models.

- **Live site:** https://studio.sadara-ai.com, hosted on Cloudflare Pages. The custom domain is set in the Cloudflare dashboard, not in the repo.
- **Stack:** Vite 5, React 18, react-router-dom 6, TypeScript. There is no CSS framework; all styles are hand-written CSS.
- **Backend:** Supabase (auth, tables, RPCs). The client is loaded from a CDN by `public/cloud.js`.
- **Deploy:** Cloudflare Pages builds from Git with `npm run build` and serves `dist/`. Its build settings live in the
  Cloudflare dashboard; there is no workflow in `.github/`. **Every push to `main` goes to production.**
- **Pages config in the repo:** `public/_redirects` (SPA fallback: each signed-in route returns the empty `/app-shell/` document with a 200)
  and `public/_headers` (cache rules and security headers). Both are copied into `dist/` by Vite.

### Two layers that share one page

| Layer | Where | What it does |
|---|---|---|
| React SPA | `src/` | All pages, the layout, and the demo data in `src/data.ts`. |
| Vanilla runtime | `public/*.js` | Loaded by `index.html` and runs alongside React (described below). |

The vanilla runtime has these parts:

- `gate.js` runs first, in `<head>`. It handles the UI session gate (`localStorage 'sadara.session'`) and converts Arabic-Indic digits to Latin ones.
- `boot.js` loads `cloud.js` with a cache-busting stamp.
- `cloud.js` handles:
  - real Supabase auth on the site's own forms
  - real numbers inside `/app`
  - the suspension gate
  - the owner link

  It exposes `window.SadaraCloud` (`sb()`, `ready()`). React reaches it only through `useCloud()` in `src/cloud.ts`.
- `admin.js` with `admin.css` is the whole owner dashboard at `/admin`. It is loaded by `cloud.js`, not by React, and React renders `null` on that route.
- `fix.css` holds global overrides.

**How the layers talk to each other**
- The overview stat cards, the recent sessions table and the sidebar/header credits are React now (`StatCards` and
  `RecentSessions` in `app.tsx`, `useAccount()` in `components.tsx`). `cloud.js` no longer reads `data-sync`.
- `cloud.js` still writes some real numbers into React-rendered pages, found by text label: the number next to
  `الرصيد المتاح` / `الرصيد المتبقي` (credits) and next to `صور هذا الشهر` (images this month).
- **If you rename one of those labels, update `cloud.js` in the same change.**
- On every route change, `cloud.js` fires a `sd:route` event (it patches `history`). Entering or leaving `/admin` reloads the page on purpose.
- `src/pages/studio.tsx` reads the balance from `.credit-pill b`.

### Files to know

```
src/App.tsx          routes (AppRoutes is shared by the browser and the pre-render); Seo() looks META up through
                     pagePath(), because Pages adds a trailing slash to every public URL
src/entry-server.tsx build-time pre-render of one public page to HTML (StaticRouter + AppRoutes); never runs in the browser
src/cloud.ts         useCloud() (Supabase session from cloud.js), useAccount() (plan code and credits, cached 30s),
                     usePlans() + planInfo() (the plans from public.plans, data.ts as the fallback; used by /pricing,
                     billing and the sidebar), planPrice() + useCountry() (a plan's price in SA/EG from plans.prices,
                     set in /admin «الخطط»; the /pricing switcher always shows, and a plan with no price in the chosen country keeps its own price), local UI prefs (sadara.prefs, sadara.store),
                     storeDomain(), isHttps(), fmtDate()
src/i18n.tsx         English under /en: useT() / t('عربي','English'), L() pairs, tNow(), Link/NavLink/Navigate/useNav
                     that keep the /en prefix, localPath(), LangSwitch, DocLang (html lang/dir)
src/en.ts            English for src/data.ts: EN_DICT (Arabic value -> English), faqsEn, postsEn, plansEn, statsEn, whatsNewEn
src/reveal.ts       useReveal(): public-page blocks below the fold fade up once (skipped with reduced motion)
src/heic.ts          viewableImage(): a picked HEIC/HEIF photo becomes a JPEG (heic-to, loaded on demand only)
src/bulkupload.tsx   BulkUpload: up to 20 product photos at once, 3 in flight, one row and one retry per photo
                     (products page and wizard step 1)
src/productcard.tsx  ProductCard: the one product card used by the products page and the wizard picker
src/components.tsx   Ico (lucide icons), SiteHeader/Footer, NavMenu, AppShell (sidebar, header,
                     UserMenu, Notifications), Accordion, PageHead
src/styles.css       design tokens and every component class
src/data.ts          demo models / looks / products / faqs / posts, and the fallback plans (the live ones are
                     public.plans, edited in /admin «الخطط»)
src/pages/*.tsx      home, marketing, marketing2, content, auth, app (dashboard),
                     workspace (billing: real plan, credits, and the credit history grouped per session by the my_credit_history RPC, each row linking to that session; products (list/grid, confirmed delete)
                     + Shopify import, my images + viewer + one session's page, settings: account, password,
                     integrations, language, security; Identity page: store identity saved to the account), studio (the 4-step
                     wizard; a shoot is one session row; each pose is a job inside it, 3 at a time, with its own tile and retry)
public/*.js|css      vanilla runtime (above)
public/_redirects    Cloudflare Pages SPA fallback for /login, /signup, /app/* and /admin, all to /app-shell/
public/_headers      Cloudflare Pages cache and security headers
functions/auth/google/*.js   Cloudflare Pages Functions for "Continue with Google" on studio.sadara-ai.com: start (state
                     cookie, redirect to Google) and callback (code -> ID token with the Pages secret GOOGLE_CLIENT_SECRET,
                     handed to /login#sd_google; cloud.js signs in with signInWithIdToken). Without the secret, or on any
                     other host (localhost), the button uses Supabase's own Google sign-in.
functions/api/country.js   Pages Function: the visitor's country code from Cloudflare, so /pricing opens on Saudi
                     (SAR), Egyptian (EGP) or the plan's own (dollar) prices; useCountry() in cloud.ts, with a
                     time-zone guess on localhost and the visitor's own pick kept in sadara.country.
supabase/functions/generate/index.ts   the live `generate` Edge Function (prompt, casting list CAST, credit cost).
                     Keep it identical to what is deployed; its CAST keys must match the model ids in src/data.ts.
supabase/sql/         SQL run by hand in Supabase > SQL Editor, dated, kept as the record of each database change
                     (for example job_costs + admin_stats). The live database has no migration tool; run the file, then commit it.
supabase/templates/   the four Auth email templates (Arabic first, short English line), pasted into Supabase → Emails.
                     Edit here first, then paste; mail goes out through Resend SMTP from hello@sadara-ai.com.
scripts/postbuild.mjs   writes a static HTML page per route from seo.routes.json and draws each page's content into it
                     (dist-ssr/entry-server.js, built by `npm run build`), plus the empty /app-shell/ and 404.html.
                     Public pages render in Node at build time: no window/localStorage/document during render
                     (only in effects and handlers), and nothing in render may depend on the build machine (time zone, clock).
scripts/check-digits.mjs   digit guard: no Arabic-Indic digits in shipped source (not run by the build; run it yourself)
public/img/*.jpg     photography (models, looks, products, backgrounds, pose cards), committed and served as /img/...
```

The routes are `/`, `/pricing`, `/models`, `/gallery`, `/use-cases`, `/integrations`, `/studio`, `/about`, `/faq`,
`/help`, `/whats-new`, `/blog`, `/blog/:slug`, `/privacy`, `/terms`, `/login`, `/signup`, `/forgot`, `/app`, `/app/studio`,
`/app/products`, `/app/gallery`, `/app/identity`, `/app/billing`, `/app/settings` and `/admin`.
Every route also exists under `/en` (English, left to right); `/admin` is Arabic only.
A blog post needs nothing more than its entry in `posts` (src/data.ts) and `postsEn` (src/en.ts): postbuild writes its page in both
languages and adds it to the sitemap, and Seo() takes its title and excerpt.
When you add a public route, also add it to `seo.routes.json` (with its `en` title and description, and to `META`/`META_EN`
in `App.tsx`) so postbuild writes a static page for both languages, and add both URLs to `public/sitemap.xml`.
When you add a signed-in route (`/app/*`, `/admin`, auth pages), add it to `public/_redirects` instead,
and its `/en` twin, or a direct visit or a refresh on it gets the 404 page.

---

## 2. Read before you edit

0. **Sync with `main` first, before every edit.** Others push to `main` directly (including from the GitHub web editor),
   so a local copy goes stale fast. Run:
   ```bash
   git fetch origin
   git log --oneline HEAD..origin/main   # what main has that you do not
   git pull --ff-only origin main        # on main; on a branch: git merge --ff-only origin/main or rebase onto it
   ```
   If the pull refuses (your branch diverged, or local changes collide with incoming ones), stop and tell the user
   what conflicts. Do not force anything, and do not discard their or your local changes to make the pull work.
   Then read what the new commits changed in the files you are about to touch.
1. Read every file you are going to change, all of it, not just a search hit.
2. Find everything that depends on it: `grep` for the class name, label text or function in `src/` **and** in `public/`.
   Vanilla JS often targets React markup by class or by Arabic text.
3. Read `.agents/memory.md` for earlier decisions and known traps.
4. If the request is ambiguous and the answer changes what you build, ask. Otherwise choose the conventional default and say which one you chose.
5. Keep the change small and on target. Do not reformat files, rename things or "clean up" code nobody asked you to touch.

---

## 3. Identity and copy

### Two languages
- Arabic at `/`, English under `/en` (same paths after the prefix). Arabic is the source text.
- **Every visible string needs both:** `const t = useT()` then `t('عربي', 'English')`; module constants use `L('عربي', 'English')`
  rendered with `t(x)`; code outside components uses `tNow()`. Demo data values (`src/data.ts`) are translated through
  `EN_DICT` in `src/en.ts`: render `t(model.name)`.
- **Values are not text:** pose and background keys, garment categories, model ids and statuses stay Arabic because the
  `generate` function and filters read them. Translate only where they are shown.
- Import `Link`, `NavLink`, `Navigate` and `useNav` from `src/i18n.tsx`, not from react-router, so links keep the `/en` prefix.
  Use `localPath()` for plain `<a href>` and `window.location`.
- `cloud.js` reads some labels in both languages (`Credits left`, `Available credits`, `Images this month`, `Completed`,
  `Processing`, `Failed`, `Show me the result`, sign-up button containing `Start`, sign-in button containing `Sign in`).
  Rename one, and update `cloud.js` in the same change.
- English uses the same glossary every time: look (إطلالة), photo session (جلسة تصوير), credits (رصيد), Start free, Sign in,
  My images (صوري), Plan & credits.
- Icons that point the reading direction (`arrowLeft`) are mirrored on English pages by `.sd-ico--dir`; add new ones to `DIRECTIONAL`.

- **Language:** Arabic. The `<html>` element has `dir="rtl"`. Write all UI text in clear Modern Standard Arabic aimed at store owners.
- **Name:** «استوديو صدارة», or «صدارة» for short. The Latin name is "Sadara Studio". Never invent other brand names.
- **Fixed wording:**
  - main call to action: «ابدأ مجاناً»
  - sign in: «تسجيل الدخول»
  - credits: «رصيد» / «رصيداً»
  - a generated image: «إطلالة»
  - a session: «جلسة تصوير»
- **Digits:** use Latin digits (0-9) only. Arabic-Indic digits (٠-٩, ۰-۹) fail the digit guard (`scripts/check-digits.mjs`).
  The only exception is `gate.js`, which keeps the conversion table.
- **Arabic number agreement:** 1 → «إطلالة واحدة», 2 → «إطلالتان», 3 to 10 → «N إطلالات», 11 and up → «N إطلالة».
  See `looksLabel()` in `studio.tsx`.
- **Prices:** plans in USD, with SAR and EGP per plan (see `planPrice()`). Credits per image: HD 30, 2K 40, 4K 90
  (`creditCost()` in the `generate` function and `IMAGE_CREDITS` in `src/cloud.ts`; change both together).
- **Plan periods:** a paid plan is one month (`profiles.plan_until`). `grant_plan_month()` in SQL starts or renews it and resets
  the balance to the plan's credits; /admin «شهر مدفوع» calls it through `admin_plan_month`, and the payment webhook will too.
  `expire_plans()` (pg_cron, hourly) moves an ended month to the free plan and keeps the credits. Monthly prices only for now.
- **Plan limits:** the best quality and the poses per session of each plan live in `PLAN_LIMITS` in the `generate`
  function, which refuses anything above them; the wizard learns them from `action: 'config'` and only shows them
  (locked qualities link to billing). The plan bullets in `src/data.ts` must stay true to what the app does.
- **Layout direction:** use logical CSS properties (`inset-inline-start`, `margin-inline-end`, `text-align: start`),
  not left and right. An arrow that means "next" points left (`arrowLeft`).
- Do not use emoji or Unicode symbols (✓, ▾, →) as UI icons. Use `Ico` (see below).

---

## 4. Design system: follow it exactly

The tokens are in `:root` in `src/styles.css`. The admin dashboard mirrors them in `public/admin.css`.
**Use the CSS variables; never hard-code hex values in components.**

### Brand colors are locked
**Do not change the clay (orange) or pine (green) colors.** The owner said so explicitly.

| Token | Value | Used for |
|---|---|---|
| `--clay` | `#b4462a` | primary buttons, accents, selected state |
| `--clay-2` | `#8f3520` | hover on clay |
| `--clay-soft` | `#f2e2db` | accent tiles, focus ring, warning background |
| `--pine` | `#1e3a33` | green boxes, success tags |
| `--pine-2` | `#142a25` | darker green |

### Neutrals, shape and depth
- **Neutrals:** `--paper #faf9f7`, `--paper-2 #f5f3ef`, `--ink #292724`, `--ink-2 #4a4640`, `--muted #78726a`,
  `--line #eae7e2`, `--line-2 #dcd7cf`, `--white`.
- **Radius:** cards use `--radius` (12px); buttons and inputs use `--radius-sm` (8px); chips, tags and pills are fully rounded (`999px`).
- **Shadows:**
  - `--shadow-card` is the 1px hairline for resting cards.
  - `--shadow-pop` is for menus, popovers and dropdowns.
  - Never use heavy or colored shadows.
- **Selected state:** a clay border plus `box-shadow: 0 0 0 3px var(--clay-soft)`, with a clay check badge (`.pick__check`).
- **Hover:** change the border or background color. Do not translate or scale buttons.
- **Fonts:** `var(--display)` for headings and numbers, `var(--body)` for text. Both are self-hosted through `@fontsource` (imported in `src/main.tsx`), so they ship as hashed files in `/assets` with a one-year cache. Do not bring back the Google Fonts link. Use `font-variant-numeric: tabular-nums` for figures.

### Icons
- Use **lucide** paths only.
  - React: `<Ico name="..." />` in `src/components.tsx`. To add an icon, put its lucide path in the `LUCIDE` map.
  - Vanilla JS: `ico()` in `cloud.js` and `admin.js`.
- Default size is 16px inside buttons and 20px inside 40–44px icon tiles.

### Existing classes: reuse them before inventing new ones
- **Buttons:** `.btn`, `.btn--clay`, `.btn--ghost`, `.btn--accent`, `.btn--sm`
- **Chips and tags:** `.chip` (with `aria-pressed`) and `.chip__n` (count); `.tag`, `.tag--clay`, `.tag--pine`
- **Forms:** `.input`, `.select`, `.field`
- **Cards and tables:** `.card`, `.kv`, `.notice`, `.notice--warn`, `.table`
- **App shell:** `.side`, `.appbar`, `.appmain`, `.credit-pill`, `.um*` (user menu), `.nt*` (notifications)
- **Dashboard:** `.dash`, `.dstat`, `.qa`, `.dcard`, `.dtable`, `.dimgs`
- **Wizard:**
  - layout: `.wizard`, `.wizard__rail`, `.wizard__actions`, `.wizard__sel`
  - filters: `.filters`, `.search`, `.cats`
  - pickers: `.pick`, `.mpick`, `.bgpick`, `.qopt`
  - review: `.review`
  - empty state: `.empty-mini`
- **Admin** (all inside `#adm`): `.a-btn`, `.a-card`, `.a-badge`, `.a-menu`, and so on.
  Admin rules use `:where(#adm)` so they do not outrank the component classes. Keep it that way.

### Layout rules
- **Never put buttons in the app header.** `AppShell` has no `actions` slot on purpose. The header holds only the title, credits pill, notifications and user menu, so it stays one row on phones. Page actions go in the page (a toolbar or an empty state).
- **Do not show dead disabled buttons** such as "تنزيل المحدد (0)". Show the action once it can be used, or replace it with something useful (for example, the sort control).
- **No `alert()`, `confirm()` or `prompt()`.** Use an inline status line (`role="status"`) and two-step buttons for dangerous actions.
- The app pages, the sign-in pages and the blog are `lazy()` routes in `App.tsx`; the landing page stays in the main bundle.
- Motion stays light: fades and short eases, always behind `prefers-reduced-motion: no-preference`.
- Overlays (`.lb`) are rendered with `createPortal` into `document.body`, so the header and sidebar are dimmed too.
- On a phone, the sidebar becomes a horizontal scrolling nav strip and the header is 56px high. Check both at 420px after you change either one.
- The app shell is a 240px sidebar plus a 64px header, and both are sticky.
- Use `overflow-x: clip`, **not `hidden`**, on `html` and `body`. `hidden` breaks `position: sticky`.
- Put a `@media` override **after** the base rule it overrides. If it comes first, the base rule wins.
- Every screen must work at 420px wide with no horizontal scroll. Breakpoints in use: 1200, 1000, 900, 760, 700 and 560px.

---

## 5. How to work: edit, check, look

### After every edit
```bash
npx tsc -b                      # types must pass
node --check public/cloud.js    # run this on every vanilla JS file you touched
node scripts/check-digits.mjs   # digit guard; nothing runs it on deploy any more, so run it yourself
npm run build                   # must end with "postbuild: N static route pages, ..." and "postbuild: N pages drawn to HTML" (34 with 3 blog posts)
                                #   with no "left empty" line (a page that throws during the pre-render is listed there)
rm -f tsconfig.tsbuildinfo      # the build creates this file; do not commit it
```
On Windows the digit guard reports `gate.js` because of backslash paths in its SKIP set.
That is a known false alarm; on Linux it passes. Every other file it reports is a real error.

### Look at it in the browser: every UI change, every time
1. Start the dev server with `npx vite --port 5180 --strictPort`, or reuse one that is already running. Images load from `public/img/`.
2. Open every route you changed, plus any route that shares the component you changed.
3. Check it at desktop width (about 1440px) **and** at 420px.
   - Check RTL alignment.
   - Make sure nothing is clipped or overlapping and nothing scrolls sideways (`document.documentElement.scrollWidth > innerWidth` must be false).
4. Click through the real flow: every wizard step, open and close the menus, try the empty states.
5. Read the browser console. A change is not done if the console shows errors.
6. `/app/*` and `/admin` need a real session. A session is stored per origin, so the user signs in on
   `http://localhost:<port>/login` once; agents never type the password.
7. **Test on localhost before you commit, and push last.** The order is: edit, check (section 5), see it working on
   the local dev server, then commit, then push. Do not push untested changes to "test on the live site";
   every push to `main` is a production deploy.

### After every fix
1. Reproduce the bug first, so you know what "fixed" looks like.
2. Fix the cause, not the symptom.
3. Confirm the original steps no longer show the bug.
4. Check the nearby flows that use the same code; fixes there often break something else.
5. In your report, say what you checked and how. If you could not check something, say so.

### Definition of done
- [ ] Types, `node --check` and the build pass.
- [ ] Seen in the browser at desktop and 420px widths, with no console errors.
- [ ] Brand colors untouched, tokens used, icons from lucide, Latin digits only.
- [ ] Any labels or hooks that `cloud.js` depends on still match.
- [ ] Security checklist (below) reviewed.
- [ ] `.agents/memory.md` updated if you learned something non-obvious; this file updated if a convention changed.

---

## 6. Security

- **Secrets:**
  - The Supabase URL and the **anon** key are public by design.
  - **Never** add a service-role key, a password, a token or a `.env` file to the repo or to `public/`.
  - Everything in `public/` and `dist/` is world-readable.
- **Authorization lives on the server:**
  - Who is an admin is `profiles.role = 'admin'`, read by the SQL function `is_admin()`. `admin.js` (the `/admin` gate) and the owner link in `cloud.js` ask the server; never add an email list to client JS. Those UI checks only hide screens; anyone can edit client JS.
  - Every privileged action must go through a Supabase RPC that checks admin rights in SQL (`admin_*`) and is protected by RLS.
  - Never "secure" anything with client-side checks alone.
- **Sign-in protection:**
  - Cloudflare Turnstile guards every password sign-in, sign-up and password re-check (`cloud.js` forms, `auth.tsx`,
    the Settings password form and the `/admin` login). Every such call sends `options.captchaToken` from
    `captchaToken()` (React) or `SadaraCloud.captcha()` (vanilla) and calls the reset right after: tokens are single-use.
    The site key in `cloud.js` is public; the secret lives only in Supabase (Authentication > Attack Protection).
    A new password-auth call without a token breaks sign-in as soon as CAPTCHA is on.
  - Google sign-in: on studio.sadara-ai.com the button goes through `functions/auth/google` so Google's screen names this
    site; the browser keeps a one-time nonce (`sessionStorage 'sadara.gnonce'`), Google gets its SHA-256, and Supabase
    checks the pair in `signInWithIdToken` (with a captcha token). Elsewhere it uses Supabase's `signInWithOAuth`.
    The return address is always this site's own `/login` (or `/en/login`), never a value taken from the URL.
    The button shows only when Google is enabled in Supabase. The Google client secret lives only in Supabase and in
    the Pages secret `GOOGLE_CLIENT_SECRET`, never in the repo.
  - Links from auth emails and OAuth returns are read by `handleAuthLink()` in `cloud.js`, which always clears the token
    from the address bar. Wrong-password messages never reveal whether an email has an account.
- **XSS:**
  - Any data that comes from users, from Supabase or from third parties (for example Shopify `products.json`) must go through `esc()` before it reaches `innerHTML`.
  - Better still, use `textContent` or React (which escapes automatically).
  - Allow only `https:` URLs in `src`/`href`. Never use `dangerouslySetInnerHTML` with data.
- **Storage:** `localStorage` holds UI flags only (`sadara.session`, `sadara.lastPath`, `sadara.notesSeen` and similar),
  never tokens or personal data. Sign-out must clear the `sadara.*` keys.
- **Privacy:** do not put emails or personal data in URLs or logs. Do not add new third-party scripts or trackers without asking.
- **Real data:** a real Supabase account may be signed in during browser testing.
  Look, but do not mutate: no saving plans or credits in `/admin`, no sign-out, no deletes. Inject mocks if you need to test writes.
- **Dependencies:** do not add packages unless they are needed. If you do add one, run `npm audit`.

---

## 7. Git and deploy

- Pull `main` before you start editing (section 2, step 0), and fetch again right before you commit or push,
  so you never push over commits you have not seen.
- Work on a branch. **Never commit or push to `main` unless the user asks.** A push to `main` is a production deploy.
- Commit only when asked. Write imperative commit messages that describe the change.
- Never commit `dist/`, `node_modules/` or `tsconfig.tsbuildinfo`. Photos are committed in `public/img/`.
- Do not delete or rename `public/_redirects` or `public/_headers`; the Cloudflare deploy depends on them.
  Build settings (command, output folder, production branch, domain) are changed in the Cloudflare dashboard, not in the repo.

---

## 8. Memory: write down what you learn

**Agent memory lives in `.agents/memory.md`.** It records what the code and git history do not show.

- **Read it** at the start of every task.
- **Add an entry** (newest first) when you learn something the next agent would otherwise rediscover the hard way:
  - an owner decision ("brand colors are locked")
  - a trap ("a media query placed before the base rule loses")
  - something removed on purpose ("profile name box removed at owner request")
  - a known false alarm
- Format: `- YYYY-MM-DD: <fact>. Why: <reason>. Applies to: <files/areas>.` Use absolute dates.
- **Do not** record code structure (this file covers it), step-by-step logs, secrets or personal data.
- If an entry turns out to be wrong or out of date, **edit or delete it**. Do not let wrong memory build up.

## 9. Keep this file current

When you change the architecture, add a route or a runtime file, add a design token or component family,
or the owner sets a new rule, **update `AGENTS.md` in the same change.** Keep it accurate and short.
`CLAUDE.md` only points here; do not split rules between the two files.
