import { useParams } from 'react-router-dom'
import { posts } from '../data'
import { postsEn } from '../en'
import { PageHead } from '../components'
import { Link, useLang, useT } from '../i18n'

/** The posts in the current language; falls back to Arabic if the English list is out of step. */
function usePosts() {
  const lang = useLang()
  return lang === 'en' && postsEn.length === posts.length ? postsEn : posts
}

export function Blog() {
  const t = useT()
  const list = usePosts()
  return (
    <>
      <PageHead title={t('ملاحظات عن التصوير والكتالوج', 'Notes on product photography and catalogs')} sub={t('ما تعلّمناه من متاجر تصوّر معنا كل أسبوع.', 'What we have learned from the stores that shoot with us every week.')} crumbs={[{ label: t('الرئيسية', 'Home'), to: '/' }, { label: t('المدونة', 'Blog') }]} />
      <section className="section">
        <div className="wrap">
          <div className="grid g3">
            {list.map((p) => (
              <Link key={p.slug} to={`/blog/${p.slug}`} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="tiny muted mono">{p.date} · {p.reading}</div>
                <h3 style={{ fontSize: '1.1rem' }}>{p.title}</h3>
                <p className="small muted" style={{ flex: 1 }}>{p.excerpt}</p>
                <span className="link-arrow">{t('اقرأ المقال', 'Read the article')}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}

export function BlogPost() {
  const { slug } = useParams()
  const t = useT()
  const lang = useLang()
  const list = usePosts()
  const post = list.find((p) => p.slug === slug)
  if (!post) {
    return (
      <section className="section">
        <div className="wrap">
          <h1>{t('المقال غير موجود', 'Article not found')}</h1>
          <p className="lead" style={{ margin: '12px 0 20px' }}>{t('قد يكون الرابط قديماً أو نُقل المقال.', 'The link may be out of date, or the article has moved.')}</p>
          <Link to="/blog" className="btn">{t('كل المقالات', 'All articles')}</Link>
        </div>
      </section>
    )
  }
  // English reading times already say "min read"; Arabic adds «للقراءة»
  const reading = (r: string) => (lang === 'en' ? r : `${r} للقراءة`)
  return (
    <>
      <PageHead title={post.title} sub={post.excerpt} crumbs={[{ label: t('الرئيسية', 'Home'), to: '/' }, { label: t('المدونة', 'Blog'), to: '/blog' }, { label: lang === 'en' && post.title.length <= 30 ? post.title : post.title.slice(0, lang === 'en' ? 30 : 18) + '…' }]} />
      <section className="section">
        <div className="wrap split" style={{ alignItems: 'start' }}>
          <div className="prose">
            <div className="tiny muted mono" style={{ marginBottom: 18 }}>{post.date} · {reading(post.reading)}</div>
            {post.body.map((b, i) => (
              <div key={i}>
                {b.h && <h3>{b.h}</h3>}
                {b.p && <p>{b.p}</p>}
                {b.list && <ul>{b.list.map((li) => <li key={li}>{li}</li>)}</ul>}
              </div>
            ))}
            <div className="notice" style={{ marginTop: 26 }}>
              {t('جرّب الخطوات على منتج واحد من متجرك.', 'Try these steps on one product from your store.')} <Link to="/signup" className="underlined">{t('ابدأ مجاناً', 'Start free')}</Link>
            </div>
          </div>
          <aside>
            <h3 style={{ fontSize: '1rem', marginBottom: 12 }}>{t('مقالات أخرى', 'More articles')}</h3>
            <div style={{ display: 'grid', gap: 10 }}>
              {list.filter((p) => p.slug !== post.slug).map((p) => (
                <Link key={p.slug} to={`/blog/${p.slug}`} className="card" style={{ padding: 16 }}>
                  <b style={{ fontSize: '.94rem' }}>{p.title}</b>
                  <div className="tiny muted" style={{ marginTop: 4 }}>{reading(p.reading)}</div>
                </Link>
              ))}
            </div>
          </aside>
        </div>
      </section>
    </>
  )
}
