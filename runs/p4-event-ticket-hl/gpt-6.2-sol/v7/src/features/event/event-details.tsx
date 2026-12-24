import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import { RegistrationCard } from '@/features/event/registration-card';
import type { EventDetail, EventTicket } from '@/types/event';

export function EventDetails({ event, ticket }: { event: EventDetail; ticket: EventTicket }) {
  const { about, featuredIn, schedule, venue } = event;

  return (
    <article id="event" className="min-w-0 md:col-start-2 md:row-span-2 md:row-start-1">
      <header>
        <a
          href={featuredIn.href}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#eaedef] px-1.5 pr-2 text-[13px] text-[var(--text-secondary)] md:min-h-7"
        >
          <Image src={featuredIn.iconUrl} alt="" width={18} height={18} className="rounded-[4px]" />
          <span>{featuredIn.label}{' '}<strong className="font-medium text-[var(--text-primary)]">{featuredIn.region}</strong></span>
          <ChevronRight size={13} aria-hidden="true" />
        </a>
        <h1 className="mt-2.5 text-[36px] leading-[1.14] font-bold tracking-[-0.037em] text-[#0f151a] lg:text-[47px]">
          {event.title}
        </h1>

        <div className="mt-5 grid gap-3.5">
          <div id="schedule" className="flex items-center gap-4">
            <div aria-hidden="true" className="grid size-10 shrink-0 grid-rows-[15px_1fr] overflow-hidden rounded-lg border border-[var(--border-subtle)] text-center text-[var(--text-secondary)]">
              <span className="bg-[#e5e7e9] text-[8px] leading-[15px] font-semibold tracking-wide">{schedule.monthShort}</span>
              <span className="text-base leading-6 font-medium">{schedule.dayOfMonth}</span>
            </div>
            <div>
              <time dateTime={schedule.startAt} className="block font-semibold">{schedule.displayDate}</time>
              <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{schedule.displayTimeRange}</p>
            </div>
          </div>
          <a href={venue.mapUrl} className="flex min-h-11 w-fit max-w-full items-center gap-4 rounded-lg">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)]">
              <MapPin size={21} aria-hidden="true" />
            </span>
            <span>
              <span className="flex items-center gap-1 font-semibold">
                {venue.name} <ArrowUpRight size={14} aria-hidden="true" className="text-[var(--text-secondary)]" />
              </span>
              <span className="mt-0.5 block text-sm text-[var(--text-secondary)]">{venue.city}</span>
            </span>
          </a>
        </div>
      </header>

      <RegistrationCard
        slug={event.slug}
        registration={event.registration}
        startsIn={schedule.startsInLabel}
        ticket={ticket}
      />

      <section id="about" aria-labelledby="about-heading" className="mt-6">
        <h2 id="about-heading" className="border-b border-[var(--border-subtle)] pb-2 text-sm font-medium text-[var(--text-secondary)]">
          {about.heading}
        </h2>
        <div className="mt-4 grid gap-5 text-[15.5px] leading-6 tracking-[-0.012em]">
          {about.blocks.map((block) => {
            const segments = block.segments.map((segment, index) => {
              if (segment.href) {
                return (
                  <a
                    key={index}
                    href={segment.href}
                    className="inline-flex min-h-11 max-w-full items-center text-[var(--text-secondary)] underline decoration-[#9da6ad] underline-offset-4 md:inline"
                  >
                    {segment.text}
                  </a>
                );
              }
              return segment.bold ? <strong key={index} className="font-semibold">{segment.text}</strong> : segment.text;
            });

            if (block.type === 'subheading') {
              return <h3 key={block.id} className="-mb-5 font-semibold">{segments}</h3>;
            }
            return <p key={block.id}>{segments}</p>;
          })}
        </div>
      </section>
    </article>
  );
}
