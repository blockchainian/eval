import Image from 'next/image';
import { ChevronRight, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';

export function EventOverview({ featuredIn, title, schedule, venue }: Pick<EventDetail, 'featuredIn' | 'title' | 'schedule' | 'venue'>) {
  return (
    <section aria-labelledby="event-title">
      <a href={featuredIn.href} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 text-xs text-[var(--text-secondary)] transition-colors hover:bg-white max-md:min-h-11">
        <Image src={featuredIn.iconUrl} alt="" width={19} height={19} className="rounded-full" />
        {featuredIn.label} <strong className="font-semibold text-[var(--text-primary)]">{featuredIn.region}</strong>
        <ChevronRight size={14} />
      </a>
      <h1 id="event-title" className="mt-3 text-[clamp(2rem,4.4vw,3rem)] font-bold leading-[1.08] tracking-[-0.045em]">{title}</h1>

      <div className="mt-5 grid gap-3 text-sm tabular-nums">
        <div className="flex items-center gap-3">
          <div aria-hidden="true" className="flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] text-center">
            <span className="bg-black/5 text-[10px] font-semibold leading-[15px] text-[var(--text-secondary)]">{schedule.monthShort}</span>
            <span className="text-base font-semibold leading-[23px]">{schedule.dayOfMonth}</span>
          </div>
          <div>
            <time dateTime={schedule.startAt} className="block font-semibold">{schedule.displayDate}</time>
            <span className="text-[var(--text-secondary)]">{schedule.displayTimeRange}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)]">
            <MapPin size={20} aria-hidden="true" />
          </div>
          <a href={venue.mapUrl} target="_blank" rel="noopener noreferrer" className="group flex min-h-11 flex-col justify-center rounded">
            <span className="font-semibold group-hover:underline">{venue.name} <span aria-hidden="true">↗</span></span>
            <span className="text-[var(--text-secondary)]">{venue.city}</span>
          </a>
        </div>
      </div>
    </section>
  );
}

export function EventAbout({ about }: Pick<EventDetail, 'about'>) {
  return (
    <section aria-labelledby="about-event" className="border-t border-[var(--border-subtle)] pt-4">
      <h2 id="about-event" className="mb-4 text-sm font-semibold">{about.heading}</h2>
      <div className="max-w-[67ch] space-y-3 text-sm leading-relaxed">
        {about.blocks.map(({ id, type, segments }) => {
          const Block = type === 'subheading' ? 'h3' : 'p';

          return (
            <Block key={id} className={type === 'subheading' ? 'font-bold' : undefined}>
              {segments.map(({ text, href, bold }, index) => {
                const content = bold ? <strong>{text}</strong> : text;
                return href ? (
                  <a key={index} href={href} target="_blank" rel="noopener noreferrer"
                    className="underline underline-offset-2 hover:text-[var(--text-secondary)] max-md:inline-block max-md:min-h-11 max-md:content-center">
                    {content}
                  </a>
                ) : <span key={index}>{content}</span>;
              })}
            </Block>
          );
        })}
      </div>
    </section>
  );
}
