import { Link, useParams } from 'react-router-dom'
import { posts } from '../data'
import { PageHead } from '../components'

export function Blog() {
  return (
    <>
      <PageHead title="ملاحظات عن التصوير والكتالوج" sub="ما تعلّمناه من متاجر تصوّر معنا كل أسبوع." crumbs={[{ label: 'الرئيسية', to: '/' }, { label: 'المدونة' }]} />
      <section className="section">
        <div className="wrap">
          <div className="grid g3">
            {posts.map((p) => (
              <Link key={p.slug} to={`/blog/${p.slug}`} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="tiny muted mono">{p.date} · {p.reading}</div>
                <h3 style={{ fontSize: '1.1rem' }}>{p.title}</h3>
                <p className="small muted" style={{ flex: 1 }}>{p.excerpt}</p>
                <span className="link-arrow">اقرأ المقال</span>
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
  const post = posts.find((p) => p.slug === slug)
  if (!post) {
    return (
      <section className="section">
        <div className="wrap">
          <h1>المقال غير موجود</h1>
          <p className="lead" style={{ margin: '12px 0 20px' }}>قد يكون الرابط قديماً أو نُقل المقال.</p>
          <Link to="/blog" className="btn">كل المقالات</Link>
        </div>
      </section>
    )
  }
  return (
    <>
      <PageHead title={post.title} sub={post.excerpt} crumbs={[{ label: 'الرئيسية', to: '/' }, { label: 'المدونة', to: '/blog' }, { label: post.title.slice(0, 18) + '…' }]} />
      <section className="section">
        <div className="wrap split" style={{ alignItems: 'start' }}>
          <div className="prose">
            <div className="tiny muted mono" style={{ marginBottom: 18 }}>{post.date} · {post.reading} للقراءة</div>
            {post.body.map((b, i) => (
              <div key={i}>
                {b.h && <h3>{b.h}</h3>}
                {b.p && <p>{b.p}</p>}
                {b.list && <ul>{b.list.map((li) => <li key={li}>{li}</li>)}</ul>}
              </div>
            ))}
            <div className="notice" style={{ marginTop: 26 }}>
              جرّب الخطوات على منتج واحد من متجرك. <Link to="/signup" className="underlined">ابدأ مجاناً</Link>
            </div>
          </div>
          <aside>
            <h3 style={{ fontSize: '1rem', marginBottom: 12 }}>مقالات أخرى</h3>
            <div style={{ display: 'grid', gap: 10 }}>
              {posts.filter((p) => p.slug !== post.slug).map((p) => (
                <Link key={p.slug} to={`/blog/${p.slug}`} className="card" style={{ padding: 16 }}>
                  <b style={{ fontSize: '.94rem' }}>{p.title}</b>
                  <div className="tiny muted" style={{ marginTop: 4 }}>{p.reading} للقراءة</div>
                </Link>
              ))}
            </div>
          </aside>
        </div>
      </section>
    </>
  )
}
