import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeButton } from '@/features/community/components/subscribe-button';
import type { CommunityInfo } from '@/types/event';

export function PresentedBy({ community }: { community: CommunityInfo }) {
  return (
    <section aria-label="Presented by">
      <div className="flex items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={40}
          height={40}
          className="size-10 shrink-0 rounded-lg"
        />

        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-secondary">Presented by</p>
          <a
            href={community.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-fit max-w-full items-center gap-0.5 rounded-sm font-medium text-ink transition-colors outline-none hover:text-ink-secondary focus-visible:ring-2 focus-visible:ring-neutral-900/70 max-md:-my-2.5 max-md:py-2.5"
          >
            <span className="truncate">{community.name}</span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-secondary" />
          </a>
        </div>

        <SubscribeButton
          communityName={community.name}
          isSubscribed={community.isSubscribed}
        />
      </div>

      <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{community.description}</p>

      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Visit ${community.name} website`}
        className="mt-1 -ml-2 grid size-8 place-items-center rounded-lg text-ink-secondary transition-colors outline-none hover:bg-control hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/70 max-md:-ml-3.5 max-md:size-11"
      >
        <Globe aria-hidden className="size-4" />
      </a>
    </section>
  );
}
