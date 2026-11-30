import './index.css';
import '@/styles/wiki.css';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Activity } from '@/types';
import { getActivityData } from '@/hooks/useActivities';
import { useTheme } from '@/hooks/useTheme';
import { useLocale } from '@/hooks/useLocale';
import { Header, type NavKey } from '@/components/Header';
import { parseRoute, type Page } from '@/core/route';
import { HomePage } from '@/components/HomePage';
import { ArticlesPage } from '@/components/ArticlesPage';
import { ArticlePage } from '@/components/ArticlePage';
import { NodesPage } from '@/components/NodesPage';
import { NodePage } from '@/components/NodePage';
import { TagsPage } from '@/components/TagsPage';
import { TagPage } from '@/components/TagPage';

const PlacesPage = lazy(() =>
  import('@/components/PlacesPage').then((m) => ({ default: m.PlacesPage }))
);

const RunningPage = lazy(() =>
  import('@/running/RunningPage').then((m) => ({ default: m.RunningPage }))
);

const BASE = import.meta.env.BASE_URL;

const NAV_OF: Record<Page, NavKey> = {
  home: 'Home',
  articles: 'Articles',
  article: 'Articles',
  nodes: 'Nodes',
  node: 'Nodes',
  tags: 'Tags',
  tag: 'Tags',
  places: 'Places',
  running: 'Running',
};

function Dashboard() {
  const { dark, toggle } = useTheme();
  const { locale, t } = useLocale();
  const activities = getActivityData() as Activity[];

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

  const navigate = useCallback((rel: string) => {
    window.history.pushState(null, '', BASE + rel);
    setLoc({ path: window.location.pathname, search: window.location.search });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const route = useMemo(() => parseRoute(loc.path), [loc.path]);

  // Rewrite legacy /summary and /tracks to their canonical paths on load.
  useEffect(() => {
    if (route.redirect !== undefined) {
      window.history.replaceState(null, '', BASE + route.redirect);
      setLoc({
        path: window.location.pathname,
        search: window.location.search,
      });
    }
  }, [route.redirect, loc.path]);

  let body: ReactNode;
  switch (route.page) {
    case 'articles':
      body = <ArticlesPage navigate={navigate} search={loc.search} />;
      break;
    case 'article':
      body = <ArticlePage slug={route.param ?? ''} navigate={navigate} />;
      break;
    case 'nodes':
      body = <NodesPage navigate={navigate} />;
      break;
    case 'node':
      body = <NodePage id={route.param ?? ''} navigate={navigate} search={loc.search} />;
      break;
    case 'tags':
      body = <TagsPage navigate={navigate} />;
      break;
    case 'tag':
      body = <TagPage tag={route.param ?? ''} navigate={navigate} search={loc.search} />;
      break;
    case 'places':
      body = (
        <div className="dashboard">
          <PlacesPage activities={activities} dark={dark} />
        </div>
      );
      break;
    case 'running':
      body = (
        <div className="dashboard">
          <RunningPage dark={dark} />
        </div>
      );
      break;
    case 'home':
    default:
      body = <HomePage navigate={navigate} search={loc.search} />;
      break;
  }

  return (
    <div data-filter="all" className="min-h-screen">
      <Header
        dark={dark}
        toggleTheme={toggle}
        active={NAV_OF[route.page]}
        navigate={navigate}
      />
      <Suspense
        fallback={
          <main className="wiki-plain" role="status">
            {t('loading')}
          </main>
        }
      >
        <div key={`${loc.path}|${loc.search}`}>{body}</div>
      </Suspense>
      <footer className="wiki-footer">
        PLACES ·{' '}
        {locale === 'zh' ? '维护：macEngine' : 'maintained by macEngine'}
      </footer>
    </div>
  );
}

export default Dashboard;
