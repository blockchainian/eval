export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading event">
      <div className="h-14 border-b border-hairline" />
      <div className="mx-auto w-full max-w-[984px] animate-pulse px-4 pt-5 pb-16 sm:px-6 md:pt-8 lg:pt-10">
        <div className="grid grid-cols-1 gap-y-7 md:grid-cols-[minmax(0,15.5rem)_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8 md:gap-y-6 lg:grid-cols-[20.625rem_minmax(0,1fr)] lg:gap-x-10">
          <div className="aspect-square w-full rounded-2xl bg-ink/[0.06] md:col-start-1 md:row-start-1" />
          <div className="flex flex-col gap-6 md:col-start-2 md:row-span-2 md:row-start-1">
            <div className="flex flex-col gap-4">
              <div className="h-7 w-44 rounded-full bg-ink/[0.06]" />
              <div className="h-10 w-4/5 rounded-lg bg-ink/[0.08] lg:h-11" />
              <div className="flex items-center gap-3.5">
                <div className="size-10 rounded-lg bg-ink/[0.06]" />
                <div className="flex flex-col gap-1.5">
                  <div className="h-4 w-48 rounded bg-ink/[0.07]" />
                  <div className="h-3.5 w-40 rounded bg-ink/[0.05]" />
                </div>
              </div>
              <div className="flex items-center gap-3.5">
                <div className="size-10 rounded-lg bg-ink/[0.06]" />
                <div className="flex flex-col gap-1.5">
                  <div className="h-4 w-24 rounded bg-ink/[0.07]" />
                  <div className="h-3.5 w-20 rounded bg-ink/[0.05]" />
                </div>
              </div>
            </div>
            <div className="h-[19rem] rounded-2xl border border-hairline bg-elevated md:h-[17.5rem]" />
            <div className="flex flex-col gap-3 border-t border-hairline pt-4">
              <div className="h-4 w-24 rounded bg-ink/[0.06]" />
              <div className="h-4 w-full rounded bg-ink/[0.05]" />
              <div className="h-4 w-11/12 rounded bg-ink/[0.05]" />
              <div className="h-4 w-3/4 rounded bg-ink/[0.05]" />
            </div>
          </div>
          <div className="flex flex-col gap-4 md:col-start-1 md:row-start-2">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-lg bg-ink/[0.06]" />
              <div className="h-4 flex-1 rounded bg-ink/[0.06]" />
            </div>
            <div className="h-12 rounded bg-ink/[0.05]" />
          </div>
        </div>
      </div>
      <span className="sr-only">Loading event details…</span>
    </div>
  );
}
