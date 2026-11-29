import { describe, expect, it } from 'vitest';
import {
  buildArticle,
  collectArticleTags,
  loadArticles,
  matchesArticle,
  nodeName,
  parseFrontmatter,
  relatedPlaces,
  sortArticles,
  type Article,
} from './articles';
import { sanitizePlaces } from './places';
import rawPlaces from '@/data/places.json';

const A = (over: Partial<Article> & { slug: string }): Article => ({
  title: over.slug,
  node: 'food',
  tags: [],
  date: '2026-01-01',
  blurb: '',
  body: '',
  ...over,
});

describe('parseFrontmatter', () => {
  it('reads scalar and list values and returns the body', () => {
    const { meta, body } = parseFrontmatter(
      '---\ntitle: 望京团建\nnode: food\ntags: [北京, 团建, 美食]\n---\n正文第一行\n\n第二段'
    );
    expect(meta.title).toBe('望京团建');
    expect(meta.node).toBe('food');
    expect(meta.tags).toEqual(['北京', '团建', '美食']);
    expect(body).toBe('正文第一行\n\n第二段');
  });

  it('parses an empty list to []', () => {
    const { meta } = parseFrontmatter('---\ntags: []\n---\nbody');
    expect(meta.tags).toEqual([]);
  });

  it('throws when the opening fence is missing', () => {
    expect(() => parseFrontmatter('title: x\n---\nbody')).toThrow(/opening/);
  });

  it('throws when the closing fence is missing', () => {
    expect(() => parseFrontmatter('---\ntitle: x\nbody without fence')).toThrow(
      /closing/
    );
  });
});

describe('buildArticle validation', () => {
  const ok = '---\ntitle: T\nnode: food\ntags: [a]\ndate: 2026-11-20 18:30\n---\nbody';

  it('builds a valid article', () => {
    const article = buildArticle('slug', ok);
    expect(article).toMatchObject({
      slug: 'slug',
      title: 'T',
      node: 'food',
      tags: ['a'],
      date: '2026-11-20 18:30',
      body: 'body',
    });
  });

  it('rejects an unknown node', () => {
    expect(() =>
      buildArticle('s', '---\ntitle: T\nnode: nope\ntags: [a]\ndate: 2026-11-20\n---\nx')
    ).toThrow(/unknown node/);
  });

  it('rejects a bad date', () => {
    expect(() =>
      buildArticle('s', '---\ntitle: T\nnode: food\ntags: [a]\ndate: 2026/11/20\n---\nx')
    ).toThrow(/date/);
  });

  it('rejects tags that are not a list', () => {
    expect(() =>
      buildArticle('s', '---\ntitle: T\nnode: food\ndate: 2026-11-20\n---\nx')
    ).toThrow(/tags/);
  });

  it('rejects a missing title', () => {
    expect(() =>
      buildArticle('s', '---\nnode: food\ntags: [a]\ndate: 2026-11-20\n---\nx')
    ).toThrow(/title/);
  });
});

describe('real content in src/content/articles', () => {
  const articles = loadArticles();

  it('loads and validates every .md file', () => {
    expect(articles.length).toBeGreaterThanOrEqual(3);
  });

  it('has unique slugs', () => {
    const slugs = articles.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('is sorted newest first', () => {
    const dates = articles.map((a) => a.date);
    expect([...dates].sort((a, b) => b.localeCompare(a))).toEqual(dates);
  });

  it('every node id resolves to a real node name', () => {
    for (const a of articles) {
      expect(nodeName(a.node)).not.toBe(a.node);
    }
  });
});

describe('relatedPlaces', () => {
  const places = sanitizePlaces(rawPlaces);
  const food = loadArticles().find((a) => a.node === 'food')!;

  it('surfaces the 2026-11-20 团建 places and excludes 慈寿寺', () => {
    const names = relatedPlaces(food, places).map((p) => p.name);
    expect(names.some((n) => n.includes('唐宫'))).toBe(true);
    expect(names.some((n) => n.includes('木梓茶楼'))).toBe(true);
    expect(names.some((n) => n.includes('慈寿寺'))).toBe(false);
  });

  it('ranks places with more shared tags first', () => {
    // 木梓茶楼 shares 团建+望京 (2); 唐宫 shares 团建 (1).
    const names = relatedPlaces(food, places).map((p) => p.name);
    expect(names.indexOf(names.find((n) => n.includes('木梓茶楼'))!)).toBeLessThan(
      names.indexOf(names.find((n) => n.includes('唐宫'))!)
    );
  });

  it('returns [] when no place shares a tag', () => {
    const lonely = A({ slug: 'x', tags: ['不存在的标签'] });
    expect(relatedPlaces(lonely, places)).toEqual([]);
  });
});

describe('matchesArticle', () => {
  const art = A({
    slug: 'wj',
    title: '望京团建',
    node: 'food',
    tags: ['团建', '望京', '美食'],
    blurb: '唐宫吃饭',
  });

  it('AND-combines search terms over title/blurb/tags/node name', () => {
    expect(matchesArticle(art, ['望京', '唐宫'], [], [])).toBe(true);
    expect(matchesArticle(art, ['望京', '西湖'], [], [])).toBe(false);
    expect(matchesArticle(art, ['美食'], [], [])).toBe(true); // node name 美食
  });

  it('requiredTags are ANY-of', () => {
    expect(matchesArticle(art, [], ['停车', '团建'], [])).toBe(true);
    expect(matchesArticle(art, [], ['停车', '自驾'], [])).toBe(false);
  });

  it('excludedTags are none-of', () => {
    expect(matchesArticle(art, [], [], ['停车'])).toBe(true);
    expect(matchesArticle(art, [], [], ['望京'])).toBe(false);
  });

  it('node restricts', () => {
    expect(matchesArticle(art, [], [], [], 'food')).toBe(true);
    expect(matchesArticle(art, [], [], [], 'travel')).toBe(false);
  });
});

describe('collectArticleTags / sortArticles', () => {
  const a1 = A({ slug: 'a1', tags: ['x', 'y'], date: '2026-02-01' });
  const a2 = A({ slug: 'a2', tags: ['x'], date: '2026-03-01' });

  it('counts tags, most frequent first then by name', () => {
    expect(collectArticleTags([a1, a2])).toEqual([
      ['x', 2],
      ['y', 1],
    ]);
  });

  it('sorts newest first then by slug', () => {
    expect(sortArticles([a1, a2]).map((a) => a.slug)).toEqual(['a2', 'a1']);
  });
});
