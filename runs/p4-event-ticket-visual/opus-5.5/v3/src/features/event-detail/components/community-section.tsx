import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeToggle } from '@/features/event-detail/components/subscribe-toggle';
import type { CommunityInfo } from '@/types/event';

export function CommunitySection({ community }: { community: CommunityInfo }) {
  return (
    <section aria-label="Presented by" className="flex flex-col">
      <div className="flex items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={32}
          height={32}
          className="size-8 shrink-0 rounded-lg ring-1 ring-black/5"
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-[13px] leading-4 text-ink-tertiary">Presented by</span>
          <a
            href={`/${community.slug}`}
            className="tap-target inline-flex items-center gap-1 self-start rounded text-base leading-6 font-medium tracking-[-0.01em] text-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-neutral-900/20"
          >
            {community.name}
            <ChevronRight className="size-4 text-ink-tertiary" aria-hidden />
          </a>
        </div>
        <SubscribeToggle communityName={community.name} isSubscribed={community.isSubscribed} />
      </div>
      <p className="mt-3 text-sm leading-[21px] tracking-[-0.01em] text-ink-secondary">{community.description}</p>
      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${community.name} website`}
        className="tap-target mt-2 inline-flex size-5 items-center justify-center self-start rounded-full text-ink-tertiary outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/20"
      >
        <Globe className="size-4" aria-hidden />
      </a>
    </section>
  );
}
