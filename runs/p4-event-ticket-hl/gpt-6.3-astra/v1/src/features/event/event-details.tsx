import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';

type HeaderProps = Pick<EventDetail, 'featuredIn' | 'title' | 'schedule' | 'venue'>;

export function EventHeader({ featuredIn, title, schedule, venue }: HeaderProps) {
  return (
    <header>
      <a href={featuredIn.href} className="flex min-h-11 w-fit items-center gap-2 rounded-lg bg-[#eceef0] px-1.5 text-[13px] text-[#60656a] md:min-h-7">
        <Image unoptimized src={featuredIn.iconUrl} alt="" width={18} height={18} className="rounded" />
        <span>{featuredIn.label} <strong className="font-semibold text-[#131517]">{featuredIn.region}</strong></span>
        <ChevronRight size={14} />
      </a>
      <h1 className="mt-2 mb-5 text-4xl leading-[1.17] font-[650] tracking-[-0.035em] md:text-[clamp(2.5rem,5vw,47px)]">
        {title}
      </h1>

      <div className="flex items-center gap-4">
        <div aria-hidden className="w-10 shrink-0 overflow-hidden rounded-lg border border-black/6 text-center leading-[23px] font-semibold text-[#60656a]">
          <div className="bg-black/5 text-[8px] leading-[14px] font-bold tracking-wide">{schedule.monthShort}</div>
          {schedule.dayOfMonth}
        </div>
        <div>
          <time dateTime={schedule.startAt} className="font-semibold tracking-tight">{schedule.displayDate}</time>
          <p className="text-sm text-[#5c6168]">{schedule.displayTimeRange}</p>
        </div>
      </div>

      <a href={venue.mapUrl} className="mt-3.5 flex w-fit min-h-11 items-center gap-4 hover:underline md:mb-[26px]">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-black/6 text-[#5c6168]"><MapPin size={20} /></span>
        <div>
          <div className="flex items-center gap-1 font-semibold">{venue.name} <ArrowUpRight size={15} className="text-black/45" /></div>
          <p className="text-sm text-[#5c6168]">{venue.city}</p>
        </div>
      </a>
    </header>
  );
}

export function AboutEvent({ about }: Pick<EventDetail, 'about'>) {
  return (
    <section>
      <h2 className="border-b border-black/6 pb-2 text-sm font-semibold text-[#5c6168]">{about.heading}</h2>
      <div className="mt-4 tracking-[-0.022em]">
        {about.blocks.map((block) => {
          const Block = block.type === 'subheading' ? 'h3' : 'p';
          return (
            <Block key={block.id} className={block.type === 'paragraph' ? 'mb-5' : undefined}>
              {block.segments.map(({ text, bold, href }, index) => {
                const content = bold ? <strong>{text}</strong> : text;
                if (href) {
                  return <a key={index} href={href} className="text-[#5c6470] underline decoration-black/15 underline-offset-4 max-md:inline-flex max-md:min-h-11 max-md:items-center">{content}</a>;
                }
                return <span key={index}>{content}</span>;
              })}
            </Block>
          );
        })}
      </div>
    </section>
  );
}
