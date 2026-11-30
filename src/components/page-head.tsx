import type { ReactNode } from "react";

/** The serif title every inner page opens with, set on the page ground. */
export function PageHead({ title, children, aside }: { title: string; children?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="page-head flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 max-w-3xl">
        <h1>{title}</h1>
        {children && <div className="mt-2 text-sm leading-relaxed text-muted">{children}</div>}
      </div>
      {aside}
    </div>
  );
}

/** Page wrapper with the shell's padding. */
export const PAGE = "mx-auto w-full min-w-0 max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8";
