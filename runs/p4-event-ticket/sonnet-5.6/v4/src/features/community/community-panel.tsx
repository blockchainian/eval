import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscriptionToggle } from '@/features/community/subscription-toggle';
import type { CommunityInfo } from '@/types/event';

export function CommunityPanel({ community }: { community: CommunityInfo }) {
  return (
    <section className="flex flex-col items-start">
      {/* Identity and subscription */}
      <div className="flex w-full items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={32}
          height={32}
          className="size-8 shrink-0 rounded-md"
        />
        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noreferrer"
          className="mr-auto flex min-h-11 min-w-0 flex-col justify-center md:min-h-0"
        >
          <span className="text-xs text-tertiary">Presented by</span>
          <span className="flex items-center gap-1 text-base leading-6 font-semibold">
            <span className="truncate">{community.name}</span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-tertiary" />
          </span>
        </a>
        <SubscriptionToggle communityName={community.name} isSubscribed={community.isSubscribed} />
      </div>

      <p className="mt-3 text-sm leading-[1.3125rem] text-secondary">{community.description}</p>

      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={`${community.name} website`}
        className="mt-2 flex size-11 items-center text-tertiary hover:text-primary md:mt-3 md:size-4"
      >
        <Globe aria-hidden className="size-4" />
      </a>
    </section>
  );
}
