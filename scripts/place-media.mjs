// The photography is committed at the repo root because the upload API cannot
// create folders, so every build has to place it in public/img first. This runs
// from the npm prebuild hook, which covers Cloudflare Pages and any other build.
import { copyFile, mkdir, readdir } from 'node:fs/promises'
import { join } from 'node:path'

const root = process.cwd()
const dest = join(root, 'public', 'img')
await mkdir(dest, { recursive: true })
const files = (await readdir(root)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
for (const f of files) await copyFile(join(root, f), join(dest, f))
console.log(`place-media: ${files.length} files -> public/img`)
