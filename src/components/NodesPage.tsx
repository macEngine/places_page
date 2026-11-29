import { useMemo, useState } from 'react';
import { useLocale } from '@/hooks/useLocale';
import { loadArticles, NODES } from '@/core/articles';
import { sanitizePlaces, type Place } from '@/core/places';
import rawPlaces from '@/data/places.json';
import { stats } from '@/core/wikiItems';
import { StatsBox } from './wiki/StatsBox';

type SortKey = 'name' | 'count';

/** Nodes index: oc_wiki's go/index.html (nodes_index + simple_table). */
export function NodesPage({ navigate }: { navigate: (rel: string) => void }) {
  const { locale, t } = useLocale();
  const articles = useMemo(() => loadArticles(), []);
  const places = useMemo(() => sanitizePlaces(rawPlaces) as Place[], []);
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of articles) map.set(a.node, (map.get(a.node) ?? 0) + 1);
    return map;
  }, [articles]);
  const siteStats = useMemo(
    () => stats(articles, places, NODES.length),
    [articles, places]
  );

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({
    key: 'name',
    desc: false,
  });

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = NODES.map((n) => ({ ...n, count: counts.get(n.id) ?? 0 }));
    if (q) out = out.filter((n) => `${n.name} ${n.desc}`.toLowerCase().includes(q));
    const dir = sort.desc ? -1 : 1;
    return [...out].sort((a, b) =>
      sort.key === 'name'
        ? a.name.localeCompare(b.name, 'zh') * dir
        : (a.count - b.count) * dir
    );
  }, [query, sort, counts]);

  const toggleSort = (key: SortKey) =>
    setSort((prev) =>
      prev.key === key ? { key, desc: !prev.desc } : { key, desc: key === 'count' }
    );
  const arrow = (key: SortKey) =>
    sort.key === key ? (sort.desc ? ' ↓' : ' ↑') : '';

  const total = NODES.length;
  const shown = rows.length !== total ? `${rows.length} / ${total}` : `${total}`;
  const unit = locale === 'zh' ? '个' : '';

  return (
    <main className="wiki-main">
      <div className="col">
        <section className="card list">
          <div className="dt-head">
            <h2>
              Nodes
              <span>
                {shown} {unit}
              </span>
            </h2>
            <form className="dt-search" onSubmit={(e) => e.preventDefault()}>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('searchNodes')}
                autoComplete="off"
                aria-label={t('searchNodes')}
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
                    Node<i>{arrow('name')}</i>
                  </th>
                  <th className="c-name">{t('colDesc')}</th>
                  <th
                    className={`sortable c-node${sort.key === 'count' ? ' on' : ''}`}
                    onClick={() => toggleSort('count')}
                  >
                    {t('statArticles')}
                    <i>{arrow('count')}</i>
                  </th>
                  <th className="c-date">{t('colEntry')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr className="noresult">
                    <td colSpan={4}>{t('noMatch')}</td>
                  </tr>
                ) : (
                  rows.map((n) => (
                    <tr key={n.id}>
                      <td className="c-id">
                        <button
                          type="button"
                          className="id"
                          onClick={() => navigate(`nodes/${n.id}`)}
                        >
                          {n.name}
                        </button>
                      </td>
                      <td className="c-name">
                        <span className="blurb" style={{ marginTop: 0 }}>
                          {n.desc}
                        </span>
                      </td>
                      <td className="c-node mono">{n.count}</td>
                      <td className="c-date">
                        {n.links.length === 0
                          ? '—'
                          : n.links.map((link, i) => (
                              <span key={link.url}>
                                {i > 0 && ' · '}
                                <a
                                  href={link.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  ↗ {link.label}
                                </a>
                              </span>
                            ))}
                      </td>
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
