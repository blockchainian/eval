import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscriptionToggle } from '@/features/community/components/subscription-toggle';
import type { CommunityInfo } from '@/types/event';

interface CommunityPresenterProps {
  community: CommunityInfo;
}

export function CommunityPresenter({ community }: CommunityPresenterProps) {
  return (
    <section aria-label={`Presented by ${community.name}`}>
      <div className="flex items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={32}
          height={32}
          className="size-8 shrink-0 rounded-md"
        />

        <div className="min-w-0 flex-1">
          <p className="text-[13px] leading-4 tracking-normal text-secondary">Presented by</p>
          <a
            href={community.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-11 w-fit max-w-full items-center rounded-sm text-base font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-6"
          >
            <span className="truncate">{community.name}</span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-icon-tertiary" />
          </a>
        </div>

        <SubscriptionToggle
          communityName={community.name}
          isSubscribed={community.isSubscribed}
        />
      </div>

      <p className="mt-[11.5px] text-sm leading-[21px] tracking-[-0.017em] text-secondary">
        {community.description}
      </p>

      {/* The mobile touch target extends past the icon, so pull it back to the text edge. */}
      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${community.name} website`}
        className="-ml-3.5 flex size-11 items-center justify-center rounded-sm text-icon-tertiary outline-none hover:text-secondary focus-visible:ring-2 focus-visible:ring-primary md:mt-[9.5px] md:ml-0 md:size-4"
      >
        <Globe aria-hidden className="size-4" />
      </a>
    </section>
  );
}
