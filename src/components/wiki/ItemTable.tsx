import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocale } from '@/hooks/useLocale';
import { parseQuery } from '@/core/search';
import { collectTags, matchesItem, type WikiItem } from '@/core/wikiItems';
import { FilterBox } from './FilterBox';

const BASE = import.meta.env.BASE_URL;
type SortKey = 'title' | 'date';

export interface NodeDef {
  id: string;
  name: string;
}

interface ItemTableProps {
  items: WikiItem[];
  navigate: (rel: string) => void;
  /** Node bar entries (besides 全部). Empty/omitted → no node bar. */
  nodeDefs?: NodeDef[];
  /** When set, filter state is mirrored to `BASE + basePath + ?query`. */
  basePath?: string;
  /** Seed filter state from this `?query` string (shareable URLs). */
  initialSearch?: string;
  /** dt-head title override (tag / node detail pages). */
  title?: string;
  /** Sideboxes rendered above / below the always-present Filter box. */
  asideTop?: ReactNode;
  asideBottom?: ReactNode;
  /** Content rendered in the left column above the table (node/tag head card). */
  leftTop?: ReactNode;
}

/**
 * The oc_wiki data table: optional node bar, a title + count + search header, a
 * bordered sortable table of articles and/or places, an empty row, and the
 * right-hand aside (Filter plus whatever the page slots in). It owns the filter
 * state because both the table and the Filter box read it.
 */
export function ItemTable({
  items,
  navigate,
  nodeDefs,
  basePath,
  initialSearch = '',
  title,
  asideTop,
  asideBottom,
  leftTop,
}: ItemTableProps) {
  const { locale, t } = useLocale();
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

  const hasNodeBar = Boolean(nodeDefs && nodeDefs.length);
  const activeNode = hasNodeBar && node ? node : undefined;

  useEffect(() => {
    if (basePath === undefined) return;
    const params = new URLSearchParams();
    if (node) params.set('node', node);
    for (const tag of requiredTags) params.append('tag', tag);
    for (const tag of excludedTags) params.append('not', tag);
    if (query.trim()) params.set('q', query.trim());
    const qs = params.toString();
    window.history.replaceState(null, '', BASE + basePath + (qs ? `?${qs}` : ''));
  }, [node, requiredTags, excludedTags, query, basePath]);

  const nodeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const it of items) counts.set(it.node, (counts.get(it.node) ?? 0) + 1);
    return counts;
  }, [items]);

  const scoped = useMemo(
    () => (activeNode ? items.filter((i) => i.node === activeNode) : items),
    [items, activeNode]
  );
  const tagOptions = useMemo(() => collectTags(scoped), [scoped]);

  const terms = useMemo(() => parseQuery(query), [query]);
  const filtered = useMemo(() => {
    const out = items.filter((i) =>
      matchesItem(i, terms, requiredTags, excludedTags, activeNode)
    );
    const dir = sort.desc ? -1 : 1;
    return out.sort((a, b) => {
      if (sort.key === 'title') return a.title.localeCompare(b.title, 'zh') * dir;
      if (a.date !== b.date) return (a.date < b.date ? -1 : 1) * dir;
      if (a.kind !== b.kind) return a.kind === 'article' ? -1 : 1;
      return a.title.localeCompare(b.title, 'zh');
    });
  }, [items, terms, requiredTags, excludedTags, activeNode, sort]);

  const total = scoped.length;
  const shownCount =
    filtered.length !== total ? `${filtered.length} / ${total}` : `${total}`;
  const headTitle =
    title ??
    (activeNode
      ? (nodeDefs?.find((n) => n.id === activeNode)?.name ?? activeNode)
      : t('allLabel'));

  const toggleSort = (key: SortKey) =>
    setSort((prev) =>
      prev.key === key ? { key, desc: !prev.desc } : { key, desc: key === 'date' }
    );
  const arrow = (key: SortKey) =>
    sort.key === key ? (sort.desc ? ' ↓' : ' ↑') : '';

  return (
    <main className="wiki-main">
      <div className="col">
        {leftTop}
        <section className="card list">
          {hasNodeBar && (
            <div className="filterbar sub">
              <div className="subbar">
                <button
                  type="button"
                  className={node === '' ? 'on' : ''}
                  onClick={() => setNode('')}
                >
                  {t('allLabel')}
                  <small>{items.length}</small>
                </button>
                {nodeDefs!.map((n) => (
                  <button
                    type="button"
                    key={n.id}
                    className={node === n.id ? 'on' : ''}
                    onClick={() => setNode(node === n.id ? '' : n.id)}
                  >
                    {n.name}
                    <small>{nodeCounts.get(n.id) ?? 0}</small>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="dt-head">
            <h2>
              {headTitle}
              <span>
                {shownCount} {t('unitPosts')}
              </span>
            </h2>
            <form className="dt-search" onSubmit={(e) => e.preventDefault()}>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('searchList')}
                autoComplete="off"
                aria-label={t('searchList')}
              />
            </form>
          </div>

          <div className="dt-wrap">
            <table className="dt">
              <thead>
                <tr>
                  <th
                    className={`sortable c-name${sort.key === 'title' ? ' on' : ''}`}
                    onClick={() => toggleSort('title')}
                  >
                    {locale === 'zh' ? '名称' : 'Name'}
                    <i>{arrow('title')}</i>
                  </th>
                  <th className="c-node">{t('colNode')}</th>
                  <th className="c-tags">Tags</th>
                  <th
                    className={`sortable c-date${sort.key === 'date' ? ' on' : ''}`}
                    onClick={() => toggleSort('date')}
                  >
                    {locale === 'zh' ? '时间' : 'Date'}
                    <i>{arrow('date')}</i>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr className="noresult">
                    <td colSpan={4}>{t('noMatch')}</td>
                  </tr>
                ) : (
                  filtered.map((it) => (
                    <tr key={`${it.kind}:${it.slug}`}>
                      <td className="c-name">
                        <button
                          type="button"
                          className="name"
                          onClick={() => navigate(it.href)}
                        >
                          {it.title}
                        </button>
                        {it.blurb && <div className="blurb">{it.blurb}</div>}
                      </td>
                      <td className="c-node">
                        <button
                          type="button"
                          className="npill"
                          onClick={() =>
                            navigate(it.kind === 'place' ? 'places' : `nodes/${it.node}`)
                          }
                        >
                          {it.nodeName}
                        </button>
                      </td>
                      <td className="c-tags">
                        {it.tags.map((tag) => (
                          <button
                            type="button"
                            key={tag}
                            className="chip"
                            onClick={() => navigate(`tags/${encodeURIComponent(tag)}`)}
                          >
                            {tag}
                          </button>
                        ))}
                      </td>
                      <td className="c-date mono">{it.date || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <aside className="col side">
        {asideTop}
        <FilterBox
          options={tagOptions}
          required={requiredTags}
          setRequired={setRequiredTags}
          excluded={excludedTags}
          setExcluded={setExcludedTags}
        />
        {asideBottom}
      </aside>
    </main>
  );
}
