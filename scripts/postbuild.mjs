// GitHub Pages SPA fallback: serve index.html for unknown deep links
import { copyFileSync, writeFileSync, existsSync } from 'node:fs'
const idx = 'dist/index.html'
if (existsSync(idx)) {
  copyFileSync(idx, 'dist/404.html')
  writeFileSync('dist/.nojekyll', '')
  console.log('postbuild: wrote dist/404.html and .nojekyll')
}
