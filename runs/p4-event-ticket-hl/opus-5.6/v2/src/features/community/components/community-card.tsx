import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { CommunitySubscriptionToggle } from '@/features/community/components/community-subscription-toggle';
import type { CommunityInfo } from '@/types/event';

interface CommunityCardProps {
  eventSlug: string;
  community: CommunityInfo;
}

export function CommunityCard({ eventSlug, community }: CommunityCardProps) {
  return (
    <section aria-label="Presented by">
      <div className="flex items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={32}
          height={32}
          className="size-8 rounded-lg"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] leading-[17px] text-secondary">Presented by</p>
          <a
            href={community.websiteUrl}
            target="_blank"
            rel="noreferrer"
            className="flex w-fit max-w-full items-center rounded leading-[22px] font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/70 max-md:-my-2.5 max-md:min-h-11"
          >
            <span className="truncate">{community.name}</span>
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-tertiary" />
          </a>
        </div>
        <CommunitySubscriptionToggle
          eventSlug={eventSlug}
          communityName={community.name}
          isSubscribed={community.isSubscribed}
        />
      </div>

      <p className="mt-3 text-sm leading-[21px] tracking-[-0.018em] text-secondary">{community.description}</p>

      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={`${community.name} website`}
        className="mt-2.5 flex size-4 items-center justify-center rounded text-tertiary outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/70 max-md:mt-2 max-md:-ml-3.5 max-md:size-11"
      >
        <Globe aria-hidden="true" className="size-4" />
      </a>
    </section>
  );
}
