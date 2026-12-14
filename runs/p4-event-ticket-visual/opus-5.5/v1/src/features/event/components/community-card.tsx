import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeButton } from '@/features/event/components/subscribe-button';
import type { CommunityInfo } from '@/types/event';

interface CommunityCardProps {
  eventSlug: string;
  community: CommunityInfo;
}

export function CommunityCard({ eventSlug, community }: CommunityCardProps) {
  return (
    <section aria-labelledby="community-heading" className="flex flex-col">
      <div className="flex items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={32}
          height={32}
          className="size-8 shrink-0 rounded-lg"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] leading-4 text-ink-tertiary">Presented by</p>
          <h2 id="community-heading" className="text-[15.5px] leading-6 font-medium text-ink">
            <a
              href={community.websiteUrl}
              className="inline-flex items-center gap-1 rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-neutral-900/20 max-md:min-h-11"
            >
              <span className="truncate">{community.name}</span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-tertiary" />
            </a>
          </h2>
        </div>
        <SubscribeButton
          slug={eventSlug}
          communityName={community.name}
          isSubscribed={community.isSubscribed}
        />
      </div>
      <p className="mt-3 text-[13.5px] leading-[21px] text-ink-secondary">{community.description}</p>
      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={`${community.name} website`}
        className="mt-2 -ml-[3px] flex size-[22px] items-center justify-center rounded-full text-ink-tertiary outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/20 max-md:-ml-3.5 max-md:size-11"
      >
        <Globe aria-hidden className="size-4" />
      </a>
    </section>
  );
}
