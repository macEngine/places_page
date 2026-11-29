import { useMemo } from 'react';
import { useLocale } from '@/hooks/useLocale';
import { loadArticles, NODES } from '@/core/articles';
import { fromArticle } from '@/core/wikiItems';
import { Crumb } from './wiki/Crumb';
import { Sidebox } from './wiki/Sidebox';
import { ItemTable } from './wiki/ItemTable';

const SITE = 'PLACES';

export function NodePage({
  id,
  navigate,
  search,
}: {
  id: string;
  navigate: (rel: string) => void;
  search: string;
}) {
  const { locale, t } = useLocale();
  const node = useMemo(() => NODES.find((n) => n.id === id), [id]);
  const items = useMemo(
    () => loadArticles().filter((a) => a.node === id).map(fromArticle),
    [id]
  );

  if (!node) {
    return (
      <main className="wiki-main">
        <div className="col">
          <div className="card">
            <Crumb
              segments={[{ label: SITE, to: '' }, { label: t('notFound') }]}
              navigate={navigate}
            />
            <h1 style={{ fontSize: 20, margin: '10px 0 0' }}>
              {locale === 'zh' ? '节点不存在' : 'Node not found'}
            </h1>
          </div>
        </div>
        <aside className="col side" />
      </main>
    );
  }

  const head = (
    <section className="card" style={{ padding: '12px 16px' }}>
      <div className="nodehead">
        <div className="ico">{node.name.slice(0, 2)}</div>
        <div>
          <Crumb
            segments={[{ label: SITE, to: '' }, { label: node.name }]}
            navigate={navigate}
          />
          <h1>{node.name}</h1>
          <span className="desc">{node.desc}</span>
        </div>
        <div className="cnt">
          <b>{items.length}</b>
          {t('totalPosts')}
        </div>
      </div>
      {node.links.length > 0 && (
        <table className="lt nl">
          <thead>
            <tr>
              <th>{locale === 'zh' ? '资源' : 'Resource'}</th>
              <th>{t('colDesc')}</th>
            </tr>
          </thead>
          <tbody>
            {node.links.map((link) => (
              <tr key={link.url}>
                <td>
                  <a href={link.url} target="_blank" rel="noopener noreferrer">
                    {link.label}
                  </a>
                </td>
                <td className="hint">{link.desc ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );

  const nodeBox = (
    <Sidebox title="Node">
      <p>
        <strong>{node.name}</strong>
      </p>
      <p style={{ marginBottom: node.links.length ? 6 : 0 }}>{node.desc}</p>
      {node.links.map((link) => (
        <p key={link.url} style={{ marginBottom: 0 }}>
          <a href={link.url} target="_blank" rel="noopener noreferrer">
            {link.label}
          </a>
        </p>
      ))}
    </Sidebox>
  );

  return (
    <ItemTable
      items={items}
      navigate={navigate}
      title={node.name}
      basePath={`nodes/${id}`}
      initialSearch={search}
      leftTop={head}
      asideTop={nodeBox}
    />
  );
}
