import { ChevronRight } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

interface EventHeadlineProps {
  title: string;
  featuredIn: EventDetail['featuredIn'];
}

export function EventHeadline({ title, featuredIn }: EventHeadlineProps) {
  return (
    <div>
      <a
        id={featuredIn.href.replace('#', '')}
        href={featuredIn.href}
        className="flex h-[27px] w-fit items-center rounded-lg bg-[#edeff1] pr-1.5 pl-[5px] text-sm text-[var(--text-tertiary)] transition-colors hover:bg-[#e4e6e9] motion-reduce:transition-none max-md:h-11 max-md:px-3"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={18}
          height={18}
          className="mr-2 rounded-[4px]"
        />
        <span>
          {featuredIn.label}{' '}
          <span className="font-medium text-[var(--text-primary)]">{featuredIn.region}</span>
        </span>
        <ChevronRight aria-hidden="true" className="ml-0.5 size-4" />
      </a>

      <h1 className="mt-2.5 text-[34px] leading-[1.15] font-semibold tracking-[-0.044em] [overflow-wrap:anywhere] sm:text-[40px] lg:text-5xl">
        {title}
      </h1>
    </div>
  );
}
