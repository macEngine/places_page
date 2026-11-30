import { useLocale } from '../hooks/useLocale';

export type NavKey = 'Home' | 'Nodes' | 'Articles' | 'Tags' | 'Places' | 'Running';

interface HeaderProps {
  dark: boolean;
  toggleTheme: () => void;
  active: NavKey;
  navigate: (rel: string) => void;
}

const BASE = import.meta.env.BASE_URL;

// Nav labels are English in both locales, matching oc_wiki; the zh/en toggle
// still controls the body strings.
const NAV: { label: NavKey; to: string }[] = [
  { label: 'Home', to: '' },
  { label: 'Nodes', to: 'nodes' },
  { label: 'Articles', to: 'articles' },
  { label: 'Tags', to: 'tags' },
  { label: 'Places', to: 'places' },
  { label: 'Running', to: 'running' },
];

export function Header({ dark, toggleTheme, active, navigate }: HeaderProps) {
  const { locale, setLocale } = useLocale();

  return (
    <header className="wiki-header">
      <div className="nav">
        <button
          type="button"
          className="brand"
          onClick={() => navigate('')}
          aria-label={locale === 'zh' ? '回到首页' : 'Go to home'}
        >
          PLACES<span>.</span>
        </button>

        <nav className="topics">
          {NAV.map((item) => (
            <button
              type="button"
              key={item.label}
              className={`navlink${item.label === active ? ' on' : ''}`}
              aria-current={item.label === active ? 'page' : undefined}
              onClick={() => navigate(item.to)}
            >
              {item.label}
            </button>
          ))}

          <span className="hbtns">
            <button
              type="button"
              className="hbtn"
              onClick={toggleTheme}
              aria-label={
                locale === 'zh'
                  ? dark
                    ? '切换浅色模式'
                    : '切换深色模式'
                  : dark
                    ? 'Switch to light mode'
                    : 'Switch to dark mode'
              }
              title={dark ? 'Light' : 'Dark'}
            >
              {dark ? (
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
                  />
                </svg>
              ) : (
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
                  />
                </svg>
              )}
            </button>
            <button
              type="button"
              className="hbtn"
              onClick={() => setLocale(locale === 'zh' ? 'en' : 'zh')}
              title={locale === 'zh' ? 'Switch to English' : '切换中文'}
            >
              {locale === 'zh' ? 'EN' : '中'}
            </button>
            <a
              className="hbtn"
              href="https://github.com/macEngine/places_page"
              target="_blank"
              rel="noopener noreferrer"
              title="GitHub"
            >
              <svg fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
              </svg>
            </a>
          </span>
        </nav>
      </div>
    </header>
  );
}
