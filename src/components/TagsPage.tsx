import { useMemo, useState } from 'react';
import { useLocale } from '@/hooks/useLocale';
import { loadArticles, nodeName, NODES } from '@/core/articles';
import { sanitizePlaces, type Place } from '@/core/places';
import rawPlaces from '@/data/places.json';
import {
  allItems,
  stats,
  tagIndex,
  PLACES_NODE,
  PLACES_NODE_NAME,
} from '@/core/wikiItems';
import { StatsBox } from './wiki/StatsBox';

type SortKey = 'name' | 'count' | 'date';

/** Tags index: oc_wiki's tag/index.html (tags_index). Counts include places. */
export function TagsPage({ navigate }: { navigate: (rel: string) => void }) {
  const { locale, t } = useLocale();
  const articles = useMemo(() => loadArticles(), []);
  const places = useMemo(() => sanitizePlaces(rawPlaces) as Place[], []);
  const index = useMemo(
    () => Array.from(tagIndex(allItems(articles, places)).values()),
    [articles, places]
  );
  const siteStats = useMemo(
    () => stats(articles, places, NODES.length),
    [articles, places]
  );

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({
    key: 'count',
    desc: true,
  });

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = q ? index.filter((r) => r.tag.toLowerCase().includes(q)) : index;
    const dir = sort.desc ? -1 : 1;
    out = [...out].sort((a, b) => {
      if (sort.key === 'name') return a.tag.localeCompare(b.tag, 'zh') * dir;
      if (sort.key === 'count') return (a.count - b.count || a.latest.localeCompare(b.latest)) * dir;
      return (a.latest < b.latest ? -1 : a.latest > b.latest ? 1 : 0) * dir;
    });
    return out;
  }, [index, query, sort]);

  const toggleSort = (key: SortKey) =>
    setSort((prev) =>
      prev.key === key
        ? { key, desc: !prev.desc }
        : { key, desc: key !== 'name' }
    );
  const arrow = (key: SortKey) =>
    sort.key === key ? (sort.desc ? ' ↓' : ' ↑') : '';

  const total = index.length;
  const shown = rows.length !== total ? `${rows.length} / ${total}` : `${total}`;
  const unit = locale === 'zh' ? '个' : '';

  const nodePill = (id: string) =>
    id === PLACES_NODE
      ? { label: PLACES_NODE_NAME, to: 'places' }
      : { label: nodeName(id), to: `nodes/${id}` };

  return (
    <main className="wiki-main">
      <div className="col">
        <section className="card list">
          <div className="dt-head">
            <h2>
              Tags
              <span>
                {shown} {unit}
              </span>
            </h2>
            <form className="dt-search" onSubmit={(e) => e.preventDefault()}>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('searchTags')}
                autoComplete="off"
                aria-label={t('searchTags')}
              />
            </form>
          </div>
          <div className="dt-wrap">
            <table className="dt">
              <thead>
                <tr>
                  <th
                    className={`sortable c-id${sort.key === 'name' ? ' on' : ''}`}
                    onClick={() => toggleSort('name')}
                  >
                    {locale === 'zh' ? '标签' : 'Tag'}
                    <i>{arrow('name')}</i>
                  </th>
                  <th
                    className={`sortable c-node${sort.key === 'count' ? ' on' : ''}`}
                    onClick={() => toggleSort('count')}
                  >
                    {t('colPosts')}
                    <i>{arrow('count')}</i>
                  </th>
                  <th className="c-node">{t('colNode')}</th>
                  <th className="c-tags">{t('colIncludes')}</th>
                  <th
                    className={`sortable c-date${sort.key === 'date' ? ' on' : ''}`}
                    onClick={() => toggleSort('date')}
                  >
                    {t('colRecent')}
                    <i>{arrow('date')}</i>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr className="noresult">
                    <td colSpan={5}>{t('noMatch')}</td>
                  </tr>
                ) : (
                  rows.map((r) => (
                    <tr key={r.tag}>
                      <td className="c-id">
                        <button
                          type="button"
                          className="id"
                          onClick={() => navigate(`tags/${encodeURIComponent(r.tag)}`)}
                        >
                          {r.tag}
                        </button>
                      </td>
                      <td className="c-node mono">{r.count}</td>
                      <td className="c-node">
                        {r.nodes.map((id) => {
                          const pill = nodePill(id);
                          return (
                            <button
                              type="button"
                              key={id}
                              className="npill"
                              style={{ marginRight: 4 }}
                              onClick={() => navigate(pill.to)}
                            >
                              {pill.label}
                            </button>
                          );
                        })}
                      </td>
                      <td className="c-tags">
                        {r.items.slice(0, 6).map((it, i) => (
                          <div className="cite" key={`${it.kind}:${it.slug}`}>
                            <span className="n">{i + 1}.</span>
                            <button
                              type="button"
                              className="name"
                              style={{ fontWeight: 400, fontSize: '12.5px' }}
                              onClick={() => navigate(it.href)}
                            >
                              {it.title}
                            </button>
                          </div>
                        ))}
                        {r.items.length > 6 && (
                          <div className="cite hint">
                            … {locale === 'zh' ? `共 ${r.items.length} 篇` : `${r.items.length} total`}
                          </div>
                        )}
                      </td>
                      <td className="c-date mono">{r.latest}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <aside className="col side">
        <StatsBox stats={siteStats} />
      </aside>
    </main>
  );
}
