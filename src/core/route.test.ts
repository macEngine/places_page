import { describe, expect, it } from 'vitest';
import { parseRoute } from './route';

const at = (p: string) => parseRoute(p, '/');

describe('parseRoute', () => {
  it('maps the five nav routes', () => {
    expect(at('/')).toEqual({ page: 'home' });
    expect(at('/nodes')).toEqual({ page: 'nodes' });
    expect(at('/articles')).toEqual({ page: 'articles' });
    expect(at('/tags')).toEqual({ page: 'tags' });
    expect(at('/places')).toEqual({ page: 'places' });
    expect(at('/running')).toEqual({ page: 'running' });
  });

  it('maps detail routes and decodes the parameter', () => {
    expect(at('/articles/wangjing-tuanjian')).toEqual({
      page: 'article',
      param: 'wangjing-tuanjian',
    });
    expect(at('/nodes/food')).toEqual({ page: 'node', param: 'food' });
    expect(at('/tags/%E7%BE%8E%E9%A3%9F')).toEqual({ page: 'tag', param: '美食' });
  });

  it('redirects the two legacy routes', () => {
    expect(at('/summary')).toEqual({ page: 'home', redirect: '' });
    expect(at('/tracks')).toEqual({ page: 'places', redirect: 'places' });
  });

  it('tolerates trailing slashes', () => {
    expect(at('/nodes/')).toEqual({ page: 'nodes' });
    expect(at('/articles/wj/')).toEqual({ page: 'article', param: 'wj' });
  });

  it('falls back to Home for unknown paths', () => {
    expect(at('/does-not-exist')).toEqual({ page: 'home' });
  });

  it('honours a non-root base', () => {
    expect(parseRoute('/places_page/nodes/food', '/places_page/')).toEqual({
      page: 'node',
      param: 'food',
    });
    expect(parseRoute('/places_page/', '/places_page/')).toEqual({
      page: 'home',
    });
  });
});
