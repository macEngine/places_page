import { useMemo } from 'react';
import { loadArticles, NODES } from '@/core/articles';
import { fromArticle } from '@/core/wikiItems';
import { ItemTable, type NodeDef } from './wiki/ItemTable';
import { LinksBox } from './wiki/LinksBox';

/** Articles: the same table as Home, articles only (oc_wiki's Notes tab). */
export function ArticlesPage({
  navigate,
  search,
}: {
  navigate: (rel: string) => void;
  search: string;
}) {
  const items = useMemo(() => loadArticles().map(fromArticle), []);
  const nodeDefs: NodeDef[] = NODES.map((n) => ({ id: n.id, name: n.name }));
  return (
    <ItemTable
      items={items}
      navigate={navigate}
      nodeDefs={nodeDefs}
      basePath="articles"
      initialSearch={search}
      asideBottom={<LinksBox navigate={navigate} />}
    />
  );
}
