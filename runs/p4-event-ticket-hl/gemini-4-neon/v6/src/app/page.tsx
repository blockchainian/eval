import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import { EventAbout } from '@/features/event-detail/event-about';
import { EventSidebar } from '@/features/event-detail/event-sidebar';
import { RegistrationCard } from '@/features/event-detail/registration-card';
import { TopNav } from '@/features/event-detail/top-nav';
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
    <div id="top" className="min-h-dvh overflow-x-clip bg-[var(--surface-canvas)]">
      <TopNav viewer={viewer} />

      <main className="mx-auto max-w-[962px] px-4 pt-4 pb-16 lg:max-w-[930px] lg:px-0">
        <div className="grid grid-cols-1 md:grid-cols-[330px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8">
          {/* Cover Image — Order 1 on mobile, Col 1 Row 1 on desktop */}
          <div className="relative md:col-start-1 md:row-start-1">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-5 rounded-[28px] opacity-35 blur-[28px]"
              style={{
                background: `radial-gradient(circle at 50% 50%, ${event.themeColor} 0%, rgba(217, 19, 45, 0.35) 48%, transparent 78%)`,
              }}
            />

            <div className="relative aspect-square w-full overflow-hidden rounded-[12px] shadow-[0_12px_36px_rgba(217,19,45,0.22)]">
              <Image
                src={event.coverImageUrl}
                alt={event.title}
                fill
                priority
                sizes="(max-width: 767px) calc(100vw - 2rem), 330px"
                className="object-cover"
              />
            </div>
          </div>

          {/* Right Main Content — Order 2 on mobile, Col 2 Row 1..2 on desktop */}
          <div className="mt-6 min-w-0 md:col-start-2 md:row-span-2 md:row-start-1 md:mt-0">
            <a
              href={event.featuredIn.href}
              className="inline-flex h-[24px] items-center gap-1.5 rounded-full bg-[#eaeced] pr-2 pl-1 text-[12px] leading-tight text-[#5c6168] transition-colors hover:bg-[#e1e4e6]"
            >
              <Image
                src={event.featuredIn.iconUrl}
                alt=""
                width={16}
                height={16}
                className="size-4 rounded-[4px] object-cover"
              />
              <span>{event.featuredIn.label}</span>
              <span className="font-semibold text-[#131517]">
                {event.featuredIn.region}
              </span>
              <ChevronRight
                className="size-3 text-[#767b82]"
                aria-hidden="true"
              />
            </a>

            <h1 className="mt-3.5 max-w-[460px] text-[36px] font-bold leading-[1.12] tracking-[-0.025em] text-[#131517] sm:text-[42px] md:text-[47px]">
              {event.title}
            </h1>

            {/* Schedule & Venue */}
            <div className="mt-6 space-y-4">
              <div className="flex items-center gap-3.5">
                <div
                  aria-hidden="true"
                  className="flex size-10 shrink-0 flex-col overflow-hidden rounded-[9px] border border-[var(--border-subtle)] bg-white/75"
                >
                  <span className="bg-[#ebedf0] py-[2px] text-center text-[9px] font-semibold tracking-wider text-[#686d75] uppercase">
                    {event.schedule.monthShort}
                  </span>
                  <span className="flex flex-1 items-center justify-center text-[15px] font-semibold leading-none text-[#2c3036]">
                    {event.schedule.dayOfMonth}
                  </span>
                </div>

                <div className="min-w-0">
                  <p className="text-[15.5px] font-semibold leading-snug text-[#131517]">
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
                  className="flex size-10 shrink-0 items-center justify-center rounded-[9px] border border-[var(--border-subtle)] bg-white/75 text-[#5c6168]"
                >
                  <MapPin className="size-[18px] stroke-[1.75]" />
                </div>

                <div className="min-w-0">
                  <a
                    href={event.venue.mapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[15.5px] font-semibold leading-snug text-[#131517] transition-colors hover:text-[#40444a]"
                  >
                    <span>{event.venue.name}</span>
                    <ArrowUpRight
                      className="size-3.5 text-[#767b82]"
                      aria-hidden="true"
                    />
                  </a>
                  <p className="text-[13.5px] leading-snug text-[#5c6168]">
                    {event.venue.city}
                  </p>
                </div>
              </div>
            </div>

            {/* Registration Card */}
            <RegistrationCard
              registration={event.registration}
              startsInLabel={event.schedule.startsInLabel}
              ticket={ticket}
            />

            {/* About Event */}
            <EventAbout
              heading={event.about.heading}
              blocks={event.about.blocks}
            />
          </div>

          {/* Sidebar Metadata — Order 3 on mobile, Col 1 Row 2 on desktop */}
          <EventSidebar
            presentedBy={event.presentedBy}
            hostedBy={event.hostedBy}
            going={event.going}
          />
        </div>
      </main>
    </div>
  );
}
