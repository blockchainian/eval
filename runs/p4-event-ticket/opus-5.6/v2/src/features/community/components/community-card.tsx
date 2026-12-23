import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeButton } from '@/features/community/components/subscribe-button';
import type { CommunityInfo } from '@/types/event';

export function CommunityCard({ community }: { community: CommunityInfo }) {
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
          <p className="text-xs text-secondary">Presented by</p>
          <a
            href={community.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex max-w-full items-center gap-0.5 self-start text-sm font-semibold max-md:-mb-3 max-md:min-h-11 max-md:-mt-3"
          >
            <span className="truncate">{community.name}</span>
            <ChevronRight
              className="size-4 shrink-0 text-tertiary transition-colors group-hover:text-primary"
              aria-hidden="true"
            />
          </a>
        </div>

        <SubscribeButton communityName={community.name} isSubscribed={community.isSubscribed} />
      </div>

      <p className="mt-3 text-sm leading-relaxed text-secondary">{community.description}</p>

      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${community.name} website`}
        className="mt-1 -ml-2 inline-flex size-9 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-control hover:text-primary max-md:-ml-3 max-md:size-11"
      >
        <Globe className="size-4" aria-hidden="true" />
      </a>
    </section>
  );
}
