import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeToggle } from '@/features/event-detail/subscribe-toggle';
import type { CommunityInfo } from '@/types/event';

interface PresentedByCardProps {
  eventSlug: string;
  community: CommunityInfo;
}

export function PresentedByCard({
  eventSlug,
  community,
}: PresentedByCardProps) {
  return (
    <section aria-label="Presented by" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative size-10 shrink-0 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
            <Image
              src={community.logoUrl}
              alt={`${community.name} logo`}
              width={40}
              height={40}
              className="size-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Presented by
            </p>
            <a
              href={community.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex max-w-full items-center gap-0.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:text-neutral-700 focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
            >
              <span className="truncate">{community.name}</span>
              <ChevronRight
                className="size-3.5 shrink-0 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </a>
          </div>
        </div>

        <SubscribeToggle
          eventSlug={eventSlug}
          communityName={community.name}
          initialSubscribed={community.isSubscribed}
        />
      </div>

      <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
        {community.description}
      </p>

      <div>
        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Visit ${community.name} website`}
          className="inline-flex size-11 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:size-8"
        >
          <Globe className="size-4" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
