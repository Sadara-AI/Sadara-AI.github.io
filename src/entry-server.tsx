// Build-time pre-render (scripts/postbuild.mjs): draws one public page to HTML in Node, so search engines and link
// previews get the real headings, text and links instead of an empty <div id="root">. The browser still starts the
// app with createRoot (src/main.tsx), which replaces this HTML with the live page.
import { StrictMode } from 'react'
import { renderToPipeableStream } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom/server'
import { AppRoutes } from './App'
import { posts } from './data'
import { postsEn } from './en'

/** Each blog post's address and search text, for postbuild to write a page per post in both languages. */
export const blogPosts = posts.map((p) => {
  const en = postsEn.find((e) => e.slug === p.slug)
  return { slug: p.slug, ar: { title: p.title, excerpt: p.excerpt }, en: en ? { title: en.title, excerpt: en.excerpt } : null }
})

/** The page at `url` as HTML. Waits for lazy pages (the blog) so they are drawn in full, not as a spinner. */
export function render(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    let html = ''
    // the smallest writable stream React's pipe() needs; avoids pulling Node's stream types into the app build
    const sink: any = {
      write(chunk: any) { html += typeof chunk === 'string' ? chunk : new TextDecoder().decode(chunk); return true },
      end() { resolve(html) },
      on() { return sink }, once() { return sink }, emit() { return true }, removeListener() { return sink },
      destroy(err?: unknown) { if (err) reject(err) },
    }
    const stream = renderToPipeableStream(
      <StrictMode>
        <StaticRouter location={url}>
          <AppRoutes />
        </StaticRouter>
      </StrictMode>,
      {
        onAllReady() { stream.pipe(sink) },
        onShellError(err) { reject(err) },
        onError(err) { reject(err) },
      },
    )
    setTimeout(() => { stream.abort(); reject(new Error('timeout ' + url)) }, 15000)
  })
}
