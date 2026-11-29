import { useMemo } from 'react';
import { loadArticles, NODES } from '@/core/articles';
import { sanitizePlaces, type Place } from '@/core/places';
import rawPlaces from '@/data/places.json';
import { allItems, PLACES_NODE, PLACES_NODE_NAME } from '@/core/wikiItems';
import { ItemTable, type NodeDef } from './wiki/ItemTable';
import { LinksBox } from './wiki/LinksBox';

/** Home: the mixed articles + places table (oc_wiki's 全部 tab). */
export function HomePage({
  navigate,
  search,
}: {
  navigate: (rel: string) => void;
  search: string;
}) {
  const items = useMemo(
    () => allItems(loadArticles(), sanitizePlaces(rawPlaces) as Place[]),
    []
  );
  const nodeDefs: NodeDef[] = [
    ...NODES.map((n) => ({ id: n.id, name: n.name })),
    { id: PLACES_NODE, name: PLACES_NODE_NAME },
  ];
  return (
    <ItemTable
      items={items}
      navigate={navigate}
      nodeDefs={nodeDefs}
      basePath=""
      initialSearch={search}
      asideBottom={<LinksBox navigate={navigate} />}
    />
  );
}
