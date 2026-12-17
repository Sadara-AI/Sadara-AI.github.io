# Agent memory: Sadara Studio

Decisions, traps and context that the code and git history do not show. Newest first.
Rules for this file are in AGENTS.md section 8. Edit or delete entries that are no longer true.

## Owner decisions
- 2026-12-17: The image model is picked from a fixed list in admin settings (`GEN_MODELS` in admin.js: Nano Banana 3 default, Seedream 5.5, GPT Image 2.6). A model added there may also need a size rule in `generate` (OpenAI models want WIDTHxHEIGHT, the rest take "1K/2K/4K" plus aspect_ratio). Comparison on 2026-12-17: Nano Banana 3 kept garment details best and gave the largest image. Why: owner asked for a select box. Applies to: public/admin.js, supabase/functions/generate.
- 2026-12-17: Trap: Chrome autofilled the site login email and password into the admin settings form (email into the sender field, password into the OpenRouter key field), and the old save sent empty key fields as "clear". So a save could wipe the key or store the login password as the key. Key fields now use autocomplete="new-password", empty means "keep", and clearing needs the explicit checkbox. Why: a real autofill seen on localhost. Applies to: admin.js `field()` and `saveSettings()`.
- 2026-12-17: The wizard sends `garment: {name, category}` for demo products (not for uploads) and `generate` turns the category into a garment type in the prompt (`GARMENT` map). A folded abaya photo came out as a short jacket without it. Add new product categories to `GARMENT`. The demo abaya product uses `product-abaya.jpg`; `product-01.jpg` stays because the home before/after pairs it with `look-01.jpg`. Applies to: studio.tsx, generate/index.ts, src/data.ts.
- 2026-12-17: Hosting moved from GitHub Pages to Cloudflare Pages on main (`deploy.yml` and `public/CNAME` deleted, `_headers`, `_redirects` and `place-media.mjs` added). The old workflow also ran the digit guard and a required-files check; nothing runs either on deploy now. Why: owner change on main. Applies to: AGENTS.md sections 1, 5 and 7, public/_redirects.
- 2026-12-16: Billing shows real data: `profiles.plan` (free = the "المبتدئة" plan, 150 a month), `profiles.credits`, and `credit_ledger` (id, delta, reason, session_id, created_at). Reason codes become Arabic in `moveLabel()` (for example "signup grant" → «رصيد الترحيب»). Payments are not wired: changing plan only shows an inline note, and invoices stay empty. The old cloud.js text patches for the plan card, invoices, "رصيداً مستخدماً" and the sidebar "من N شهرياً" line were removed. The sidebar credits card is React now (`useAccount`).
- 2026-12-16: No buttons in the app header, and no disabled "(0)" buttons. Why: owner said they break the mobile layout. `AppShell` no longer accepts `actions`. Applies to: components.tsx and all /app pages.
- 2026-12-16: Settings page added at `/app/settings`: name (RPC `set_my_name`), email change (`auth.updateUser`, confirmed by a link), password (re-checks the current password with `signInWithPassword` first), integrations (Shopify works; Salla and API marked "قريباً", matching the public /integrations page), studio defaults (`localStorage sadara.prefs`), sign out everywhere (`signOut({scope:'global'})`). Account deletion only points to /help; there is no delete RPC and the /help form does not send yet.
- 2026-12-16: Products and My Images now show real Supabase rows ("منتجاتي" / "صوري") with demo data in a separate tab. The connected store is only remembered on this device (`sadara.store`); no server-side table exists for it. Real sample images have `url = null`, so they show a placeholder.
- 2026-12-16: Clay `#b4462a` and pine `#1e3a33` (and their `-2`/`-soft` variants) must not change. Why: owner instruction. Only neutrals, shadows, radii and icons follow the reference Studio app design (`sadara-studio` repo, Next.js + Tailwind). Applies to: styles.css, admin.css, index.html checklist SVG.
- 2026-12-16: The app header (`AppShell` appbar) has no "جلسة جديدة" button. Why: owner removed it. The dashboard keeps a page-level "جلسة تصوير جديدة" button, as in the reference. Applies to: components.tsx, app.tsx.
- 2026-12-16: The profile name box (`#sd-profile`, "اسمك أو اسم متجرك") was removed at owner request, along with its code in cloud.js. Name editing now lives in `/app/settings` (Account section). Applies to: cloud.js, app.tsx, workspace.tsx.
- 2026-12-16: The app home layout follows the reference dashboard (https://sadara-studio.vercel.app/dashboard): welcome heading, 4 linked stat cards, quick actions, recent sessions table (7 columns) and recent images grid (5 columns). Applies to: app.tsx `Dashboard`.
- 2026-12-16: The app and admin headers both use a user dropdown (name, email, links, sign-out) and the app header also has a notification bell. The old `gate.js` "خروج" button is skipped when `.um` exists. Applies to: components.tsx, admin.js, gate.js.

## Traps
- 2026-12-17: The `generate` function used to ignore `model_key` and the wizard always saved `gender: 'f'`, so men and children came out as women. Now the function's `CAST` map (keyed by data.ts model ids) drives the prompt and the gender. A new model in data.ts without a CAST entry falls back to a generic adult. Applies to: supabase/functions/generate, src/data.ts.
- 2026-12-17: The local Supabase CLI is signed in to a different account and cannot see this project. Edge Functions were deployed by pasting the code into the dashboard editor and clicking "Deploy updates" (asks to confirm; no automatic rollback). Applies to: supabase/functions.
- 2026-12-17: `_redirects` must send SPA routes to `/`, not `/index.html`. Pages answers `/index.html` with a 301 to `/`, which bounced visitors to the home page. Applies to: public/_redirects.
- 2026-12-16: `html, body { overflow-x: hidden }` breaks `position: sticky` (sidebar, header and wizard rail stopped sticking). Use `overflow-x: clip`. Applies to: public/fix.css.
- 2026-12-16: A `@media` override written *before* its base rule loses. The wizard rail stayed sticky on mobile and covered the filters. Applies to: styles.css.
- 2026-12-16: `#adm a` / `#adm button` outranked admin component classes (invisible primary button text). Fixed with `:where(#adm)`. Applies to: admin.css.
- 2026-12-16: React `<Link to="/admin">` showed NotFound. `/admin` is vanilla: React renders `null` there and cloud.js reloads when entering or leaving `/admin` via `sd:route`. Applies to: App.tsx, cloud.js.
- 2026-12-16: cloud.js finds React text by Arabic labels and `data-sync` hooks. Renaming «الرصيد المتاح» / «الرصيد المتبقي» or removing `data-sync` silently stops real numbers from showing. Applies to: app.tsx, components.tsx, cloud.js.
- 2026-12-16: Panels that cloud.js injects must go inside `.appmain` and check the path, or they stick around on other routes after client navigation. Applies to: cloud.js importPanel.

## Known false alarms and leftovers
- 2026-12-16: `scripts/check-digits.mjs` reports `public/gate.js` and itself on Windows only (backslash paths vs. its SKIP set). It passes on Linux.
- 2026-12-17: postbuild still writes `dist/.nojekyll`, a GitHub Pages leftover. It is harmless on Cloudflare; the build's expected last line still names it.
- 2026-12-16: `src/src/` is a stale duplicate of `src/`. It is unused; do not edit it.
- 2026-12-16: `public/polish.js` was deleted; its DOM reorders and copy changes were moved into the React source. Do not bring back DOM-reordering scripts; they fight React.
- 2026-12-16: The studio wizard and the dashboard images still use demo data from `src/data.ts`. Only the dashboard stats, the sessions table and the credits come from Supabase.

## Security notes
- 2026-12-16: The Shopify import moved from cloud.js into React (`ImportPanel` in workspace.tsx). Store data is cut down to strings, images allowed only from `https:`, and React escapes the text. Tested with a fake response carrying `<img onerror>` and `javascript:` URLs.
- 2026-12-16: The old cloud.js import panel rendered third-party `products.json` data with raw `innerHTML` (XSS). That code is gone. Rule: any outside data that goes into `innerHTML` must pass through `esc()`, and URLs must be `https:` only.
