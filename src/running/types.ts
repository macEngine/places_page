/**
 * Activity shape ported verbatim from running_page's `src/core/types.ts`. Kept
 * as its own module under `src/running/` so the ported tracks page does not
 * depend on the places code; it happens to match `src/core/types.ts` today, but
 * the two are allowed to drift independently.
 */
export interface Activity {
  run_id: number;
  name: string;
  distance: number; // meters
  moving_time: string; // "H:MM:SS"
  type: 'Run' | string;
  subtype?: string;
  start_date: string;
  start_date_local: string;
  location_country: string | null;
  summary_polyline: string | null;
  average_heartrate: number | null;
  average_speed: number; // m/s
  elevation_gain: number | null;
  source: string;
  streak: number;
}

export type SportFilter = 'all' | 'Run' | 'Walk';
