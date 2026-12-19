import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';
import { Header } from '@/features/event/header';
import { Community } from '@/features/event/community';
import { Registration } from '@/features/event/registration';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);
  const { schedule, venue, featuredIn, about } = event;

  return (
    <>
      <Header viewer={viewer} />
      <main className="event-layout">
        <Image
          src={event.coverImageUrl}
          width={330}
          height={330}
          alt=""
          preload
          unoptimized
          style={{ boxShadow: `0 18px 54px ${event.themeColor}50` }}
          className="w-full rounded-xl"
        />
        <article className="min-w-0 md:col-start-2 md:row-span-2">
          <a
            href={featuredIn.href}
            className="inline-flex items-center gap-1.5 rounded-lg bg-black/3 px-1.5 h-7 text-[13px] align-top"
          >
            <Image
              src={featuredIn.iconUrl}
              className="rounded-sm"
              width={18}
              height={18}
              alt=""
              unoptimized
            />
            <span>
              <span className="muted">{featuredIn.label}</span>{' '}
              <b className="font-medium">{featuredIn.region}</b>
            </span>
            <ChevronRight size={15} className="muted" />
          </a>
          <h1 className="mt-2 mb-5 text-[36px] md:text-[46px] font-semibold leading-[1.2] tracking-[-.02em]">
            {event.title}
          </h1>
          <div className="flex items-center gap-4">
            <div className="badge overflow-hidden" aria-hidden>
              <div className="bg-black/5 text-[8px] leading-[15px] font-semibold">
                {schedule.monthShort}
              </div>
              <div className="leading-[23px]">{schedule.dayOfMonth}</div>
            </div>
            <div>
              <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
              <p className="muted">{schedule.displayTimeRange}</p>
            </div>
          </div>
          <a className="mt-3.5 flex items-center gap-4" href={venue.mapUrl} title={venue.address}>
            <span className="badge grid place-items-center">
              <MapPin size={21} />
            </span>
            <div>
              {venue.name} <ArrowUpRight size={16} className="muted inline" />
              <p className="muted">{venue.city}</p>
            </div>
          </a>
          <Registration
            registration={event.registration}
            countdown={schedule.startsInLabel}
            ticket={ticket}
          />
          <section id="about" className="mt-6">
            <h2>{about.heading}</h2>
            {about.blocks.map((block) => {
              const Tag = block.type === 'subheading' ? 'h3' : 'p';
              return (
                <Tag key={block.id}>
                  {block.segments.map(({ text, href, bold }, i) => {
                    const content = bold ? <strong key={i}>{text}</strong> : text;
                    return href ? (
                      <a
                        key={i}
                        className="muted underline underline-offset-4 decoration-black/15"
                        href={href}
                      >
                        {content}
                      </a>
                    ) : (
                      content
                    );
                  })}
                </Tag>
              );
            })}
          </section>
        </article>
        <Community community={event.presentedBy} hosts={event.hostedBy} going={event.going} />
      </main>
    </>
  );
}
