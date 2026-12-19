import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeToggle } from '@/features/community/components/subscribe-toggle';
import type { CommunityInfo } from '@/types/event';

type PresentedByProps = Pick<
  CommunityInfo,
  'name' | 'logoUrl' | 'description' | 'websiteUrl' | 'isSubscribed'
>;

export function PresentedBy({ name, logoUrl, description, websiteUrl, isSubscribed }: PresentedByProps) {
  return (
    <section aria-label={`Presented by ${name}`} className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Image
          src={logoUrl}
          alt=""
          width={40}
          height={40}
          className="size-10 shrink-0 rounded-lg border border-line object-cover"
        />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-xs text-fg-secondary">Presented by</p>
          <p className="font-semibold text-fg">
            {name}
            <ChevronRight className="ml-0.5 inline size-4 align-[-3px] text-fg-secondary" aria-hidden="true" />
          </p>
        </div>
        <SubscribeToggle isSubscribed={isSubscribed} />
      </div>
      <p className="text-sm leading-relaxed text-fg-secondary">{description}</p>
      <a
        href={websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${name} website`}
        className="-ml-1.5 flex size-8 items-center justify-center rounded-lg text-fg-secondary transition-colors hover:bg-control hover:text-fg max-md:size-11"
      >
        <Globe className="size-4" aria-hidden="true" />
      </a>
    </section>
  );
}
