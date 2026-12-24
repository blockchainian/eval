import { ArrowUpRight, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';

export function VenueRow({ venue }: { venue: EventDetail['venue'] }) {
  return (
    <div className="flex items-center gap-3">
      <div
        aria-hidden
        className="grid size-10 shrink-0 place-items-center rounded-lg border border-neutral-300 bg-elevated text-ink-secondary"
      >
        <MapPin className="size-5" />
      </div>

      <div className="flex min-w-0 flex-col items-start">
        <a
          href={venue.mapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-sm font-medium text-ink transition-colors outline-none hover:text-ink-secondary focus-visible:ring-2 focus-visible:ring-neutral-900/70 max-md:-my-2.5 max-md:py-2.5"
        >
          {venue.name}
          <ArrowUpRight aria-hidden className="size-4 text-ink-secondary" />
        </a>
        <p className="text-sm text-ink-secondary">{venue.city}</p>
      </div>
    </div>
  );
}
