import { useEffect, useRef, useState } from 'react';
import { useLocale } from '@/hooks/useLocale';

interface TagMultiSelectProps {
  /** Tag options with their counts, already ordered by the caller. */
  options: [string, number][];
  selected: string[];
  onChange: (next: string[]) => void;
}

/**
 * Custom multi-select dropdown matching oc_wiki's `.ms` control: a button
 * showing the current selection, a menu with a search-inside box and a
 * checkbox row per tag. Closes on outside click or Esc.
 */
export function TagMultiSelect({
  options,
  selected,
  onChange,
}: TagMultiSelectProps) {
  const { locale } = useLocale();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    searchRef.current?.focus();
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = (tag: string) => {
    onChange(
      selected.includes(tag)
        ? selected.filter((t) => t !== tag)
        : [...selected, tag]
    );
  };

  const needle = query.trim().toLowerCase();
  const shown = needle
    ? options.filter(([tag]) => tag.toLowerCase().includes(needle))
    : options;

  const emptyText = locale === 'zh' ? '不限' : "Doesn't matter";

  return (
    <div
      ref={rootRef}
      className={`art-ms${selected.length ? ' has' : ''}`}
    >
      <button
        type="button"
        className="art-ms-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="art-ms-text">
          {selected.length ? selected.join(', ') : emptyText}
        </span>
        <i aria-hidden="true">▾</i>
      </button>
      {open && (
        <div className="art-ms-menu" role="listbox">
          <div className="art-ms-q">
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={locale === 'zh' ? '搜索标签…' : 'Search tags…'}
              autoComplete="off"
              aria-label={locale === 'zh' ? '搜索标签' : 'Search tags'}
            />
          </div>
          {shown.length === 0 ? (
            <div className="art-ms-none">
              {locale === 'zh' ? '没有匹配的标签' : 'No matching tags'}
            </div>
          ) : (
            shown.map(([tag, count]) => (
              <label key={tag}>
                <input
                  type="checkbox"
                  checked={selected.includes(tag)}
                  onChange={() => toggle(tag)}
                />
                <span>{tag}</span>
                <small>{count}</small>
              </label>
            ))
          )}
        </div>
      )}
    </div>
  );
}
