import { useMemo } from 'react';
import { useLocale } from '@/hooks/useLocale';
import {
  nodeName,
  relatedPlaces,
  type Article,
} from '@/core/articles';
import { sanitizeLink, type Place } from '@/core/places';
import { renderMarkdown } from '@/core/markdown';

interface ArticlePageProps {
  slug: string;
  articles: Article[];
  places: Place[];
  /** Navigate to a path relative to BASE_URL, e.g. 'articles' or 'articles?tag=x'. */
  navigate: (rel: string) => void;
}

export function ArticlePage({
  slug,
  articles,
  places,
  navigate,
}: ArticlePageProps) {
  const { locale } = useLocale();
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

  const backLink = (
    <button
      type="button"
      className="art-name"
      onClick={() => navigate('articles')}
    >
      ← {locale === 'zh' ? '全部文章' : 'All articles'}
    </button>
  );

  if (!article) {
    return (
      <main className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6 sm:py-6">
        <div className="articles">
          <div className="art-card" style={{ padding: '24px' }}>
            <h1
              className="text-lg font-bold"
              style={{ color: 'var(--color-text)' }}
            >
              {locale === 'zh' ? '文章不存在' : 'Article not found'}
            </h1>
            <p
              className="mt-2 text-sm"
              style={{ color: 'var(--color-muted)' }}
            >
              {locale === 'zh'
                ? '没有找到这篇文章，可能链接已失效。'
                : 'No article matches this link.'}
            </p>
            <div className="mt-3">{backLink}</div>
          </div>
        </div>
      </main>
    );
  }

  const sharedTags = new Set(article.tags);

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6 sm:py-6">
      <div className="articles grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_340px]">
        {/* Left: article */}
        <div className="min-w-0">
          <article className="art-card" style={{ padding: '20px 22px' }}>
            <div className="mb-3">{backLink}</div>
            <h1
              className="text-2xl font-bold"
              style={{ color: 'var(--color-text)' }}
            >
              {article.title}
            </h1>
            <div className="mt-2 mb-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="art-npill"
                onClick={() =>
                  navigate(`articles?node=${encodeURIComponent(article.node)}`)
                }
              >
                {nodeName(article.node)}
              </button>
              <span
                className="art-c-date"
                style={{ color: 'var(--color-muted)' }}
              >
                {article.date}
              </span>
              {article.tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="art-chip"
                  onClick={() =>
                    navigate(`articles?tag=${encodeURIComponent(tag)}`)
                  }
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

        {/* Right: metadata + related places */}
        <aside className="flex min-w-0 flex-col gap-6">
          <div className="art-sidebox">
            <div className="h">{locale === 'zh' ? '本文' : 'This post'}</div>
            <div className="b">
              <p>
                <strong>Node:</strong> {nodeName(article.node)}
              </p>
              <p>
                <strong>{locale === 'zh' ? '时间' : 'Date'}:</strong>{' '}
                {article.date}
              </p>
              <p style={{ marginBottom: 0 }}>
                <strong>Tags:</strong> {article.tags.join('、') || '—'}
              </p>
            </div>
          </div>

          <div className="art-sidebox">
            <div className="h">{locale === 'zh' ? '相关地点' : 'Related places'}</div>
            <div className="b">
              {related.length === 0 ? (
                <p style={{ color: 'var(--color-muted)', marginBottom: 0 }}>
                  {locale === 'zh'
                    ? '没有共享标签的地点'
                    : 'No places share a tag'}
                </p>
              ) : (
                related.map((place) => {
                  const link = sanitizeLink(place.link);
                  return (
                    <div className="art-related-item" key={place.name}>
                      <div className="art-related-name">
                        {place.name}
                        {link && (
                          <a
                            href={link}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              marginLeft: 6,
                              color: 'var(--color-accent)',
                            }}
                            title={locale === 'zh' ? '打开链接' : 'Open link'}
                          >
                            ↗
                          </a>
                        )}
                      </div>
                      {place.desc && (
                        <div className="art-related-desc">{place.desc}</div>
                      )}
                      <div>
                        {place.tags.map((tag) => (
                          <span
                            key={tag}
                            className={`art-chip${sharedTags.has(tag) ? ' on art-shared' : ''}`}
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
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
