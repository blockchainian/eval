import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeToggle } from '@/features/event/components/subscribe-toggle';
import type { CommunityInfo } from '@/types/event';

export function PresentedBySection({ community }: { community: CommunityInfo }) {
  return (
    <section aria-labelledby="presented-by-heading" className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={40}
          height={40}
          className="size-10 shrink-0 rounded-lg border border-line"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-secondary">Presented by</p>
          <h2
            id="presented-by-heading"
            className="flex items-center gap-0.5 text-sm font-semibold text-ink"
          >
            <span className="truncate">{community.name}</span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-tertiary" />
          </h2>
        </div>
        <SubscribeToggle isSubscribed={community.isSubscribed} communityName={community.name} />
      </div>

      <p className="text-sm leading-relaxed text-ink-secondary">{community.description}</p>

      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${community.name} website`}
        className="-ml-1.5 inline-flex size-8 items-center justify-center rounded-md text-ink-secondary transition-colors hover:bg-control hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/20 focus-visible:outline-none max-md:size-11"
      >
        <Globe aria-hidden className="size-4" />
      </a>
    </section>
  );
}
