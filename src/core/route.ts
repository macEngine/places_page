/**
 * The single source of truth for URL → page mapping. Pure and base-aware so it
 * unit-tests without a DOM. The app is a static SPA (GitHub Pages, no server
 * routing), so this runs on every pushState/popstate.
 */
export type Page =
  | 'home'
  | 'articles'
  | 'article'
  | 'nodes'
  | 'node'
  | 'tags'
  | 'tag'
  | 'places'
  | 'running';

export interface Route {
  page: Page;
  /** Decoded path parameter: article slug, node id, or tag. */
  param?: string;
  /**
   * When set, the current URL is legacy and should be rewritten (replaceState)
   * to `BASE + redirect`. `''` means the site root. Only `/summary` and
   * `/tracks` set this.
   */
  redirect?: string;
}

/** Strip the BASE prefix and surrounding slashes, leaving `nodes/food` etc. */
function relativePath(pathname: string, base: string): string {
  const withoutBase = pathname.startsWith(base)
    ? pathname.slice(base.length)
    : pathname;
  return withoutBase.replace(/^\/+/, '').replace(/\/+$/, '');
}

export function parseRoute(
  pathname: string,
  base: string = import.meta.env.BASE_URL
): Route {
  const path = relativePath(pathname, base);

  if (path === '') return { page: 'home' };
  if (path === 'summary') return { page: 'home', redirect: '' };
  if (path === 'tracks') return { page: 'places', redirect: 'places' };

  if (path === 'articles') return { page: 'articles' };
  const article = path.match(/^articles\/(.+)$/);
  if (article) return { page: 'article', param: decodeURIComponent(article[1]) };

  if (path === 'nodes') return { page: 'nodes' };
  const node = path.match(/^nodes\/(.+)$/);
  if (node) return { page: 'node', param: decodeURIComponent(node[1]) };

  if (path === 'tags') return { page: 'tags' };
  const tag = path.match(/^tags\/(.+)$/);
  if (tag) return { page: 'tag', param: decodeURIComponent(tag[1]) };

  if (path === 'places') return { page: 'places' };

  if (path === 'running') return { page: 'running' };

  return { page: 'home' };
}
