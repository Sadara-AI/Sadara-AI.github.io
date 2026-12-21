// Pages post-build:
// 1. write a real static page for every marketing route, so each URL answers 200
//    with its own title, description and canonical instead of the SPA 404 fallback
// 2. draw each of those pages to real HTML inside <div id="root"> (src/entry-server.tsx, built to dist-ssr/ by
//    `npm run build`), so search engines and link previews read the headings, text and links without running script.
//    The browser app still starts with createRoot and replaces that HTML. A page that fails to draw keeps the empty shell.
// 3. keep the empty shell for the signed-in routes at /app-shell/ (public/_redirects points /app, /login, /admin there;
//    the home page now carries its own content, so it can no longer double as their shell) and as 404.html
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const SITE = 'https://studio.sadara-ai.com'
const shell = readFileSync('dist/index.html', 'utf8')
const routes = JSON.parse(readFileSync('seo.routes.json', 'utf8'))

function esc(v) {
  return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

// Arabic at /route/, English at /en/route/ (src/i18n.tsx). Each page names both versions with hreflang.
const urlOf = (route, lang) => SITE + (lang === 'en' ? (route === '/' ? '/en/' : '/en' + route + '/') : (route === '/' ? '/' : route + '/'))

function page(route, meta, lang) {
  const url = urlOf(route, lang)
  let html = shell
  if (lang === 'en') {
    html = html.replace('<html lang="ar" dir="rtl">', '<html lang="en" dir="ltr">')
    html = html.replace(/<meta property="og:locale" content="[^"]*"/, '<meta property="og:locale" content="en_US"')
    html = html.replace(/<meta property="og:site_name" content="[^"]*"/, '<meta property="og:site_name" content="Sadara Studio"')
    html = html.replace(/<meta name="author" content="[^"]*"/, '<meta name="author" content="Sadara Studio"')
    html = html.replace(/<meta property="og:image:alt" content="[^"]*"/, '<meta property="og:image:alt" content="A product photo on a generated model in Sadara Studio"')
  }
  html = html.replace(/<link rel="alternate" hreflang="ar" href="[^"]*"/, `<link rel="alternate" hreflang="ar" href="${urlOf(route, 'ar')}"`)
  html = html.replace(/<link rel="alternate" hreflang="en" href="[^"]*"/, `<link rel="alternate" hreflang="en" href="${urlOf(route, 'en')}"`)
  html = html.replace(/<link rel="alternate" hreflang="x-default" href="[^"]*"/, `<link rel="alternate" hreflang="x-default" href="${urlOf(route, 'ar')}"`)
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(meta.title)}</title>`)
  html = html.replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${esc(meta.description)}"`)
  html = html.replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${url}"`)
  html = html.replace(/<meta property="og:title" content="[^"]*"/, `<meta property="og:title" content="${esc(meta.title)}"`)
  html = html.replace(/<meta property="og:description" content="[^"]*"/, `<meta property="og:description" content="${esc(meta.description)}"`)
  html = html.replace(/<meta property="og:url" content="[^"]*"/, `<meta property="og:url" content="${url}"`)
  html = html.replace(/<meta name="twitter:title" content="[^"]*"/, `<meta name="twitter:title" content="${esc(meta.title)}"`)
  html = html.replace(/<meta name="twitter:description" content="[^"]*"/, `<meta name="twitter:description" content="${esc(meta.description)}"`)
  return html
}

const ROOT = '<div id="root"></div>'
const SSR = resolve('dist-ssr/entry-server.js')
let render = null
let blogPosts = []
if (existsSync(SSR)) {
  // DocLang's useLayoutEffect only runs in the browser; React's warning about it would repeat for every page
  const warn = console.error
  console.error = (...a) => { if (!String(a[0]).includes('useLayoutEffect does nothing on the server')) warn(...a) }
  const ssr = await import(pathToFileURL(SSR).href)
  render = ssr.render
  blogPosts = ssr.blogPosts ?? []
}
let drawn = 0
const failed = []
async function withContent(html, path) {
  if (!render) return html
  try {
    const body = await render(path)
    drawn++
    return html.replace(ROOT, `<div id="root">${body}</div>`)
  } catch (e) {
    failed.push(`${path} (${String(e?.message ?? e).slice(0, 120)})`)
    return html
  }
}

let written = 0
for (const [route, meta] of Object.entries(routes)) {
  // the Arabic home page is dist/index.html itself
  const arDir = route === '/' ? 'dist' : join('dist', route)
  mkdirSync(arDir, { recursive: true })
  writeFileSync(join(arDir, 'index.html'), await withContent(route === '/' ? shell : page(route, meta, 'ar'), route))
  if (route !== '/') written++
  if (meta.en) {
    const dir = join('dist', 'en', route)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'index.html'), await withContent(page(route, meta.en, 'en'), route === '/' ? '/en' : '/en' + route))
    written++
  }
}

// a page per blog post in each language (src/data.ts posts, src/en.ts postsEn), so /blog/<slug> answers 200 with
// its own title, description and content instead of the 404 document
const postUrls = []
for (const post of blogPosts) {
  const route = '/blog/' + post.slug
  const ar = { title: `${post.ar.title} — استوديو صدارة`, description: post.ar.excerpt }
  mkdirSync(join('dist', route), { recursive: true })
  writeFileSync(join('dist', route, 'index.html'), await withContent(page(route, ar, 'ar'), route))
  written++
  postUrls.push(urlOf(route, 'ar'))
  if (post.en) {
    const en = { title: `${post.en.title} — Sadara Studio`, description: post.en.excerpt }
    mkdirSync(join('dist', 'en', route), { recursive: true })
    writeFileSync(join('dist', 'en', route, 'index.html'), await withContent(page(route, en, 'en'), '/en' + route))
    written++
    postUrls.push(urlOf(route, 'en'))
  }
}
// the posts join the sitemap that public/sitemap.xml ships (the fixed pages are listed there by hand)
if (postUrls.length && existsSync('dist/sitemap.xml')) {
  const day = new Date().toISOString().slice(0, 10)
  const entries = postUrls.map((u) => `  <url>\n    <loc>${u}</loc>\n    <lastmod>${day}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.6</priority>\n  </url>\n`).join('')
  const map = readFileSync('dist/sitemap.xml', 'utf8')
  writeFileSync('dist/sitemap.xml', map.replace('</urlset>', entries + '</urlset>'))
}

if (existsSync('dist/index.html')) {
  // the signed-in routes and unknown URLs get the empty shell, never another page's content
  const empty = shell.replace(/<meta name="robots" content="[^"]*"/, '<meta name="robots" content="noindex, follow"')
  mkdirSync('dist/app-shell', { recursive: true })
  writeFileSync('dist/app-shell/index.html', empty)
  writeFileSync('dist/404.html', shell)
  writeFileSync('dist/.nojekyll', '')
}
console.log(`postbuild: ${written} static route pages, plus 404.html and .nojekyll`)
console.log(`postbuild: ${drawn} pages drawn to HTML${render ? '' : ' (no dist-ssr build: pages left empty)'}`)
if (failed.length) console.log(`postbuild: left empty: ${failed.join('; ')}`)
