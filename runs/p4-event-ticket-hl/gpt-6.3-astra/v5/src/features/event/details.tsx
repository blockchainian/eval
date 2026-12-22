import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';

export function EventHeader({ event }: { event: EventDetail }) {
  const { featuredIn, schedule, venue } = event;
  const iconBox = 'flex size-10 shrink-0 flex-col items-center justify-center overflow-hidden rounded-lg border border-black/5 text-[#62676b]';

  return (
    <header>
      <a href={featuredIn.href} className="flex min-h-11 w-fit items-center gap-1.5 rounded-lg bg-black/[.03] px-1.5 text-[13px] tracking-normal text-[#64696d] md:min-h-7">
        <Image unoptimized width={18} height={18} src={featuredIn.iconUrl} alt="" />
        <span>{featuredIn.label} <strong className="font-semibold text-[#10171b]">{featuredIn.region}</strong></span>
        <ChevronRight size={15} />
      </a>

      <h1 className="mt-2 mb-[22px] text-[36px] leading-[1.15] font-[660] tracking-[-.045em] md:text-[48px]">{event.title}</h1>

      <div id="schedule" className="flex items-center gap-4">
        <div className={iconBox} aria-hidden>
          <span className="w-full bg-black/5 text-center text-[8px] leading-[15px] font-bold tracking-wide">{schedule.monthShort}</span>
          <span className="font-[570]">{schedule.dayOfMonth}</span>
        </div>
        <time dateTime={schedule.startAt} className="font-[570]">
          {schedule.displayDate}
          <span className="block text-sm font-normal text-[#5c6168]">{schedule.displayTimeRange}</span>
        </time>
      </div>

      <a href={venue.mapUrl} className="mt-[14px] flex items-center gap-4" title={venue.address}>
        <span className={iconBox}><MapPin size={21} /></span>
        <span className="font-[570]">
          {venue.name} <ArrowUpRight size={16} className="inline text-[#a3a6a7]" />
          <span className="block text-sm font-normal text-[#5c6168]">{venue.city}</span>
        </span>
      </a>
    </header>
  );
}

export const sectionHeading = 'mb-4 border-b border-black/[.07] pb-2 text-sm leading-5 font-semibold text-[#5c6168]';

export function AboutEvent({ about }: { about: EventDetail['about'] }) {
  return (
    <section>
      <h2 className={sectionHeading}>{about.heading}</h2>
      {about.blocks.map((block, index) => {
        const Tag = block.type === 'subheading' ? 'h3' : 'p';
        const followsParagraph = about.blocks[index - 1]?.type === 'paragraph';

        return (
          <Tag key={block.id} className={followsParagraph ? 'mt-5' : undefined}>
            {block.segments.map(({ text, href, bold }, position) => {
              const content = bold ? <strong className="font-[670]">{text}</strong> : text;
              if (href) {
                return <a key={position} className="text-[#606b75] underline decoration-black/10 underline-offset-4 max-md:my-2 max-md:inline-flex max-md:min-h-11 max-md:items-center" href={href}>{content}</a>;
              }
              return <span key={position}>{content}</span>;
            })}
          </Tag>
        );
      })}
    </section>
  );
}
