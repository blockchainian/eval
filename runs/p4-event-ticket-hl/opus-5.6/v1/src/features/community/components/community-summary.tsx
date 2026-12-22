import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscriptionToggle } from '@/features/community/components/subscription-toggle';
import type { CommunityInfo } from '@/types/event';

interface CommunitySummaryProps {
  eventSlug: string;
  community: CommunityInfo;
}

export function CommunitySummary({ eventSlug, community }: CommunitySummaryProps) {
  return (
    <section aria-label="Presented by">
      <div className="flex flex-wrap items-center gap-3">
        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg outline-offset-2 lg:min-h-9"
        >
          <Image
            src={community.logoUrl}
            alt=""
            width={32}
            height={32}
            className="size-8 shrink-0 rounded-lg"
          />
          <span className="min-w-0">
            <span className="block text-[13px]/[18px] text-secondary">Presented by </span>
            <span className="flex items-center gap-1 text-base/[22px] font-medium">
              <span className="truncate">{community.name}</span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-tertiary" />
            </span>
          </span>
        </a>

        <SubscriptionToggle
          eventSlug={eventSlug}
          communityName={community.name}
          isSubscribed={community.isSubscribed}
        />
      </div>

      <p className="mt-3 text-sm/[21px] text-secondary">{community.description}</p>

      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={`${community.name} website`}
        className="-ml-3.5 flex size-11 items-center justify-center rounded-lg text-tertiary hover:text-primary lg:-ml-1 lg:mt-1.5 lg:-mb-0.5 lg:size-6"
      >
        <Globe aria-hidden className="size-4" />
      </a>
    </section>
  );
}
