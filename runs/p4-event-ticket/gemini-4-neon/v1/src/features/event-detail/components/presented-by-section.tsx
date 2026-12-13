import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import { SubscribeButton } from '@/features/event-detail/components/subscribe-button';
import type { CommunityInfo } from '@/types/event';

interface PresentedBySectionProps {
  community: CommunityInfo;
}

export function PresentedBySection({ community }: PresentedBySectionProps) {
  return (
    <section
      id="presented-by"
      aria-labelledby="presented-by-heading"
      className="space-y-3"
    >
      <div className="flex items-center justify-between gap-3">
        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex min-w-0 items-center gap-3 rounded-xl focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none"
        >
          <div className="relative size-10 shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-[rgba(19,21,23,0.08)]">
            <Image
              src={community.logoUrl}
              alt={community.name}
              width={40}
              height={40}
              className="size-full object-cover"
            />
          </div>

          <div className="min-w-0">
            <p
              id="presented-by-heading"
              className="text-[11.5px] font-medium text-[#878c94]"
            >
              Presented by
            </p>
            <p className="inline-flex max-w-full items-center gap-0.5 text-[14.5px] leading-snug font-semibold text-[#131517] transition-colors group-hover:text-[#3d4248]">
              <span className="truncate">{community.name}</span>
              <ChevronRight
                className="size-3.5 shrink-0 text-[#878c94] transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={2}
              />
            </p>
          </div>
        </a>

        <SubscribeButton
          communityName={community.name}
          initialSubscribed={community.isSubscribed}
        />
      </div>

      <p className="text-[13.5px] leading-[1.55] text-[#5c6168]">
        {community.description}
      </p>

      <div>
        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Visit ${community.name} website`}
          className="inline-flex size-11 items-center justify-center rounded-lg text-[#878c94] transition-colors hover:bg-[rgba(19,21,23,0.06)] hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none md:size-8 md:-ml-1.5"
        >
          <Globe className="size-4" strokeWidth={1.85} />
        </a>
      </div>
    </section>
  );
}
