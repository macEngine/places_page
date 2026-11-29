import type { ReactNode } from 'react';

/** oc_wiki `.sidebox`: a titled card with a `➜ ` header and a body. */
export function Sidebox({
  title,
  children,
  bodyClass,
}: {
  title: ReactNode;
  children: ReactNode;
  bodyClass?: string;
}) {
  return (
    <div className="sidebox">
      <div className="h">{title}</div>
      <div className={bodyClass ? `b ${bodyClass}` : 'b'}>{children}</div>
    </div>
  );
}
