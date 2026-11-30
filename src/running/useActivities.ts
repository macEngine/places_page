/**
 * Pure activity helpers used by the running tracks page and hover card.
 *
 * Ported from running_page's `src/core/hooks/useActivities.ts`, dropping the
 * fetch-based `getActivityData()` / `resetActivityData()` loaders: the running
 * data is now a build-time import (see `./data.ts`), so only the stateless
 * formatters are needed here.
 */

/** Parse Keep/Strava-style duration strings into whole seconds. */
export function parseMovingTime(
  time: string | number | undefined | null
): number {
  if (!time) return 0;

  if (typeof time === 'number') {
    return isNaN(time) ? 0 : time;
  }

  let str = time.trim();
  let extraDaysSeconds = 0;

  // Handle "1 day, 10:44:26" strings
  if (str.includes('day')) {
    const dayMatch = str.match(/(\d+)\s+day/);
    if (dayMatch) {
      extraDaysSeconds = parseInt(dayMatch[1], 10) * 86400;
    }
    str = str.split(',').pop()?.trim() || str;
  }

  // Handle epoch timestamps like "1970-01-02 10:44:26.134000"
  if (str.includes(' ')) {
    const parts = str.split(' ');
    const datePart = parts[0]; // e.g. "1970-01-02"
    str = parts[1]; // e.g. "10:44:26.134000"

    const dateComponents = datePart.split('-');
    if (dateComponents.length === 3) {
      const dayNum = parseInt(dateComponents[2], 10);
      if (!isNaN(dayNum) && dayNum > 1) {
        extraDaysSeconds += (dayNum - 1) * 86400;
      }
    }
  }

  // Strip milliseconds (.134000)
  if (str.includes('.')) {
    str = str.split('.')[0];
  }

  // Parse HH:MM:SS / MM:SS / SS
  const timeParts = str.split(':').map(Number);
  if (timeParts.some(isNaN)) return 0;

  let seconds = 0;
  if (timeParts.length === 3) {
    seconds = timeParts[0] * 3600 + timeParts[1] * 60 + timeParts[2];
  } else if (timeParts.length === 2) {
    seconds = timeParts[0] * 60 + timeParts[1];
  } else if (timeParts.length === 1) {
    seconds = timeParts[0];
  }

  return seconds + extraDaysSeconds;
}

/** Average speed (m/s) -> "M:SS" pace per km, or "--" when unknown. */
export function formatPace(speedMs: number): string {
  if (!speedMs) return '--';
  const totalSeconds = Math.round(1000 / speedMs);
  const min = Math.floor(totalSeconds / 60);
  const sec = totalSeconds % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

/** Distinct calendar years across the activities, newest first. */
export function getAvailableYears(
  activities: { start_date_local: string }[]
): number[] {
  const years = new Set(
    activities.map((a) => new Date(a.start_date_local).getFullYear())
  );
  return Array.from(years).sort((a, b) => b - a);
}
