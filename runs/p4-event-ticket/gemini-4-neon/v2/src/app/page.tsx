import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import { EventAboutSection } from '@/features/event-detail/components/event-about-section';
import { EventNavigation } from '@/features/event-detail/components/event-navigation';
import { EventSidebarInfo } from '@/features/event-detail/components/event-sidebar-info';
import { RegistrationCard } from '@/features/event-detail/components/registration-card';
import {
  fetchEventDetail,
  fetchEventTicket,
  fetchViewer,
} from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  return (
    <div className="min-h-dvh bg-[#f3f5f7] text-[#131517]">
      <EventNavigation
        viewer={{
          name: viewer.name,
          avatarUrl: viewer.avatarUrl,
          clockDisplay: viewer.clockDisplay,
          unreadNotifications: viewer.unreadNotifications,
        }}
      />

      <main className="mx-auto max-w-[932px] px-4 pt-3 pb-16 sm:px-6 md:pt-4">
        <div className="grid grid-cols-1 gap-y-6 md:grid-cols-[260px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:items-start md:gap-x-8 md:gap-y-5 lg:grid-cols-[313px_minmax(0,1fr)] lg:gap-x-[42px]">
          <div className="md:col-start-1 md:row-start-1">
            <div className="cover-ambient-glow relative mx-auto aspect-square w-full max-w-[358px] overflow-hidden rounded-[14px] md:max-w-none">
              <Image
                src={event.coverImageUrl}
                alt={event.title}
                fill
                priority
                sizes="(max-width: 767px) 358px, (max-width: 1023px) 260px, 313px"
                className="object-cover"
              />
            </div>
          </div>

          <div className="min-w-0 md:col-start-2 md:row-start-1 md:row-span-2">
            <a
              href={event.featuredIn.href}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#e9ebee] px-2.5 py-1 text-[12.5px] transition-colors hover:bg-[#dfe2e6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#131517] md:min-h-7"
            >
              <Image
                src={event.featuredIn.iconUrl}
                alt=""
                width={18}
                height={18}
                className="size-[18px] rounded-[5px] object-cover"
              />
              <span className="text-[#5c6168]">{event.featuredIn.label}</span>
              <span className="font-semibold text-[#131517]">
                {event.featuredIn.region}
              </span>
              <ChevronRight className="size-3.5 text-[#5c6168]" aria-hidden="true" />
            </a>

            <h1 className="mt-3 text-[34px] leading-[1.08] font-bold tracking-[-0.025em] text-[#131517] sm:text-[40px] lg:text-[44px]">
              {event.title}
            </h1>

            <div className="mt-5 space-y-3.5">
              <div className="flex items-center gap-3.5">
                <div
                  aria-hidden="true"
                  className="flex size-10 shrink-0 flex-col overflow-hidden rounded-[10px] border border-black/[0.08] bg-white text-center shadow-[0_1px_1px_rgba(0,0,0,0.03)]"
                >
                  <span className="bg-[#ebedef] py-[2px] text-[9px] leading-none font-bold tracking-wider text-[#5c6168] uppercase">
                    {event.schedule.monthShort}
                  </span>
                  <span className="flex flex-1 items-center justify-center text-[15px] leading-none font-semibold text-[#131517]">
                    {event.schedule.dayOfMonth}
                  </span>
                </div>

                <div className="min-w-0">
                  <p className="text-[15px] leading-snug font-semibold text-[#131517]">
                    {event.schedule.displayDate}
                  </p>
                  <p className="text-[13.5px] leading-snug text-[#5c6168]">
                    {event.schedule.displayTimeRange}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3.5">
                <div
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-black/[0.08] bg-white text-[#5c6168] shadow-[0_1px_1px_rgba(0,0,0,0.03)]"
                >
                  <MapPin className="size-[18px]" strokeWidth={1.9} />
                </div>

                <div className="min-w-0">
                  <a
                    href={event.venue.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[15px] leading-snug font-semibold text-[#131517] transition-colors hover:text-[#3d4147] focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#131517]"
                  >
                    <span>{event.venue.name}</span>
                    <ArrowUpRight
                      className="size-3.5 text-[#5c6168]"
                      aria-hidden="true"
                    />
                  </a>
                  <p className="text-[13.5px] leading-snug text-[#5c6168]">
                    {event.venue.city}
                  </p>
                </div>
              </div>
            </div>

            <RegistrationCard
              registration={event.registration}
              ticket={ticket}
              startsInLabel={event.schedule.startsInLabel}
              eventTitle={event.title}
            />

            <EventAboutSection
              heading={event.about.heading}
              blocks={event.about.blocks}
            />
          </div>

          <div className="md:col-start-1 md:row-start-2">
            <EventSidebarInfo
              community={event.presentedBy}
              hosts={event.hostedBy}
              going={event.going}
              eventTitle={event.title}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
