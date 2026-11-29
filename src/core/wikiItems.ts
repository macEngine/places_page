/**
 * The mixed data model behind the oc_wiki-style data table. Home and the tag
 * pages show articles and places in one table, so both collapse to a single
 * `WikiItem` row shape. Articles keep their own module (`articles.ts`); places
 * come from `places.json` via `places.ts`. This file is the bridge plus the
 * table-level helpers (filtering, sorting, tag/stat aggregation) they share.
 */
import { NODES, nodeName, type Article } from './articles';
import { placeKey, type Place } from './places';
import { matchesEntry } from './search';

/** The synthetic node that stands in for the Glossary slot: the Places wall. */
export const PLACES_NODE = 'places';
export const PLACES_NODE_NAME = 'Places';

export interface WikiItem {
  kind: 'article' | 'place';
  /** Stable key within its kind. Article slug, or `placeKey(place)`. */
  slug: string;
  title: string;
  blurb: string;
  /** Node id (one of NODES) for articles, or `'places'` for places. */
  node: string;
  nodeName: string;
  tags: string[];
  /** `YYYY-MM-DD` or `YYYY-MM-DD HH:MM`; empty when a place has no `added`. */
  date: string;
  /** Path relative to BASE_URL, e.g. `articles/<slug>` or `places`. */
  href: string;
}

export function fromArticle(article: Article): WikiItem {
  return {
    kind: 'article',
    slug: article.slug,
    title: article.title,
    blurb: article.blurb,
    node: article.node,
    nodeName: nodeName(article.node),
    tags: article.tags,
    date: article.date,
    href: `articles/${encodeURIComponent(article.slug)}`,
  };
}

export function fromPlace(place: Place): WikiItem {
  return {
    kind: 'place',
    slug: placeKey(place),
    title: place.name,
    blurb: place.desc ?? '',
    node: PLACES_NODE,
    nodeName: PLACES_NODE_NAME,
    tags: place.tags,
    date: place.added ?? '',
    href: 'places',
  };
}

export function allItems(
  articles: readonly Article[],
  places: readonly Place[]
): WikiItem[] {
  return [...articles.map(fromArticle), ...places.map(fromPlace)];
}

/**
 * Default order mirroring oc_wiki's `post_list`: newest first by `date`; within
 * the same timestamp articles rank before places (the "posts before terms"
 * tie-break); then by title for a stable order.
 */
export function sortItems(items: readonly WikiItem[]): WikiItem[] {
  return [...items].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    if (a.kind !== b.kind) return a.kind === 'article' ? -1 : 1;
    return a.title.localeCompare(b.title, 'zh');
  });
}

/**
 * Same semantics as `matchesArticle`, over a WikiItem: `node` restricts,
 * `noneTags` excludes, `anyTags` is ANY-of, `terms` AND-match the row text.
 */
export function matchesItem(
  item: WikiItem,
  terms: readonly string[],
  anyTags: readonly string[],
  noneTags: readonly string[],
  node?: string
): boolean {
  if (node && item.node !== node) return false;
  const haystack = [item.title, item.blurb, ...item.tags, item.nodeName]
    .join('\n')
    .toLowerCase();
  return matchesEntry(item.tags, haystack, terms, anyTags, noneTags);
}

/** Distinct tags across `items`, most frequent first then by name. */
export function collectTags(items: readonly WikiItem[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const tag of item.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return Array.from(counts.entries()).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh')
  );
}

export interface TagInfo {
  tag: string;
  count: number;
  /** Node ids carrying this tag, in NODES order with `places` last. */
  nodes: string[];
  /** Items with this tag, newest first. */
  items: WikiItem[];
  /** Most recent `date` among those items. */
  latest: string;
}

const NODE_ORDER = new Map(NODES.map((n, i) => [n.id, i]));
function nodeRank(id: string): number {
  return id === PLACES_NODE ? NODES.length : (NODE_ORDER.get(id) ?? NODES.length - 1);
}

/** Per-tag aggregate for the Tags index: counts include places. */
export function tagIndex(items: readonly WikiItem[]): Map<string, TagInfo> {
  const grouped = new Map<string, WikiItem[]>();
  for (const item of items) {
    for (const tag of item.tags) {
      const arr = grouped.get(tag) ?? [];
      arr.push(item);
      grouped.set(tag, arr);
    }
  }
  const out = new Map<string, TagInfo>();
  for (const [tag, its] of grouped) {
    const nodes = Array.from(new Set(its.map((i) => i.node))).sort(
      (a, b) => nodeRank(a) - nodeRank(b)
    );
    const latest = its.reduce((max, i) => (i.date > max ? i.date : max), '');
    out.set(tag, { tag, count: its.length, nodes, items: sortItems(its), latest });
  }
  return out;
}

export interface Stats {
  articles: number;
  places: number;
  nodes: number;
  tags: number;
}

/** The four numbers in the Stats sidebox: 文章 / 节点 / Tags / 地点. */
export function stats(
  articles: readonly Article[],
  places: readonly Place[],
  nodeCount: number
): Stats {
  const tags = new Set<string>();
  for (const item of allItems(articles, places)) {
    for (const tag of item.tags) tags.add(tag);
  }
  return {
    articles: articles.length,
    places: places.length,
    nodes: nodeCount,
    tags: tags.size,
  };
}
