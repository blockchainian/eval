import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeToggle } from '@/features/event-detail/subscribe-toggle';
import type { CommunityInfo } from '@/types/event';

interface CommunityCardProps {
  eventSlug: string;
  community: CommunityInfo;
}

export function CommunityCard({ eventSlug, community }: CommunityCardProps) {
  return (
    <section aria-label="Presented by" className="pt-5">
      <div className="flex items-center justify-between gap-3">
        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex min-w-0 items-center gap-3 rounded-xl py-1 transition-colors"
        >
          <div className="relative size-9 shrink-0 overflow-hidden rounded-lg ring-1 ring-black/[0.08]">
            <Image
              src={community.logoUrl}
              alt={community.name}
              width={36}
              height={36}
              className="size-full object-cover"
            />
          </div>

          <div className="min-w-0">
            <p className="text-xs text-[var(--text-secondary)]">Presented by</p>
            <p className="flex items-center gap-0.5 truncate text-[14.5px] font-semibold text-[var(--text-primary)] group-hover:underline">
              <span className="truncate">{community.name}</span>
              <ChevronRight
                className="size-3.5 shrink-0 text-[var(--text-tertiary)]"
                aria-hidden="true"
              />
            </p>
          </div>
        </a>

        <SubscribeToggle
          eventSlug={eventSlug}
          communityName={community.name}
          initialSubscribed={community.isSubscribed}
        />
      </div>

      <p className="mt-3 text-[13px] leading-[1.55] text-[var(--text-secondary)]">
        {community.description}
      </p>

      <div className="mt-2.5 flex items-center gap-2">
        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Visit ${community.name} website`}
          className="inline-flex size-11 items-center justify-center rounded-lg text-[var(--text-tertiary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] md:size-7 md:-ml-1.5"
        >
          <Globe className="size-4" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
