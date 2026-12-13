import Image from 'next/image';
import type { CSSProperties } from 'react';

interface EventCoverProps {
  src: string;
  title: string;
  themeColor: string;
  className?: string;
}

export function EventCover({ src, title, themeColor, className }: EventCoverProps) {
  return (
    <div className={className} style={{ '--event-glow': themeColor } as CSSProperties}>
      <div className="relative isolate">
        <div
          aria-hidden
          className="absolute -inset-4 -z-10 rounded-[2rem] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--event-glow)_22%,transparent),transparent)] opacity-90 blur-2xl md:-inset-6"
        />
        <Image
          src={src}
          alt={`${title} cover artwork`}
          width={658}
          height={658}
          preload
          fetchPriority="high"
          sizes="(min-width: 1024px) 330px, (min-width: 768px) 260px, calc(100vw - 2rem)"
          className="aspect-square w-full rounded-2xl bg-control object-cover ring-1 ring-hairline"
        />
      </div>
    </div>
  );
}
