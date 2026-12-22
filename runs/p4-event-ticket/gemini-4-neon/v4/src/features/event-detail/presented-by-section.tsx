import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscriptionToggleButton } from '@/features/event-detail/subscription-toggle-button';
import type { CommunityInfo } from '@/types/event';

interface PresentedBySectionProps {
  eventSlug: string;
  community: CommunityInfo;
}

export function PresentedBySection({
  eventSlug,
  community,
}: PresentedBySectionProps) {
  return (
    <section
      aria-label="Presented by"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative size-10 shrink-0 overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
            <Image
              src={community.logoUrl}
              alt={`${community.name} logo`}
              width={40}
              height={40}
              sizes="40px"
              className="size-full object-cover"
            />
          </div>

          <div className="min-w-0">
            <p className="text-[11px] leading-tight font-medium text-[var(--text-secondary)]">
              Presented by
            </p>
            <a
              href={community.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 inline-flex max-w-full items-center gap-0.5 text-[14px] leading-snug font-semibold text-[var(--text-primary)] transition-colors hover:text-neutral-700"
            >
              <span className="truncate">{community.name}</span>
              <ChevronRight
                className="size-3.5 shrink-0 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
            </a>
          </div>
        </div>

        <SubscriptionToggleButton
          eventSlug={eventSlug}
          communityName={community.name}
          initialSubscribed={community.isSubscribed}
        />
      </div>

      <p className="mt-3 text-[13px] leading-relaxed text-[var(--text-secondary)]">
        {community.description}
      </p>

      <div className="mt-2.5 flex items-center">
        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Visit ${community.name} website`}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] md:min-h-7 md:min-w-7 md:size-7"
        >
          <Globe className="size-4" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
