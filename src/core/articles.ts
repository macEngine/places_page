/**
 * Articles: Markdown posts with YAML-ish frontmatter, modelled after the
 * oc_wiki post list. Each article belongs to exactly one *node* (停车 / 美食 /
 * 旅行, from nodes.json) and carries free-form *tags* shared with places.json,
 * so an article can surface the places it talks about.
 *
 * `src/content/articles/*.md` is the single source of truth. Validation is
 * strict on purpose: a malformed article throws at load time so CI goes red,
 * the same philosophy as the places.json well-formedness test — a broken file
 * should fail loudly, not silently disappear from the list.
 */
import type { Place } from './places';
import nodesRaw from '../content/nodes.json';

export interface NodeLink {
  label: string;
  url: string;
}

export interface ArticleNode {
  id: string;
  name: string;
  desc: string;
  links: NodeLink[];
}

export interface Article {
  slug: string;
  title: string;
  /** Node id; always one of NODES. */
  node: string;
  tags: string[];
  /** `YYYY-MM-DD` or `YYYY-MM-DD HH:MM`. */
  date: string;
  blurb: string;
  /** Raw Markdown body (frontmatter stripped). */
  body: string;
}

export const NODES: ArticleNode[] = nodesRaw as ArticleNode[];
const NODE_IDS = new Set(NODES.map((n) => n.id));

/** Display name for a node id (falls back to the id if unknown). */
export function nodeName(id: string): string {
  return NODES.find((n) => n.id === id)?.name ?? id;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/;

/**
 * Split a frontmatter document into its metadata and body. The fence is a line
 * that is exactly `---`. `key: value` becomes a string; `key: [a, b, c]`
 * becomes a string[]. Throws when the opening or closing fence is missing.
 */
export function parseFrontmatter(raw: string): {
  meta: Record<string, string | string[]>;
  body: string;
} {
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const lines = text.split('\n');
  if (lines[0].trim() !== '---') {
    throw new Error('frontmatter: missing opening "---" fence');
  }
  let close = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === '---') {
      close = i;
      break;
    }
  }
  if (close === -1) {
    throw new Error('frontmatter: missing closing "---" fence');
  }

  const meta: Record<string, string | string[]> = {};
  for (const line of lines.slice(1, close)) {
    if (line.trim() === '') continue;
    const sep = line.indexOf(':');
    if (sep === -1) continue;
    const key = line.slice(0, sep).trim();
    if (key === '') continue;
    const value = line.slice(sep + 1).trim();
    if (value.startsWith('[') && value.endsWith(']')) {
      meta[key] = value
        .slice(1, -1)
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item !== '');
    } else {
      meta[key] = value;
    }
  }

  const body = lines
    .slice(close + 1)
    .join('\n')
    .replace(/^\n+/, '');
  return { meta, body };
}

/**
 * Turn one raw `.md` file into a validated Article. Pure (no globbing) so it is
 * easy to unit-test with inline fixtures. Throws on any validation failure.
 */
export function buildArticle(slug: string, raw: string): Article {
  const { meta, body } = parseFrontmatter(raw);
  const title = meta.title;
  const node = meta.node;
  const date = meta.date;
  const blurb = meta.blurb;

  if (typeof title !== 'string' || title === '') {
    throw new Error(`article "${slug}": missing title`);
  }
  if (typeof node !== 'string' || node === '') {
    throw new Error(`article "${slug}": missing node`);
  }
  if (!NODE_IDS.has(node)) {
    throw new Error(`article "${slug}": unknown node "${node}"`);
  }
  if (typeof date !== 'string' || !DATE_RE.test(date)) {
    throw new Error(
      `article "${slug}": date must match YYYY-MM-DD[ HH:MM], got "${String(date)}"`
    );
  }
  if (!Array.isArray(meta.tags)) {
    throw new Error(`article "${slug}": tags must be a [list]`);
  }

  return {
    slug,
    title,
    node,
    tags: meta.tags,
    date,
    blurb: typeof blurb === 'string' ? blurb : '',
    body,
  };
}

/** Newest first by date, then by slug for a stable order within a timestamp. */
export function sortArticles(articles: readonly Article[]): Article[] {
  return [...articles].sort(
    (a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug)
  );
}

/**
 * Load and validate every article under src/content/articles. Eager glob so
 * the result is synchronous; works in Vite and in vitest (environment: node).
 */
export function loadArticles(): Article[] {
  const modules = import.meta.glob('../content/articles/*.md', {
    query: '?raw',
    import: 'default',
    eager: true,
  });
  const articles: Article[] = [];
  for (const [path, raw] of Object.entries(modules)) {
    const slug = path.split('/').pop()!.replace(/\.md$/, '');
    articles.push(buildArticle(slug, raw as string));
  }
  return sortArticles(articles);
}

/**
 * Filter semantics mirroring matchesPlace + oc_wiki's SEARCH_JS:
 *  - `terms` are AND-combined, case-insensitive substrings over title / blurb /
 *    tags / node name;
 *  - `requiredTags` is ANY-of (the Filter "Tags" dropdown: `inc.some(...)`);
 *  - `excludedTags` is none-of (the "Not Tags" dropdown);
 *  - `node`, when set, restricts to that node.
 */
export function matchesArticle(
  article: Article,
  terms: readonly string[],
  requiredTags: readonly string[],
  excludedTags: readonly string[],
  node?: string
): boolean {
  if (node && article.node !== node) return false;
  if (excludedTags.some((tag) => article.tags.includes(tag))) return false;
  if (
    requiredTags.length > 0 &&
    !requiredTags.some((tag) => article.tags.includes(tag))
  ) {
    return false;
  }
  if (terms.length === 0) return true;
  const haystack = [article.title, article.blurb, ...article.tags, nodeName(article.node)]
    .join('\n')
    .toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

/** Distinct tags across `articles`, most frequent first then by name. */
export function collectArticleTags(
  articles: readonly Article[]
): [string, number][] {
  const counts = new Map<string, number>();
  for (const article of articles) {
    for (const tag of article.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries()).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh')
  );
}

/**
 * Places that share at least one tag with `article`, most shared tags first
 * then by name. Drives the "相关地点" box on the article detail page.
 */
export function relatedPlaces(
  article: Article,
  places: readonly Place[]
): Place[] {
  const wanted = new Set(article.tags);
  return places
    .map((place) => ({
      place,
      shared: place.tags.filter((tag) => wanted.has(tag)).length,
    }))
    .filter((entry) => entry.shared > 0)
    .sort(
      (a, b) =>
        b.shared - a.shared || a.place.name.localeCompare(b.place.name, 'zh')
    )
    .map((entry) => entry.place);
}
