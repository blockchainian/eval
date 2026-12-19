import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeToggle } from '@/features/community/subscribe-toggle';
import type { CommunityInfo } from '@/types/event';

interface CommunityPanelProps {
  community: CommunityInfo;
}

export function CommunityPanel({ community }: CommunityPanelProps) {
  return (
    <section aria-label={`Presented by ${community.name}`} className="flex flex-col">
      <div className="flex items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={32}
          height={32}
          className="size-8 rounded-md"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] leading-4 text-[var(--text-secondary)]">Presented by</p>
          <a
            href={community.websiteUrl}
            target="_blank"
            rel="noreferrer"
            className="group -my-2.5 inline-flex items-center gap-1 py-2.5 text-base leading-6 font-medium text-[var(--text-primary)] md:my-0 md:py-0"
          >
            {community.name}
            <ChevronRight
              className="size-3.5 text-[var(--text-tertiary)] transition-colors group-hover:text-[var(--text-primary)]"
              aria-hidden
            />
          </a>
        </div>
        <SubscribeToggle communityName={community.name} isSubscribed={community.isSubscribed} />
      </div>

      <p className="mt-3 text-sm leading-[21px] text-[var(--text-secondary)]">
        {community.description}
      </p>

      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={`${community.name} website`}
        className="mt-1.5 -ml-3 inline-flex size-11 items-center justify-center rounded-full text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-primary)] md:mt-[5px] md:-ml-1 md:size-6"
      >
        <Globe className="size-4" aria-hidden />
      </a>
    </section>
  );
}
