import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { CommunitySubscribeButton } from '@/features/community/components/community-subscribe-button';
import type { CommunityInfo } from '@/types/event';

export function CommunityProfile({ community }: { community: CommunityInfo }) {
  return (
    <section className="tracking-tight">
      <div className="flex min-h-10 items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={32}
          height={32}
          className="size-8 shrink-0 rounded-lg"
        />

        <div className="flex min-w-0 flex-1 flex-col items-start gap-px md:-mt-[5px]">
          <p className="text-xs/[18px] text-secondary">Presented by</p>
          <h2 className="text-base/5 font-medium text-primary">
            <a
              href={community.websiteUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center max-md:-my-3 max-md:py-3"
            >
              {community.name}
              <ChevronRight aria-hidden size={18} className="text-icon-muted" />
            </a>
          </h2>
        </div>

        <CommunitySubscribeButton
          communityName={community.name}
          isSubscribed={community.isSubscribed}
        />
      </div>

      <p className="mt-3 text-sm/[21px] tracking-[-0.018em] text-secondary">{community.description}</p>

      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={`${community.name} website`}
        className="mt-2.5 flex size-11 items-center justify-center text-icon-muted transition-colors hover:text-primary max-md:-ml-3.5 max-md:mt-0 md:size-4"
      >
        <Globe aria-hidden size={16} />
      </a>
    </section>
  );
}
