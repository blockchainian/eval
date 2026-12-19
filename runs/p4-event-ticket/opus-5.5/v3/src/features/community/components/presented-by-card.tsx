import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeToggle } from '@/features/community/components/subscribe-toggle';
import type { CommunityInfo } from '@/types/event';
import { cn } from '@/utils/cn';

type PresentedByCardProps = {
  community: CommunityInfo;
  className?: string;
};

export function PresentedByCard({ community, className }: PresentedByCardProps) {
  return (
    <section aria-labelledby="presented-by-name" className={cn('flex flex-col gap-3', className)}>
      <div className="flex items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={44}
          height={44}
          className="size-11 shrink-0 rounded-lg object-cover ring-1 ring-hairline"
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="text-xs font-medium text-ink-secondary">Presented by</p>
          <a
            id="presented-by-name"
            href={community.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex min-w-0 items-center gap-0.5 text-[15px] font-semibold text-ink max-md:min-h-11"
          >
            <span className="truncate">{community.name}</span>
            <ChevronRight
              aria-hidden
              className="size-4 shrink-0 text-ink-secondary transition-transform group-hover:translate-x-0.5"
            />
          </a>
        </div>
        <SubscribeToggle
          isSubscribed={community.isSubscribed}
          communityName={community.name}
        />
      </div>
      <p className="text-sm leading-relaxed text-ink-secondary">{community.description}</p>
      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Visit ${community.name} website`}
        className="inline-flex size-8 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-control hover:text-ink max-md:size-11"
      >
        <Globe aria-hidden className="size-[18px]" />
      </a>
    </section>
  );
}
