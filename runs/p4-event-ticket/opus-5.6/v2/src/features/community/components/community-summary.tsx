import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscriptionToggle } from '@/features/community/components/subscription-toggle';
import type { CommunityInfo } from '@/types/event';

export function CommunitySummary({ community }: { community: CommunityInfo }) {
  return (
    <section aria-label={community.name} className="relative">
      <div className="flex items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={32}
          height={32}
          className="rounded-lg"
        />

        <div className="min-w-0 flex-1">
          <p className="text-[13px] leading-[17px] text-secondary">Presented by</p>
          <a
            href={community.websiteUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex max-w-full items-center gap-1 rounded leading-6 font-medium outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/60 max-md:min-h-11"
          >
            <span className="truncate">{community.name}</span>
            <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-tertiary" />
          </a>
        </div>

        <SubscriptionToggle
          communityName={community.name}
          isSubscribed={community.isSubscribed}
        />
      </div>

      <p className="mt-3 text-sm leading-[21px] text-secondary">{community.description}</p>

      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={`${community.name} website`}
        className="mt-2.5 flex size-4 items-center justify-center rounded text-tertiary outline-none hover:text-secondary focus-visible:ring-2 focus-visible:ring-neutral-900/60 max-md:-ml-3.5 max-md:size-11"
      >
        <Globe aria-hidden="true" className="size-4" />
      </a>
    </section>
  );
}
