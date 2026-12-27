import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

type EventHeaderProps = Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;

export function EventHeader({ title, featuredIn, schedule, venue }: EventHeaderProps) {
  return (
    <header>
      <a
        href={featuredIn.href}
        className="flex min-h-11 w-fit items-center gap-2 rounded-lg bg-black/[0.035] px-1.5 text-[13px] hover:bg-black/[0.07] md:min-h-7"
      >
        <Image src={featuredIn.iconUrl} alt="" width={18} height={18} className="rounded" />
        <span>
          <span className="text-black/40">{featuredIn.label}</span>{' '}
          <strong className="font-semibold">{featuredIn.region}</strong>
        </span>
        <ChevronRight size={15} className="-ml-1 text-black/35" />
      </a>

      <h1 className="mt-2 mb-[21px] text-4xl leading-[1.2] font-bold tracking-[-0.025em] md:text-[clamp(38px,5vw,46px)]">
        {title}
      </h1>

      <div className="flex items-center gap-4">
        <div aria-hidden="true" className="size-10 shrink-0 overflow-hidden rounded-lg border border-black/[0.06] text-center text-[#64696c]">
          <div className="bg-black/[0.05] text-[8px] leading-[15px] font-bold">{schedule.monthShort}</div>
          <div className="font-semibold leading-[23px]">{schedule.dayOfMonth}</div>
        </div>
        <div>
          <time dateTime={schedule.startAt} className="block font-semibold tracking-tight">
            {schedule.displayDate}
          </time>
          <p className="text-sm leading-[21px] text-[#606568]">{schedule.displayTimeRange}</p>
        </div>
      </div>

      <a href={venue.mapUrl} title={venue.address} className="group mt-[13px] flex w-fit items-center gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-black/[0.06] text-[#64696c]">
          <MapPin size={20} strokeWidth={2.25} />
        </span>
        <div>
          <p className="flex items-center gap-1 font-semibold tracking-tight group-hover:underline">
            {venue.name}
            <ArrowUpRight size={15} className="text-black/30" />
          </p>
          <p className="text-sm leading-[21px] text-[#606568]">{venue.city}</p>
        </div>
      </a>
    </header>
  );
}

export function EventAbout({ about }: Pick<EventDetail, 'about'>) {
  return (
    <section>
      <h2 className="mb-4 border-b border-black/[0.06] pb-2 text-sm leading-[21px] font-semibold text-[#696c6e]">
        {about.heading}
      </h2>

      <div className="tracking-[-0.023em]">
        {about.blocks.map((block) => {
          const BlockTag = block.type === 'subheading' ? 'h3' : 'p';
          return (
            <BlockTag key={block.id} className={block.type === 'paragraph' ? 'mb-5 last:mb-0' : 'tracking-[-0.012em]'}>
              {block.segments.map(({ text, bold, href }, index) => {
                const content = bold ? <strong>{text}</strong> : text;
                return href ? (
                  <a
                    key={index}
                    href={href}
                    className="inline-flex min-h-11 items-center text-[#636d77] underline decoration-black/10 underline-offset-4 hover:text-black md:inline"
                  >
                    {content}
                  </a>
                ) : (
                  <span key={index}>{content}</span>
                );
              })}
            </BlockTag>
          );
        })}
      </div>
    </section>
  );
}
