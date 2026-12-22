import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { SubscriptionToggle } from '@/features/community/subscription-toggle';
import type { CommunityInfo } from '@/types/event';
import { cn } from '@/utils/cn';

interface PresentedBySectionProps {
  eventSlug: string;
  community: CommunityInfo;
}

export function PresentedBySection({ eventSlug, community }: PresentedBySectionProps) {
  return (
    <section
      aria-labelledby="presented-by-name"
      className="max-md:border-t max-md:border-hairline max-md:pt-5"
    >
      <div className="flex items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={36}
          height={36}
          className="size-9 rounded-lg"
        />

        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-muted">Presented by</p>
          <h2 id="presented-by-name" className="flex items-center gap-0.5 font-medium">
            <span className="truncate">{community.name}</span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-faint" />
          </h2>
        </div>

        <SubscriptionToggle
          eventSlug={eventSlug}
          communityName={community.name}
          isSubscribed={community.isSubscribed}
        />
      </div>

      <p className="mt-3 text-sm leading-relaxed text-ink-muted">{community.description}</p>

      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${community.name} website`}
        className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'mt-1 -ml-2.5')}
      >
        <Globe aria-hidden className="size-4" />
      </a>
    </section>
  );
}
