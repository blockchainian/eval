import type { Metadata } from 'next';
import { EventCommunity } from '@/features/event-detail/components/event-community';
import { AboutEvent, EventCover, EventIntro } from '@/features/event-detail/components/event-intro';
import { Registration } from '@/features/event-detail/components/registration';
import { SiteHeader } from '@/features/event-detail/components/site-header';
import { TicketPass, WalletPass } from '@/features/ticket-pass/components/ticket-dialogs';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  try {
    const event = await fetchEventDetail();
    return { title: event.title, description: `${event.title} at ${event.venue.name}, ${event.venue.city}.` };
  } catch {
    return {};
  }
}

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([fetchViewer(), fetchEventDetail(), fetchEventTicket()]);

  return (
    <>
      <SiteHeader viewer={viewer} title={event.title} discoverHref={event.featuredIn.href} />
      <main className="event-grid">
        <EventCover src={event.coverImageUrl} title={event.title} color={event.themeColor} />
        <div className="event-main">
          <EventIntro title={event.title} featuredIn={event.featuredIn} schedule={event.schedule} venue={event.venue} />
          <Registration registration={event.registration} countdown={event.schedule.startsInLabel}>
            {ticket.status === 'valid' && (
              <>
                <TicketPass ticket={ticket} />
                <WalletPass code={ticket.checkInCode} date={event.schedule.displayDate} venue={event.venue.name} />
              </>
            )}
          </Registration>
          <AboutEvent about={event.about} />
        </div>
        <EventCommunity presentedBy={event.presentedBy} hostedBy={event.hostedBy} going={event.going} />
      </main>
    </>
  );
}
