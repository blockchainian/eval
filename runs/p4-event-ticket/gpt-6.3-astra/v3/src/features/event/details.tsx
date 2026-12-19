import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';

export function EventDetails({ event }: { event: EventDetail }) {
  const { featuredIn, schedule, venue } = event;
  const tile = 'flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-black/15';

  return (
    <header>
      <a href={featuredIn.href} id={featuredIn.href.slice(1)}
        className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-white/50 py-1 pr-2 pl-1 text-[13px] font-medium text-(--text-secondary) hover:bg-white">
        <Image src={featuredIn.iconUrl} width={22} height={22} alt="" className="mr-1 rounded-full" />
        {featuredIn.label} <span className="text-(--text-primary)">{featuredIn.region}</span>
        <ChevronRight size={14} />
      </a>
      <h1 className="mt-4 mb-6 text-[clamp(2.25rem,4.3vw,3rem)] leading-[1.06] font-bold tracking-[-0.045em] text-balance">
        {event.title}
      </h1>
      <div className="flex items-center gap-3.5">
        <div aria-hidden className={tile + ' flex-col'}>
          <span className="w-full bg-black/8 text-center text-[10px] leading-4 font-bold text-(--text-secondary)">{schedule.monthShort}</span>
          <span className="font-semibold">{schedule.dayOfMonth}</span>
        </div>
        <div>
          <p className="font-semibold">{schedule.displayDate}</p>
          <p className="text-[15px] text-(--text-secondary)">{schedule.displayTimeRange}</p>
        </div>
      </div>
      <a href={venue.mapUrl} target="_blank" rel="noopener noreferrer"
        className="group mt-4 flex w-fit items-center gap-3.5">
        <span className={tile + ' text-(--text-secondary) group-hover:bg-black/5'}><MapPin size={21} /></span>
        <div>
          <p className="flex items-center gap-1 font-semibold group-hover:underline">{venue.name}<ArrowUpRight size={16} /></p>
          <p className="text-[15px] text-(--text-secondary)">{venue.city}</p>
        </div>
      </a>
    </header>
  );
}

export function About({ about }: { about: EventDetail['about'] }) {
  return (
    <section className="border-t border-(--border-subtle) pt-5">
      <h2 className="text-sm font-semibold text-(--text-secondary)">{about.heading}</h2>
      <div className="mt-4 max-w-[66ch] space-y-4 leading-relaxed">
        {about.blocks.map(block => {
          const Tag = block.type === 'subheading' ? 'h3' : 'p';

          return (
            <Tag key={block.id} className={Tag === 'h3' ? 'font-bold' : undefined}>
              {block.segments.map(({ text, href, bold }, index) => {
                const content = bold ? <strong>{text}</strong> : text;

                return href ? (
                  <a key={index} href={href} target="_blank" rel="noopener noreferrer"
                    className="underline underline-offset-3 hover:text-(--text-secondary) max-md:inline-flex max-md:items-center">{content}</a>
                ) : <span key={index}>{content}</span>;
              })}
            </Tag>
          );
        })}
      </div>
    </section>
  );
}
