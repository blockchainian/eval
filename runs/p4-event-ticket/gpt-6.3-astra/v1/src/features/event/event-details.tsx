import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

type OverviewProps = Pick<EventDetail, 'featuredIn' | 'title' | 'schedule' | 'venue'>;

const tile = 'flex size-10 shrink-0 flex-col items-center justify-center overflow-hidden rounded-[10px] border border-black/15';

export function EventOverview({ featuredIn, title, schedule, venue }: OverviewProps) {
  return (
    <section>
      <a href={featuredIn.href} className="group inline-flex min-h-11 items-center md:min-h-0">
        <span className="flex items-center gap-1 rounded-full border border-(--border-subtle) bg-white/60 py-1 pr-2 pl-1 text-xs font-medium transition-colors group-hover:bg-white group-active:bg-black/5">
          <Image src={featuredIn.iconUrl} alt="" width={20} height={20} className="mr-1 rounded-full" />
          <span className="text-(--text-secondary)">{featuredIn.label}</span>
          {featuredIn.region}
          <ChevronRight size={14} />
        </span>
      </a>

      <h1 className="mt-3 mb-6 text-[clamp(2.25rem,4.6vw,3.25rem)] leading-[1.06] font-bold tracking-[-0.05em] text-balance">
        {title}
      </h1>

      <div className="flex items-center gap-3 tabular-nums">
        <div aria-hidden className={tile}>
          <span className="w-full bg-black/8 text-center text-[10px] leading-4 font-semibold">{schedule.monthShort}</span>
          <span className="font-semibold">{schedule.dayOfMonth}</span>
        </div>
        <div>
          <p className="font-semibold">{schedule.displayDate}</p>
          <p className="text-sm text-(--text-secondary)">{schedule.displayTimeRange}</p>
        </div>
      </div>

      <a href={venue.mapUrl} target="_blank" rel="noopener noreferrer" className="group mt-4 flex min-h-11 w-fit items-center gap-3">
        <span className={tile}><MapPin size={21} /></span>
        <div>
          <p className="flex items-center gap-1 font-semibold group-hover:underline">
            {venue.name}
            <ArrowUpRight size={16} className="text-(--text-secondary)" />
          </p>
          <p className="text-sm text-(--text-secondary)">{venue.city}</p>
        </div>
      </a>
    </section>
  );
}

export function AboutEvent({ about }: Pick<EventDetail, 'about'>) {
  return (
    <section>
      <h2 className="border-t border-(--border-subtle) pt-3 text-sm font-medium text-(--text-secondary)">
        {about.heading}
      </h2>

      <div className="mt-4 max-w-[66ch] space-y-4 leading-relaxed">
        {about.blocks.map((block) => {
          const Block = block.type === 'subheading' ? 'h3' : 'p';
          return (
            <Block key={block.id} className={block.type === 'subheading' ? 'font-bold' : undefined}>
              {block.segments.map(({ text, bold, href }, index) => {
                const Segment = bold ? 'strong' : 'span';
                return (
                  <Segment key={index}>
                    {href ? (
                      <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--text-secondary) max-md:inline-flex max-md:min-h-11 max-md:items-center">
                        {text}
                      </a>
                    ) : text}
                  </Segment>
                );
              })}
            </Block>
          );
        })}
      </div>
    </section>
  );
}
