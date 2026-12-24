import type { EventDetail } from '@/types/event';

export function ScheduleRow({ schedule }: { schedule: EventDetail['schedule'] }) {
  return (
    <div className="flex items-center gap-3">
      <div
        aria-hidden
        className="flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-neutral-300 bg-elevated text-center"
      >
        <span className="bg-neutral-200 text-[0.625rem] leading-[0.875rem] font-semibold text-ink-secondary">
          {schedule.monthShort}
        </span>
        <span className="flex flex-1 items-center justify-center text-base leading-none font-medium text-ink tabular-nums">
          {schedule.dayOfMonth}
        </span>
      </div>

      <div className="min-w-0 tabular-nums">
        <p className="font-medium text-ink">
          <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
        </p>
        <p className="text-sm text-ink-secondary">{schedule.displayTimeRange}</p>
      </div>
    </div>
  );
}
