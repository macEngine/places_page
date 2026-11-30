import { describe, expect, it } from 'vitest';
import {
  RUNNING_ACTIVITIES,
  RUNNING_ANNOTATIONS,
  orphanAnnotationKeys,
  sanitizeActivities,
  loadAnnotations,
} from './data';

describe('RUNNING_ACTIVITIES', () => {
  it('loads the committed activities.json with 57 activities', () => {
    expect(RUNNING_ACTIVITIES).toHaveLength(57);
  });

  it('every activity has the fields the tracks page reads', () => {
    for (const a of RUNNING_ACTIVITIES) {
      expect(typeof a.run_id).toBe('number');
      expect(typeof a.start_date_local).toBe('string');
      expect(a.start_date_local).not.toBe('');
      expect(typeof a.summary_polyline).toBe('string');
      expect(typeof a.distance).toBe('number');
    }
  });
});

describe('annotations', () => {
  it('keys the committed annotations on start_date_local', () => {
    expect(Object.keys(RUNNING_ANNOTATIONS).length).toBeGreaterThan(0);
  });

  it('reports orphan keys as an array without failing (orphans are allowed)', () => {
    const orphans = orphanAnnotationKeys();
    expect(Array.isArray(orphans)).toBe(true);
    const activityKeys = new Set(
      RUNNING_ACTIVITIES.map((a) => a.start_date_local)
    );
    // Every non-orphan key must match an activity's start_date_local.
    for (const key of Object.keys(RUNNING_ANNOTATIONS)) {
      const matched = activityKeys.has(key);
      const reportedOrphan = orphans.includes(key);
      expect(matched || reportedOrphan).toBe(true);
      expect(matched && reportedOrphan).toBe(false);
    }
  });

  it('keeps only http(s) links and drops the rest', () => {
    const map = loadAnnotations({
      version: 1,
      byStartDateLocal: {
        '2026-01-01 08:00:00': { tags: ['a'], link: 'https://example.com/x' },
        '2026-01-02 08:00:00': { tags: ['b'], link: 'javascript:alert(1)' },
        '2026-01-03 08:00:00': { tags: ['c'], link: 'ftp://example.com' },
      },
    });
    expect(map['2026-01-01 08:00:00'].link).toBe('https://example.com/x');
    expect(map['2026-01-02 08:00:00'].link).toBeUndefined();
    expect(map['2026-01-03 08:00:00'].link).toBeUndefined();
  });

  it('drops annotation entries with no usable content', () => {
    const map = loadAnnotations({
      version: 1,
      byStartDateLocal: {
        '2026-01-01 08:00:00': { tags: [], note: '  ', title: '' },
        '2026-01-02 08:00:00': { note: 'kept' },
      },
    });
    expect(map['2026-01-01 08:00:00']).toBeUndefined();
    expect(map['2026-01-02 08:00:00'].note).toBe('kept');
  });
});

describe('sanitizeActivities', () => {
  const good = {
    run_id: 1,
    name: 'Morning Run',
    distance: '5000',
    moving_time: '0:30:00',
    type: 'Run',
    start_date_local: '2026-05-01 07:00:00',
    summary_polyline: 'abc',
    average_speed: 2.7,
  };

  it('drops rows missing run_id, start_date_local or summary_polyline', () => {
    const rows = [
      good,
      { ...good, run_id: undefined },
      { ...good, start_date_local: '' },
      { ...good, summary_polyline: null },
      'not-an-object',
    ];
    const out = sanitizeActivities(rows);
    expect(out).toHaveLength(1);
  });

  it('coerces numeric strings to numbers', () => {
    const [a] = sanitizeActivities([good]);
    expect(a.distance).toBe(5000);
    expect(typeof a.distance).toBe('number');
  });

  it('returns an empty array for non-array input', () => {
    expect(sanitizeActivities(null)).toEqual([]);
    expect(sanitizeActivities({})).toEqual([]);
  });
});
