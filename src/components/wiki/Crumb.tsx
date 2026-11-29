import { Fragment } from 'react';

const BASE = import.meta.env.BASE_URL;

export interface CrumbSegment {
  label: string;
  /** BASE-relative target; omit for the current (last) segment. */
  to?: string;
}

/** oc_wiki `.crumb`: `A › B › current`, with clickable leading segments. */
export function Crumb({
  segments,
  navigate,
}: {
  segments: CrumbSegment[];
  navigate: (rel: string) => void;
}) {
  return (
    <div className="crumb">
      {segments.map((seg, i) => (
        <Fragment key={i}>
          {i > 0 && <span>›</span>}
          {seg.to !== undefined ? (
            <a
              href={`${BASE}${seg.to}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(seg.to!);
              }}
            >
              {seg.label}
            </a>
          ) : (
            seg.label
          )}
        </Fragment>
      ))}
    </div>
  );
}
