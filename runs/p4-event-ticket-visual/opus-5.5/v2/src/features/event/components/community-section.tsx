import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeToggle } from '@/features/event/components/subscribe-toggle';
import type { CommunityInfo } from '@/types/event';

export function CommunitySection({ community }: { community: CommunityInfo }) {
  return (
    <section aria-label="Presented by" className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={32}
          height={32}
          className="size-8 shrink-0 rounded-lg"
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-xs leading-4 text-ink-secondary">Presented by</span>
          <a
            href={`#${community.slug}`}
            className="flex min-h-11 items-center gap-0.5 self-start text-[15.5px] leading-6 font-medium text-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ink/25 md:min-h-6"
          >
            <span className="truncate">{community.name}</span>
            <ChevronRight aria-hidden className="size-3.5 shrink-0 text-ink-tertiary" strokeWidth={2.25} />
          </a>
        </div>
        <SubscribeToggle communityName={community.name} isSubscribed={community.isSubscribed} />
      </div>

      <p className="text-[13.5px] leading-[21px] text-ink-secondary">{community.description}</p>

      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={`${community.name} website`}
        className="-m-3 flex size-11 items-center justify-center self-start rounded-lg text-ink-tertiary outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/25 md:-m-2 md:size-9"
      >
        <Globe aria-hidden className="size-4" strokeWidth={1.75} />
      </a>
    </section>
  );
}
