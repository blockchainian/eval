import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeButton } from '@/features/event-detail/components/subscribe-button';
import type { CommunityInfo } from '@/types/event';

export function PresentedBy({ community }: { community: CommunityInfo }) {
  return (
    <section
      aria-labelledby="presented-by-heading"
      className="flex flex-col gap-3 border-t border-hairline pt-4 md:border-t-0 md:pt-0"
    >
      <div className="flex items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={40}
          height={40}
          className="size-10 shrink-0 rounded-lg bg-control ring-1 ring-hairline"
        />
        <div className="min-w-0 flex-1">
          <p id="presented-by-heading" className="text-xs text-ink-secondary">
            Presented by
          </p>
          <a
            href={community.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group relative after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-[''] md:after:hidden inline-flex max-w-full items-center gap-0.5 text-[15px] font-semibold text-ink outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ink/30"
          >
            <span className="truncate">{community.name}</span>
            <ChevronRight
              aria-hidden
              className="size-4 text-ink-tertiary transition-transform group-hover:translate-x-0.5"
            />
          </a>
        </div>
        <SubscribeButton communityName={community.name} isSubscribed={community.isSubscribed} />
      </div>
      <p className="text-sm leading-relaxed text-ink-secondary">{community.description}</p>
      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${community.name} website`}
        className="-ml-2.5 inline-flex size-11 items-center justify-center rounded-full text-ink-secondary transition-colors outline-none hover:bg-ink/5 hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/30 md:-ml-2 md:size-8"
      >
        <Globe aria-hidden className="size-4" />
      </a>
    </section>
  );
}
