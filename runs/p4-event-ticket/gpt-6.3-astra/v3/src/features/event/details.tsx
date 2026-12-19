import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

const tile = 'grid size-10 shrink-0 place-items-center overflow-hidden rounded-[10px] border border-black/10 bg-white/40';
const muted = 'text-(--text-secondary)';

export function Overview({ event }: { event: EventDetail }) {
  const { featuredIn, schedule, venue } = event;

  return (
    <section>
      <a href={featuredIn.href} className="group inline-flex items-center text-[13px]">
        <span className="flex items-center rounded-full bg-black/5 py-1 pr-2 pl-1.5 transition-colors group-hover:bg-black/10 group-active:bg-black/15">
          <Image src={featuredIn.iconUrl} alt="" width={20} height={20} className="mr-2 rounded-full" />
          <span className={muted}>{featuredIn.label}</span>
          <span className="ml-1 font-semibold">{featuredIn.region}</span>
          <ChevronRight size={14} className="ml-1" />
        </span>
      </a>
      <h1 className="mt-3 mb-6 text-[clamp(2.1rem,4.4vw,2.85rem)] leading-[1.08] font-bold tracking-[-0.05em]">
        {event.title}
      </h1>
      <div className="flex items-center gap-3">
        <div aria-hidden className={tile}>
          <span className="w-full bg-black/5 text-center text-[10px] leading-4 font-bold tracking-wide">{schedule.monthShort}</span>
          <span className="text-lg leading-[22px] font-semibold">{schedule.dayOfMonth}</span>
        </div>
        <div>
          <time dateTime={schedule.startAt} className="font-semibold">{schedule.displayDate}</time>
          <p className={muted}>{schedule.displayTimeRange}</p>
        </div>
      </div>
      <a id={featuredIn.href.startsWith('#') ? featuredIn.href.slice(1) : undefined}
        href={venue.mapUrl} target="_blank" rel="noopener noreferrer" className="group mt-3 flex w-fit items-center gap-3">
        <span className={tile}><MapPin size={22} className={muted} /></span>
        <div>
          <span className="flex items-center gap-1 font-semibold group-hover:underline">
            {venue.name}<ArrowUpRight size={16} className={muted} />
          </span>
          <p className={muted}>{venue.city}</p>
        </div>
      </a>
    </section>
  );
}

export function About({ about }: { about: EventDetail['about'] }) {
  return (
    <section className="border-t border-(--border-subtle) pt-4">
      <h2 className="mb-4 text-sm font-semibold text-(--text-secondary)">{about.heading}</h2>
      <div className="max-w-[66ch] space-y-4 leading-[1.6]">
        {about.blocks.map(({ id, type, segments }) => {
          const Block = type === 'subheading' ? 'h3' : 'p';
          return (
            <Block key={id} className={type === 'subheading' ? 'font-bold' : undefined}>
              {segments.map(({ text, bold, href }, index) => {
                const content = bold && type !== 'subheading' ? <strong>{text}</strong> : text;
                return href ? (
                  <a key={index} href={href} target="_blank" rel="noopener noreferrer"
                    className="underline underline-offset-3 hover:text-(--text-secondary) max-md:inline-flex max-md:items-center">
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
