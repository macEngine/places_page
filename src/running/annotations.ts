/**
 * Per-activity tags, notes, titles and links for the running tracks page.
 *
 * Ported from running_page's `src/core/annotations.ts`, keeping only the pure
 * parts: the annotation shape, the file sanitizer, link validation and the
 * tag/search helpers. running_page fetched the side-car file at runtime because
 * its data sync rewrote `activities.json` from scratch on every run; here the
 * sync commits `src/data/running/*.json` into the repo, so the annotations are
 * imported at build time instead (see `./data.ts`) and this module stays
 * fetch-free.
 *
 * Keyed on `start_date_local` (e.g. "2026-10-24 11:54:16") the way running_page
 * keyed it: Keep's 19-digit `run_id` exceeds Number.MAX_SAFE_INTEGER and is
 * silently rounded by JSON.parse, so the timestamp is the stable, hand-editable
 * key.
 */

export interface Annotation {
  /**
   * Heading of the hover card, e.g. "居庸关长城". Searchable. Falls back to
   * "<type> <distance> km" when empty.
   */
  title?: string;
  /** Free-form labels, e.g. ["三里屯", "夜跑"]. Searchable. */
  tags?: string[];
  /** Free-form note for this activity. Searchable. */
  note?: string;
  /**
   * External page for this activity (trip notes, photo album...). Shown on the
   * tracks page, not searchable. Only http(s) URLs are kept, so a typo cannot
   * inject a javascript: link.
   */
  link?: string;
  /** Human orientation only when hand-editing the file; ignored by the app. */
  _label?: string;
}

/** key: Activity.start_date_local, e.g. "2026-10-24 11:54:16" */
export type AnnotationMap = Record<string, Annotation>;

export const EMPTY_ANNOTATIONS: AnnotationMap = Object.freeze(
  {}
) as AnnotationMap;

interface AnnotationsFile {
  version?: number;
  byStartDateLocal?: unknown;
}

/** Accept only absolute http(s) URLs; anything else becomes "no link". */
export function sanitizeLink(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (trimmed === '') return '';
  try {
    const url = new URL(trimmed);
    return url.protocol === 'http:' || url.protocol === 'https:' ? trimmed : '';
  } catch {
    return '';
  }
}

/**
 * Keep only well-formed entries so one bad row cannot take out the rest.
 * Accepts the `{ version, byStartDateLocal }` file shape and returns the
 * cleaned `start_date_local -> Annotation` map.
 */
export function sanitizeAnnotations(raw: unknown): AnnotationMap {
  if (!raw || typeof raw !== 'object') return {};
  const source = (raw as AnnotationsFile).byStartDateLocal;
  if (!source || typeof source !== 'object') return {};

  const out: AnnotationMap = {};
  for (const [key, value] of Object.entries(
    source as Record<string, unknown>
  )) {
    if (!value || typeof value !== 'object') continue;
    const entry = value as Annotation;
    const tags = Array.isArray(entry.tags)
      ? entry.tags.filter(
          (tag): tag is string => typeof tag === 'string' && tag.trim() !== ''
        )
      : [];
    const note = typeof entry.note === 'string' ? entry.note : '';
    const title = typeof entry.title === 'string' ? entry.title.trim() : '';
    const link = sanitizeLink(entry.link);
    if (tags.length === 0 && note.trim() === '' && title === '' && link === '')
      continue;
    const clean: Annotation = { tags, note };
    if (title !== '') clean.title = title;
    if (link !== '') clean.link = link;
    out[key] = clean;
  }
  return out;
}

/** Collect the distinct tags used by the given activities, most used first. */
export function collectTags(
  annotations: AnnotationMap,
  keys: readonly string[]
): string[] {
  const counts = new Map<string, number>();
  for (const key of keys) {
    for (const tag of annotations[key]?.tags ?? []) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([tag]) => tag);
}

/**
 * True when the annotation for `key` satisfies every search term and carries
 * every required tag. Terms are matched as case-insensitive substrings against
 * the title, tags and note, so "三里" finds "三里屯".
 */
export function matchesAnnotation(
  annotations: AnnotationMap,
  key: string,
  terms: readonly string[],
  requiredTags: readonly string[]
): boolean {
  const entry = annotations[key];
  if (requiredTags.length > 0) {
    const tags = entry?.tags ?? [];
    if (!requiredTags.every((tag) => tags.includes(tag))) return false;
  }
  if (terms.length === 0) return true;
  const haystack = [entry?.title ?? '', ...(entry?.tags ?? []), entry?.note ?? '']
    .join('\n')
    .toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

/** Split a raw query into lowercase terms; whitespace separated, AND-combined. */
export function parseQuery(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter((term) => term !== '');
}
