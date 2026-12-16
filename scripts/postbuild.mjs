// GitHub Pages post-build:
// 1. write a real static page for every marketing route, so each URL answers 200
//    with its own title, description and canonical instead of the SPA 404 fallback
// 2. keep index.html as the SPA shell and copy it to 404.html
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'

const SITE = 'https://fashion.sadara-ai.com'
const shell = readFileSync('dist/index.html', 'utf8')
const routes = JSON.parse(readFileSync('seo.routes.json', 'utf8'))

function esc(v) {
  return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

function page(route, meta) {
  const url = SITE + (route === '/' ? '/' : route + '/')
  let html = shell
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

let written = 0
for (const [route, meta] of Object.entries(routes)) {
  if (route === '/') continue
  const dir = join('dist', route)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), page(route, meta))
  written++
}

if (existsSync('dist/index.html')) {
  writeFileSync('dist/404.html', shell)
  writeFileSync('dist/.nojekyll', '')
}
console.log(`postbuild: ${written} static route pages, plus 404.html and .nojekyll`)
