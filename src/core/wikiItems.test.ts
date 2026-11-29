import { describe, expect, it } from 'vitest';
import type { Article } from './articles';
import type { Place } from './places';
import {
  allItems,
  collectTags,
  fromArticle,
  fromPlace,
  matchesItem,
  sortItems,
  stats,
  tagIndex,
  PLACES_NODE,
  PLACES_NODE_NAME,
} from './wikiItems';

const A = (over: Partial<Article> & { slug: string }): Article => ({
  title: over.slug,
  node: 'food',
  tags: [],
  date: '2026-01-01',
  blurb: '',
  body: '',
  ...over,
});

const P = (over: Partial<Place> & { name: string }): Place => ({
  wgs84: [116.4, 39.9],
  tags: [],
  ...over,
});

describe('fromPlace', () => {
  it('maps a place into a WikiItem that points at the wall', () => {
    const item = fromPlace(
      P({
        name: '尖沙咀',
        tags: ['美食', '港式'],
        desc: '港式茶餐厅',
        added: '2026-11-11',
      })
    );
    expect(item).toMatchObject({
      kind: 'place',
      title: '尖沙咀',
      blurb: '港式茶餐厅',
      node: PLACES_NODE,
      nodeName: PLACES_NODE_NAME,
      tags: ['美食', '港式'],
      date: '2026-11-11',
      href: 'places',
    });
    expect(item.slug).toContain('尖沙咀@');
  });

  it('falls back to empty blurb/date when absent', () => {
    const item = fromPlace(P({ name: 'x' }));
    expect(item.blurb).toBe('');
    expect(item.date).toBe('');
  });
});

describe('fromArticle', () => {
  it('resolves the node name and encodes the slug into the href', () => {
    const item = fromArticle(A({ slug: 'wj tuan', node: 'food', title: 'T' }));
    expect(item.kind).toBe('article');
    expect(item.nodeName).toBe('美食');
    expect(item.href).toBe('articles/wj%20tuan');
  });
});

describe('sortItems', () => {
  it('is newest first, articles before places on a date tie', () => {
    const items = allItems(
      [A({ slug: 'older', date: '2026-01-01' }), A({ slug: 'art', date: '2026-05-05' })],
      [P({ name: 'place', added: '2026-05-05', tags: [] })]
    );
    const order = sortItems(items).map((i) => `${i.kind}:${i.title}`);
    // 2026-05-05 article and place tie → article first, then older article.
    expect(order).toEqual(['article:art', 'place:place', 'article:older']);
  });
});

describe('matchesItem', () => {
  const item = fromArticle(
    A({ slug: 'wj', title: '望京团建', node: 'food', tags: ['团建', '望京'], blurb: '唐宫' })
  );

  it('AND-combines terms over title/blurb/tags/nodeName', () => {
    expect(matchesItem(item, ['望京', '唐宫'], [], [])).toBe(true);
    expect(matchesItem(item, ['望京', '西湖'], [], [])).toBe(false);
    expect(matchesItem(item, ['美食'], [], [])).toBe(true); // node name
  });

  it('anyTags is ANY-of, noneTags excludes, node restricts', () => {
    expect(matchesItem(item, [], ['停车', '团建'], [])).toBe(true);
    expect(matchesItem(item, [], ['停车'], [])).toBe(false);
    expect(matchesItem(item, [], [], ['望京'])).toBe(false);
    expect(matchesItem(item, [], [], [], 'travel')).toBe(false);
    expect(matchesItem(item, [], [], [], 'food')).toBe(true);
  });
});

describe('collectTags / tagIndex include places', () => {
  const articles = [A({ slug: 'a', tags: ['美食', '北京'] })];
  const places = [P({ name: 'p', tags: ['美食'], added: '2026-11-20' })];
  const items = allItems(articles, places);

  it('counts a shared tag across both kinds', () => {
    expect(collectTags(items)).toEqual([
      ['美食', 2],
      ['北京', 1],
    ]);
  });

  it('tagIndex lists both the article node and the places node', () => {
    const info = tagIndex(items).get('美食')!;
    expect(info.count).toBe(2);
    expect(info.nodes).toEqual(['food', PLACES_NODE]);
    expect(info.latest).toBe('2026-11-20');
  });
});

describe('stats', () => {
  it('counts articles, places, nodes and distinct tags', () => {
    const s = stats(
      [A({ slug: 'a', tags: ['x', 'y'] })],
      [P({ name: 'p', tags: ['y', 'z'] })],
      3
    );
    expect(s).toEqual({ articles: 1, places: 1, nodes: 3, tags: 3 });
  });
});
