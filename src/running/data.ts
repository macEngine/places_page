/**
 * Build-time data for the running tracks page.
 *
 * running_page fetched `activities.json` / `annotations.json` at runtime because
 * its data sync rewrote them from scratch on every run. Here the sync
 * (`tools/sync-running.sh`) commits the files into `src/data/running/`, so they
 * are imported at build time instead — no runtime fetch, no loading state, and
 * the data is part of the bundle that ships.
 */
import type { Activity } from './types';
import { sanitizeAnnotations, type AnnotationMap } from './annotations';
import activitiesJson from '../data/running/activities.json';
import annotationsJson from '../data/running/annotations.json';

function toNumber(value: unknown, fallback = 0): number {
  const n =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value)
        : NaN;
  return Number.isFinite(n) ? n : fallback;
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * Drop rows that cannot be rendered — a track needs a numeric `run_id`, a
 * `start_date_local` key and a `summary_polyline` to draw — and coerce the
 * numeric fields so a stray string from the exporter cannot poison the UI.
 */
export function sanitizeActivities(raw: unknown): Activity[] {
  if (!Array.isArray(raw)) return [];
  const out: Activity[] = [];
  for (const value of raw) {
    if (!value || typeof value !== 'object') continue;
    const e = value as Record<string, unknown>;
    const run_id = toNumber(e.run_id, NaN);
    const start_date_local =
      typeof e.start_date_local === 'string' ? e.start_date_local : '';
    const summary_polyline =
      typeof e.summary_polyline === 'string' && e.summary_polyline !== ''
        ? e.summary_polyline
        : null;
    if (!Number.isFinite(run_id) || start_date_local === '' || !summary_polyline)
      continue;
    const activity: Activity = {
      run_id,
      name: typeof e.name === 'string' ? e.name : '',
      distance: toNumber(e.distance),
      moving_time:
        typeof e.moving_time === 'string' ? e.moving_time : '0:00:00',
      type: typeof e.type === 'string' ? e.type : 'Run',
      start_date:
        typeof e.start_date === 'string' ? e.start_date : start_date_local,
      start_date_local,
      location_country:
        typeof e.location_country === 'string' ? e.location_country : null,
      summary_polyline,
      average_heartrate: toNumberOrNull(e.average_heartrate),
      average_speed: toNumber(e.average_speed),
      elevation_gain: toNumberOrNull(e.elevation_gain),
      source: typeof e.source === 'string' ? e.source : 'keep',
      streak: toNumber(e.streak),
    };
    if (typeof e.subtype === 'string') activity.subtype = e.subtype;
    out.push(activity);
  }
  return out;
}

/** Thin wrapper over the shared annotation sanitizer, kept for symmetry. */
export function loadAnnotations(raw: unknown): AnnotationMap {
  return sanitizeAnnotations(raw);
}

export const RUNNING_ACTIVITIES: Activity[] = sanitizeActivities(activitiesJson);
export const RUNNING_ANNOTATIONS: AnnotationMap =
  loadAnnotations(annotationsJson);

/**
 * Annotation keys that do not match any activity's `start_date_local`.
 *
 * Orphans are allowed, not an error: an annotation may be written before the
 * next data sync brings its activity over. This helper exists so the condition
 * can be surfaced (tests, a future diagnostic) without ever failing the build.
 */
export function orphanAnnotationKeys(
  annotations: AnnotationMap = RUNNING_ANNOTATIONS,
  activities: Activity[] = RUNNING_ACTIVITIES
): string[] {
  const keys = new Set(activities.map((a) => a.start_date_local));
  return Object.keys(annotations).filter((key) => !keys.has(key));
}
