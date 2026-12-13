import type { ReactNode } from 'react';

interface PageGridProps {
  cover: ReactNode;
  main: ReactNode;
  rail: ReactNode;
}

/**
 * DOM order follows the mobile task-first flow (cover, event header and ticket,
 * then community metadata); from md up the cover and rail share the left column.
 */
export function PageGrid({ cover, main, rail }: PageGridProps) {
  return (
    <main className="mx-auto w-full max-w-[984px] px-4 pt-5 pb-16 sm:px-6 md:pt-8 lg:pt-10">
      <div className="grid grid-cols-1 gap-y-7 md:grid-cols-[minmax(0,15.5rem)_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8 md:gap-y-6 lg:grid-cols-[20.625rem_minmax(0,1fr)] lg:gap-x-10">
        <div className="md:col-start-1 md:row-start-1">{cover}</div>
        <div className="flex min-w-0 flex-col gap-6 md:col-start-2 md:row-span-2 md:row-start-1">
          {main}
        </div>
        <aside
          aria-label="Event community"
          className="flex min-w-0 flex-col gap-4 md:col-start-1 md:row-start-2 md:self-start"
        >
          {rail}
        </aside>
      </div>
    </main>
  );
}
