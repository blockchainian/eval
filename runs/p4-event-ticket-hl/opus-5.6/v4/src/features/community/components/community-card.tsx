import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeToggle } from '@/features/community/components/subscribe-toggle';
import type { CommunityInfo } from '@/types/event';

export function CommunityCard({ community }: { community: CommunityInfo }) {
  return (
    <section id="community" aria-label={community.name}>
      <div className="flex items-center justify-between gap-3">
        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noreferrer"
          className="group flex min-w-0 items-center gap-3 max-md:min-h-11"
        >
          <Image
            src={community.logoUrl}
            alt=""
            width={32}
            height={32}
            className="rounded-lg"
          />
          <span className="min-w-0">
            <span className="block text-[13px] leading-[18px] text-[var(--text-secondary)]">
              Presented by
            </span>
            <span className="flex items-center gap-1 leading-[22px] font-medium">
              <span className="truncate">{community.name}</span>
              <ChevronRight
                aria-hidden="true"
                className="size-4 shrink-0 text-[var(--text-tertiary)] group-hover:text-[var(--text-primary)]"
              />
            </span>
          </span>
        </a>

        <SubscribeToggle communityName={community.name} isSubscribed={community.isSubscribed} />
      </div>

      <p className="mt-3 text-sm leading-[21px] text-[var(--text-secondary)]">
        {community.description}
      </p>

      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={`${community.name} website`}
        className="mt-2.5 flex size-4 items-center justify-center text-[var(--text-tertiary)] hover:text-[var(--text-primary)] max-md:mt-1 max-md:-ml-3.5 max-md:size-11"
      >
        <Globe aria-hidden="true" className="size-4" />
      </a>
    </section>
  );
}
