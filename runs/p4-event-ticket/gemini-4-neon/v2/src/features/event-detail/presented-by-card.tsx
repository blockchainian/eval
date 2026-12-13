import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import { CommunitySubscribeButton } from '@/features/event-detail/community-subscribe-button';
import type { CommunityInfo } from '@/types/event';

interface PresentedByCardProps {
  eventSlug: string;
  community: CommunityInfo;
}

export function PresentedByCard({ eventSlug, community }: PresentedByCardProps) {
  return (
    <section
      aria-label="Presented by"
      className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex min-w-0 items-center gap-3"
        >
          <Image
            src={community.logoUrl}
            alt={community.name}
            width={36}
            height={36}
            className="size-9 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
          />

          <div className="min-w-0">
            <p className="text-[11px] font-medium leading-tight text-[var(--text-secondary)]">
              Presented by
            </p>
            <p className="inline-flex items-center gap-0.5 text-sm font-semibold leading-snug text-[var(--text-primary)] group-hover:underline">
              <span className="truncate">{community.name}</span>
              <ChevronRight
                className="size-3.5 shrink-0 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
            </p>
          </div>
        </a>

        <CommunitySubscribeButton
          eventSlug={eventSlug}
          communityName={community.name}
          initialSubscribed={community.isSubscribed}
        />
      </div>

      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
        {community.description}
      </p>

      <div className="flex items-center">
        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Visit ${community.name} website`}
          className="inline-flex size-11 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-black/5 hover:text-[var(--text-primary)] md:size-7"
        >
          <Globe className="size-4" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
