import Image from 'next/image';
import type { CSSProperties } from 'react';

interface EventCoverProps {
  title: string;
  coverImageUrl: string;
  themeColor: string;
}

export function EventCover({ title, coverImageUrl, themeColor }: EventCoverProps) {
  return (
    <div className="relative isolate" style={{ '--event-theme': themeColor } as CSSProperties}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 -z-10 rounded-[48px] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--event-theme)_32%,transparent),transparent)] opacity-80 blur-2xl"
      />
      <div className="relative aspect-square overflow-hidden rounded-2xl border border-line bg-card">
        <Image
          src={coverImageUrl}
          alt={`${title} cover`}
          fill
          preload
          fetchPriority="high"
          sizes="(min-width: 1024px) 330px, (min-width: 768px) 300px, calc(100vw - 2rem)"
          className="object-cover"
        />
      </div>
    </div>
  );
}
