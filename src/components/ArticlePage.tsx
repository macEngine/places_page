import { useMemo } from 'react';
import './Articles.css';
import { useLocale } from '@/hooks/useLocale';
import { loadArticles, nodeName, relatedPlaces } from '@/core/articles';
import { sanitizeLink, sanitizePlaces, type Place } from '@/core/places';
import { renderMarkdown } from '@/core/markdown';
import rawPlaces from '@/data/places.json';
import { Crumb } from './wiki/Crumb';
import { Sidebox } from './wiki/Sidebox';

const SITE = 'PLACES';

export function ArticlePage({
  slug,
  navigate,
}: {
  slug: string;
  navigate: (rel: string) => void;
}) {
  const { locale, t } = useLocale();
  const articles = useMemo(() => loadArticles(), []);
  const places = useMemo(() => sanitizePlaces(rawPlaces) as Place[], []);
  const article = useMemo(
    () => articles.find((a) => a.slug === slug),
    [articles, slug]
  );
  const html = useMemo(
    () => (article ? renderMarkdown(article.body) : ''),
    [article]
  );
  const related = useMemo(
    () => (article ? relatedPlaces(article, places) : []),
    [article, places]
  );

  if (!article) {
    return (
      <main className="wiki-main">
        <div className="col">
          <div className="card">
            <Crumb
              segments={[{ label: SITE, to: '' }, { label: t('notFound') }]}
              navigate={navigate}
            />
            <h1 style={{ fontSize: 20, margin: '10px 0 6px' }}>
              {locale === 'zh' ? '文章不存在' : 'Article not found'}
            </h1>
            <p style={{ color: 'var(--color-muted)' }}>
              {locale === 'zh'
                ? '没有找到这篇文章，可能链接已失效。'
                : 'No article matches this link.'}
            </p>
            <button type="button" className="name" onClick={() => navigate('articles')}>
              ← {t('allArticles')}
            </button>
          </div>
        </div>
        <aside className="col side" />
      </main>
    );
  }

  const sharedTags = new Set(article.tags);

  return (
    <main className="wiki-main">
      <div className="col">
        <article className="card art">
          <Crumb
            segments={[
              { label: SITE, to: '' },
              { label: nodeName(article.node), to: `nodes/${article.node}` },
              { label: article.title },
            ]}
            navigate={navigate}
          />
          <h1>{article.title}</h1>
          <div className="meta">
            <button
              type="button"
              className="npill"
              onClick={() => navigate(`nodes/${article.node}`)}
            >
              {nodeName(article.node)}
            </button>
            <span className="mono">{article.date}</span>
            {article.tags.map((tag) => (
              <button
                type="button"
                key={tag}
                className="chip"
                onClick={() => navigate(`tags/${encodeURIComponent(tag)}`)}
              >
                {tag}
              </button>
            ))}
          </div>
          {/* Author-controlled repo content (see src/core/markdown.ts). */}
          <div
            className="article-body"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        </article>
      </div>

      <aside className="col side">
        <Sidebox title={t('thisPost')}>
          <p>
            <strong>Node:</strong> {nodeName(article.node)}
          </p>
          <p>
            <strong>{locale === 'zh' ? '时间' : 'Date'}:</strong> {article.date}
          </p>
          <p style={{ marginBottom: 0 }}>
            <strong>Tags:</strong> {article.tags.join('、') || '—'}
          </p>
        </Sidebox>

        <Sidebox title={t('relatedPlaces')}>
          {related.length === 0 ? (
            <p style={{ color: 'var(--color-muted)', marginBottom: 0 }}>
              {t('noSharedPlace')}
            </p>
          ) : (
            related.map((place) => {
              const link = sanitizeLink(place.link);
              return (
                <div className="related-item" key={place.name}>
                  <div className="related-name">
                    {place.name}
                    {link && (
                      <a
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ marginLeft: 6, color: 'var(--color-accent)' }}
                        title={locale === 'zh' ? '打开链接' : 'Open link'}
                      >
                        ↗
                      </a>
                    )}
                  </div>
                  {place.desc && <div className="related-desc">{place.desc}</div>}
                  <div>
                    {place.tags.map((tag) => (
                      <span
                        key={tag}
                        className={`chip${sharedTags.has(tag) ? ' on' : ''}`}
                        style={{ cursor: 'default' }}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </Sidebox>
      </aside>
    </main>
  );
}
