import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeToggle } from '@/features/event/subscribe-toggle';
import type { EventDetail } from '@/types/event';

export function PresentedBy({ event }: { event: EventDetail }) {
  const community = event.presentedBy;

  return (
    <section>
      <div className="flex items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={40}
          height={40}
          className="shrink-0 rounded-lg"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-[var(--text-secondary)]">Presented by</p>
          <h2 className="flex items-center gap-0.5 text-sm font-semibold">
            <span className="truncate">{community.name}</span>
            <ChevronRight
              aria-hidden="true"
              className="size-4 shrink-0 text-[var(--text-secondary)]"
            />
          </h2>
        </div>
        <SubscribeToggle isSubscribed={community.isSubscribed} />
      </div>

      <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
        {community.description}
      </p>

      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${community.name} website`}
        className="mt-2 inline-flex size-11 items-center justify-start text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] motion-reduce:transition-none md:size-8"
      >
        <Globe aria-hidden="true" className="size-4" />
      </a>
    </section>
  );
}
