import { ChevronRight } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

export function FeaturedBadge({ featuredIn }: { featuredIn: EventDetail['featuredIn'] }) {
  return (
    <a
      href={featuredIn.href}
      className="group inline-flex rounded-full outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/70 max-md:-my-2 max-md:py-2"
    >
      <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-hairline bg-control pr-2 pl-1.5 text-sm text-ink-secondary transition-colors group-hover:bg-neutral-200 group-active:bg-neutral-300">
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={17}
          height={17}
          className="size-[17px] rounded-full"
        />
        <span>
          {featuredIn.label} <span className="font-medium text-ink">{featuredIn.region}</span>
        </span>
        <ChevronRight aria-hidden className="size-3.5" />
      </span>
    </a>
  );
}
