import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeToggle } from '@/features/event-detail/subscribe-toggle';
import type { CommunityInfo } from '@/types/event';

interface CommunitySectionProps {
  community: CommunityInfo;
}

export function CommunitySection({ community }: CommunitySectionProps) {
  return (
    <section aria-label={`Presented by ${community.name}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Image
            src={community.logoUrl}
            alt={community.name}
            width={36}
            height={36}
            className="size-9 shrink-0 rounded-lg object-cover"
          />

          <div className="min-w-0">
            <p className="text-[11.5px] text-[#5c6168]">Presented by</p>
            <a
              href={community.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-center gap-0.5 text-[14px] font-semibold text-[#131517] hover:underline"
            >
              <span className="truncate">{community.name}</span>
              <ChevronRight
                className="size-[13px] shrink-0 text-[#5c6168]"
                aria-hidden="true"
              />
            </a>
          </div>
        </div>

        <SubscribeToggle
          communityName={community.name}
          initialSubscribed={community.isSubscribed}
        />
      </div>

      <p className="mt-2.5 text-[13px] leading-[1.5] text-[#5c6168]">
        {community.description}
      </p>

      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Visit ${community.name} website`}
        className="mt-2 inline-flex size-11 items-center justify-center rounded-md text-[#5c6168] transition-colors hover:bg-black/[0.05] hover:text-[#131517] md:size-7"
      >
        <Globe className="size-[15px]" aria-hidden="true" />
      </a>
    </section>
  );
}
