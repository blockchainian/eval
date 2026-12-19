import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeToggle } from '@/features/event-detail/components/subscribe-toggle';
import type { CommunityInfo } from '@/types/event';

interface PresentedByCardProps {
  community: CommunityInfo;
}

export function PresentedByCard({ community }: PresentedByCardProps) {
  return (
    <section
      aria-label="Presented by"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex min-w-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 rounded-lg"
        >
          <div className="relative size-10 shrink-0 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
            <Image
              src={community.logoUrl}
              alt={community.name}
              width={40}
              height={40}
              className="size-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Presented by
            </p>
            <div className="flex items-center gap-1">
              <span className="truncate text-sm font-semibold text-[var(--text-primary)] group-hover:underline">
                {community.name}
              </span>
              <ChevronRight
                className="size-3.5 shrink-0 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </div>
          </div>
        </a>

        <SubscribeToggle
          communityName={community.name}
          isSubscribed={community.isSubscribed}
        />
      </div>

      <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
        {community.description}
      </p>

      <div className="mt-3 flex items-center">
        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Visit ${community.name} website`}
          className="inline-flex size-11 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:size-8"
        >
          <Globe className="size-4" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
