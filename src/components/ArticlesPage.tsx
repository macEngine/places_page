import { useEffect, useMemo, useState } from 'react';
import './Articles.css';
import { useLocale } from '@/hooks/useLocale';
import {
  NODES,
  collectArticleTags,
  loadArticles,
  matchesArticle,
  nodeName,
  type Article,
} from '@/core/articles';
import { sanitizePlaces, type Place } from '@/core/places';
import { parseQuery } from '@/core/search';
import rawPlaces from '@/data/places.json';
import { TagMultiSelect } from './TagMultiSelect';
import { ArticlePage } from './ArticlePage';

const BASE = import.meta.env.BASE_URL;

function slugFromPath(pathname: string): string | null {
  const rest = pathname.slice(BASE.length).replace(/\/$/, '');
  const match = rest.match(/^articles\/(.+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

type SortKey = 'title' | 'date';

/**
 * Articles feature entry. Owns the `/articles` ↔ `/articles/<slug>` routing by
 * reading location directly and reacting to popstate, so the detail page's
 * Back button returns to the (URL-encoded) filtered list.
 */
export function ArticlesPage() {
  const articles = useMemo(() => loadArticles(), []);
  const places = useMemo(() => sanitizePlaces(rawPlaces) as Place[], []);
  const [loc, setLoc] = useState(() => ({
    path: window.location.pathname,
    search: window.location.search,
  }));

  useEffect(() => {
    const onPop = () =>
      setLoc({
        path: window.location.pathname,
        search: window.location.search,
      });
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (rel: string) => {
    window.history.pushState(null, '', BASE + rel);
    setLoc({ path: window.location.pathname, search: window.location.search });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const slug = slugFromPath(loc.path);
  if (slug !== null) {
    return (
      <ArticlePage
        slug={slug}
        articles={articles}
        places={places}
        navigate={navigate}
      />
    );
  }

  return (
    <ArticlesList
      key={loc.search}
      articles={articles}
      initialSearch={loc.search}
      navigate={navigate}
    />
  );
}

interface ArticlesListProps {
  articles: Article[];
  initialSearch: string;
  navigate: (rel: string) => void;
}

function ArticlesList({ articles, initialSearch, navigate }: ArticlesListProps) {
  const { locale } = useLocale();
  const initial = useMemo(() => {
    const p = new URLSearchParams(initialSearch);
    return {
      node: p.get('node') ?? '',
      q: p.get('q') ?? '',
      tags: p.getAll('tag'),
      not: p.getAll('not'),
    };
  }, [initialSearch]);

  const [node, setNode] = useState(initial.node);
  const [query, setQuery] = useState(initial.q);
  const [requiredTags, setRequiredTags] = useState<string[]>(initial.tags);
  const [excludedTags, setExcludedTags] = useState<string[]>(initial.not);
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({
    key: 'date',
    desc: true,
  });

  // Keep the URL in sync so a filtered view is shareable; replaceState (not
  // pushState) avoids spamming history while typing or toggling filters.
  useEffect(() => {
    const params = new URLSearchParams();
    if (node) params.set('node', node);
    for (const t of requiredTags) params.append('tag', t);
    for (const t of excludedTags) params.append('not', t);
    if (query.trim()) params.set('q', query.trim());
    const qs = params.toString();
    window.history.replaceState(
      null,
      '',
      BASE + 'articles' + (qs ? `?${qs}` : '')
    );
  }, [node, requiredTags, excludedTags, query]);

  const nodeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of articles) counts.set(a.node, (counts.get(a.node) ?? 0) + 1);
    return counts;
  }, [articles]);

  // Tag options come from the node-scoped set, not the search result, so that
  // selecting one tag does not hide all the others.
  const scoped = useMemo(
    () => (node ? articles.filter((a) => a.node === node) : articles),
    [articles, node]
  );
  const tagOptions = useMemo(() => collectArticleTags(scoped), [scoped]);

  const terms = useMemo(() => parseQuery(query), [query]);
  const filtered = useMemo(() => {
    const out = articles.filter((a) =>
      matchesArticle(a, terms, requiredTags, excludedTags, node || undefined)
    );
    const dir = sort.desc ? -1 : 1;
    return out.sort((a, b) => {
      const cmp =
        sort.key === 'title'
          ? a.title.localeCompare(b.title, 'zh')
          : a.date.localeCompare(b.date) || a.slug.localeCompare(b.slug);
      return cmp * dir;
    });
  }, [articles, terms, requiredTags, excludedTags, node, sort]);

  const total = scoped.length;
  const shownCount =
    filtered.length !== total
      ? `${filtered.length} / ${total}`
      : `${total}`;
  const unit = locale === 'zh' ? '篇' : filtered.length === 1 ? 'post' : 'posts';
  const headTitle = node
    ? nodeName(node)
    : locale === 'zh'
      ? '全部'
      : 'All';

  const toggleSort = (key: SortKey) => {
    setSort((prev) =>
      prev.key === key
        ? { key, desc: !prev.desc }
        : { key, desc: key === 'date' }
    );
  };
  const sortArrow = (key: SortKey) =>
    sort.key === key ? (sort.desc ? ' ↓' : ' ↑') : '';

  const toggleRequired = (tag: string) =>
    setRequiredTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6 sm:py-6">
      <div className="articles grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_340px]">
        {/* Left: list */}
        <div className="min-w-0">
          <section className="art-card">
            {/* node bar */}
            <div className="art-subbar">
              <button
                type="button"
                className={`art-pill${node === '' ? ' on' : ''}`}
                onClick={() => setNode('')}
              >
                {locale === 'zh' ? '全部' : 'All'}
                <small>{articles.length}</small>
              </button>
              {NODES.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className={`art-pill${node === n.id ? ' on' : ''}`}
                  onClick={() => setNode(node === n.id ? '' : n.id)}
                >
                  {n.name}
                  <small>{nodeCounts.get(n.id) ?? 0}</small>
                </button>
              ))}
            </div>

            {/* header: title + search */}
            <div className="art-dt-head">
              <h2>
                {headTitle}
                <span>
                  {shownCount} {unit}
                </span>
              </h2>
              <form className="art-search" onSubmit={(e) => e.preventDefault()}>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    locale === 'zh'
                      ? '搜索名称、摘要、标签'
                      : 'Search title, blurb, tags'
                  }
                  autoComplete="off"
                  aria-label={locale === 'zh' ? '搜索文章' : 'Search articles'}
                />
              </form>
            </div>

            {/* table */}
            <div className="art-dt-wrap">
              <table className="art-dt">
                <thead>
                  <tr>
                    <th
                      className={`sortable art-c-name${sort.key === 'title' ? ' on' : ''}`}
                      onClick={() => toggleSort('title')}
                    >
                      {locale === 'zh' ? '名称' : 'Name'}
                      <i>{sortArrow('title')}</i>
                    </th>
                    <th className="art-c-node">Node</th>
                    <th className="art-c-tags">Tags</th>
                    <th
                      className={`sortable art-c-date${sort.key === 'date' ? ' on' : ''}`}
                      onClick={() => toggleSort('date')}
                    >
                      {locale === 'zh' ? '时间' : 'Date'}
                      <i>{sortArrow('date')}</i>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr className="art-noresult">
                      <td colSpan={4}>
                        {locale === 'zh'
                          ? '没有匹配的文章'
                          : 'No matching articles'}
                      </td>
                    </tr>
                  ) : (
                    filtered.map((a) => (
                      <tr key={a.slug}>
                        <td className="art-c-name">
                          <button
                            type="button"
                            className="art-name"
                            onClick={() =>
                              navigate(`articles/${encodeURIComponent(a.slug)}`)
                            }
                          >
                            {a.title}
                          </button>
                          {a.blurb && <div className="art-blurb">{a.blurb}</div>}
                        </td>
                        <td className="art-c-node">
                          <button
                            type="button"
                            className="art-npill"
                            onClick={() => setNode(a.node)}
                          >
                            {nodeName(a.node)}
                          </button>
                        </td>
                        <td className="art-c-tags">
                          {a.tags.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              className={`art-chip${requiredTags.includes(tag) ? ' on' : ''}`}
                              onClick={() => toggleRequired(tag)}
                            >
                              {tag}
                            </button>
                          ))}
                        </td>
                        <td className="art-c-date">{a.date}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Right: filter + links */}
        <aside className="flex min-w-0 flex-col gap-6">
          <div className="art-sidebox">
            <div className="h">Filter</div>
            <div className="b">
              <div className="art-fl">Tags:</div>
              <TagMultiSelect
                options={tagOptions}
                selected={requiredTags}
                onChange={setRequiredTags}
              />
              <div className="art-fl">Not Tags:</div>
              <TagMultiSelect
                options={tagOptions}
                selected={excludedTags}
                onChange={setExcludedTags}
              />
            </div>
          </div>

          <div className="art-sidebox">
            <div className="h">Links</div>
            <div className="b">
              <ul>
                {NODES.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      className="art-name"
                      style={{ fontSize: 13 }}
                      onClick={() => setNode(n.id)}
                    >
                      {n.name}
                    </button>
                    {n.links.map((link) => (
                      <span key={link.url}>
                        {' · '}
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: 'var(--color-accent)' }}
                        >
                          {link.label}
                        </a>
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
