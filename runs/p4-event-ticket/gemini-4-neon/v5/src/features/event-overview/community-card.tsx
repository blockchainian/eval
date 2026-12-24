import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeToggleButton } from '@/features/event-overview/subscribe-toggle-button';
import type { CommunityInfo } from '@/types/event';

interface CommunityCardProps {
  slug: string;
  community: CommunityInfo;
}

export function CommunityCard({ slug, community }: CommunityCardProps) {
  return (
    <section aria-labelledby="presented-by-heading">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Image
            src={community.logoUrl}
            alt={community.name}
            width={40}
            height={40}
            className="size-10 shrink-0 rounded-xl border border-[var(--border-subtle)] object-cover"
          />

          <div className="min-w-0">
            <p
              id="presented-by-heading"
              className="text-xs font-medium text-[var(--text-secondary)]"
            >
              Presented by
            </p>
            <a
              href={community.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-center gap-0.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 motion-reduce:transition-none"
            >
              <span className="truncate">{community.name}</span>
              <ChevronRight
                className="size-3.5 shrink-0 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
            </a>
          </div>
        </div>

        <SubscribeToggleButton
          slug={slug}
          communityName={community.name}
          initialSubscribed={community.isSubscribed}
        />
      </div>

      <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
        {community.description}
      </p>

      <div className="mt-2">
        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Visit ${community.name} website`}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 motion-reduce:transition-none md:min-h-8 md:min-w-8"
        >
          <Globe className="size-4" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
