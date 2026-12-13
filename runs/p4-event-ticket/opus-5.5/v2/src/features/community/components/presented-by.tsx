import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeToggle } from '@/features/community/components/subscribe-toggle';
import type { CommunityInfo } from '@/types/event';

export function PresentedBy({ community }: { community: CommunityInfo }) {
  return (
    <section aria-labelledby="presented-by-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={40}
          height={40}
          className="size-10 shrink-0 rounded-lg object-cover ring-1 ring-black/5"
        />
        <SubscribeToggle communityName={community.name} isSubscribed={community.isSubscribed} />
      </div>

      <div className="min-w-0">
        <p id="presented-by-heading" className="text-xs text-ink-secondary">
          Presented by
        </p>
        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group inline-flex max-w-full items-center gap-0.5 font-semibold text-ink transition-colors hover:text-neutral-700 max-md:min-h-11"
        >
          <span className="truncate">{community.name}</span>
          <ChevronRight
            className="size-4 shrink-0 text-ink-secondary transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden
          />
        </a>
      </div>

      <p className="text-sm leading-relaxed text-ink-secondary">{community.description}</p>

      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${community.name} website`}
        className="-ml-2.5 inline-flex size-11 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-control hover:text-ink md:size-9"
      >
        <Globe className="size-[18px]" aria-hidden />
      </a>
    </section>
  );
}
