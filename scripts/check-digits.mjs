// Fails the build if Arabic-Indic digits (٠-٩ / ۰-۹) appear in shipped source.
// gate.js is the runtime normalizer and keeps its mapping table, so it is skipped.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const SKIP = new Set(['public/gate.js', 'scripts/check-digits.mjs', 'package-lock.json'])
const EXT = /\.(tsx?|jsx?|css|html|mjs)$/
const RE = /[\u0660-\u0669\u06F0-\u06F9]/

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (EXT.test(name)) out.push(p)
  }
  return out
}

const files = ['index.html', ...walk('src'), ...walk('public'), ...walk('scripts')]
const bad = []
for (const f of files) {
  const key = f.replace(/^\.\//, '')
  if (SKIP.has(key)) continue
  const text = readFileSync(f, 'utf8')
  const m = text.match(RE)
  if (m) bad.push(`${f}: contains ${m[0]}`)
}
if (bad.length) {
  console.error('Arabic-Indic digits found:\n' + bad.join('\n'))
  process.exit(1)
}
console.log(`digit check: clean across ${files.length} files`)
