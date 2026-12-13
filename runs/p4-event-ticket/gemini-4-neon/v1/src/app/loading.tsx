export default function LoadingPage() {
  return (
    <div className="min-h-dvh bg-[#f3f5f7]">
      <div className="h-14 border-b border-[rgba(19,21,23,0.06)] bg-[#f3f5f7]/88" />

      <main className="mx-auto max-w-[980px] px-4 pt-6 pb-16 sm:px-6 md:pt-8 lg:pt-9">
        <div className="grid grid-cols-1 gap-y-6 md:grid-cols-[280px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:items-start md:gap-x-10 md:gap-y-7 lg:grid-cols-[330px_minmax(0,1fr)] lg:gap-x-12">
          <div className="mx-auto aspect-square w-full max-w-[360px] animate-pulse rounded-2xl bg-[#e6e8ec] md:col-start-1 md:row-start-1 md:mx-0 md:max-w-none" />

          <div className="space-y-6 md:col-start-2 md:row-start-1 md:row-span-2">
            <div className="space-y-4">
              <div className="h-7 w-40 animate-pulse rounded-full bg-[#e6e8ec]" />
              <div className="h-10 w-3/4 animate-pulse rounded-xl bg-[#e6e8ec]" />
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-3.5">
                  <div className="size-10 animate-pulse rounded-[10px] bg-[#e6e8ec]" />
                  <div className="space-y-1.5">
                    <div className="h-4 w-44 animate-pulse rounded bg-[#e6e8ec]" />
                    <div className="h-3.5 w-36 animate-pulse rounded bg-[#e6e8ec]" />
                  </div>
                </div>
                <div className="flex items-center gap-3.5">
                  <div className="size-10 animate-pulse rounded-[10px] bg-[#e6e8ec]" />
                  <div className="space-y-1.5">
                    <div className="h-4 w-28 animate-pulse rounded bg-[#e6e8ec]" />
                    <div className="h-3.5 w-20 animate-pulse rounded bg-[#e6e8ec]" />
                  </div>
                </div>
              </div>
            </div>

            <div className="h-[268px] animate-pulse rounded-2xl border border-[rgba(19,21,23,0.08)] bg-[#f8f8fa]" />

            <div className="space-y-3 border-t border-[rgba(19,21,23,0.08)] pt-6">
              <div className="h-4 w-24 animate-pulse rounded bg-[#e6e8ec]" />
              <div className="h-4 w-full animate-pulse rounded bg-[#e6e8ec]" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-[#e6e8ec]" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-[#e6e8ec]" />
            </div>
          </div>

          <div className="space-y-5 md:col-start-1 md:row-start-2">
            <div className="h-24 animate-pulse rounded-xl bg-[#e6e8ec]/70" />
            <div className="h-20 animate-pulse rounded-xl bg-[#e6e8ec]/70" />
            <div className="h-20 animate-pulse rounded-xl bg-[#e6e8ec]/70" />
          </div>
        </div>
      </main>
    </div>
  );
}
