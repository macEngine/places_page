import { useMemo } from 'react';
import { useLocale } from '@/hooks/useLocale';
import { loadArticles } from '@/core/articles';
import { sanitizePlaces, type Place } from '@/core/places';
import rawPlaces from '@/data/places.json';
import { allItems, PLACES_NODE } from '@/core/wikiItems';
import { Crumb, type CrumbSegment } from './wiki/Crumb';
import { ItemTable } from './wiki/ItemTable';

const SITE = 'PLACES';

export function TagPage({
  tag,
  navigate,
  search,
}: {
  tag: string;
  navigate: (rel: string) => void;
  search: string;
}) {
  const { t } = useLocale();
  const items = useMemo(() => {
    const all = allItems(loadArticles(), sanitizePlaces(rawPlaces) as Place[]);
    return all.filter((i) => i.tags.includes(tag));
  }, [tag]);

  const nodes = useMemo(
    () => Array.from(new Set(items.map((i) => i.node))),
    [items]
  );
  const mid: CrumbSegment =
    nodes.length === 1
      ? {
          label: items[0].nodeName,
          to: nodes[0] === PLACES_NODE ? 'places' : `nodes/${nodes[0]}`,
        }
      : { label: 'Tags', to: 'tags' };

  const head = (
    <section className="card">
      <Crumb
        segments={[{ label: SITE, to: '' }, mid, { label: tag }]}
        navigate={navigate}
      />
      <h1 className="tag-h1">
        <span className="tag tag-big">{tag}</span>{' '}
        <span className="hint">
          {items.length} {t('unitPosts')}
        </span>
      </h1>
    </section>
  );

  return (
    <ItemTable
      items={items}
      navigate={navigate}
      title={tag}
      basePath={`tags/${encodeURIComponent(tag)}`}
      initialSearch={search}
      leftTop={head}
    />
  );
}
