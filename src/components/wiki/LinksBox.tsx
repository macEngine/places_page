import { NODES } from '@/core/articles';
import { Sidebox } from './Sidebox';

const BASE = import.meta.env.BASE_URL;

/** The Links sidebox: each node, linking to its node page plus its externals. */
export function LinksBox({ navigate }: { navigate: (rel: string) => void }) {
  return (
    <Sidebox title="Links">
      <ul>
        {NODES.map((n) => (
          <li key={n.id}>
            <a
              href={`${BASE}nodes/${n.id}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(`nodes/${n.id}`);
              }}
            >
              {n.name}
            </a>
            {n.links.map((link) => (
              <span key={link.url}>
                {' · '}
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  {link.label}
                </a>
              </span>
            ))}
          </li>
        ))}
      </ul>
    </Sidebox>
  );
}
