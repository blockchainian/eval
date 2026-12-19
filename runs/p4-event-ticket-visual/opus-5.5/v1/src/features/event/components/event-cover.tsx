import Image from 'next/image';
import type { CSSProperties } from 'react';

export interface EventCoverProps {
  src: string;
  title: string;
  themeColor: string;
}

export function EventCover({ src, title, themeColor }: EventCoverProps) {
  return (
    <div
      style={{ '--event-theme': themeColor } as CSSProperties}
      className="relative aspect-square w-full overflow-hidden rounded-xl bg-[var(--event-theme)] shadow-[0_16px_56px_-12px_color-mix(in_srgb,var(--event-theme)_55%,transparent)]"
    >
      <Image
        src={src}
        alt={`${title} cover`}
        fill
        preload
        sizes="(min-width: 1024px) 330px, (min-width: 768px) 280px, calc(100vw - 2rem)"
        className="object-cover"
      />
    </div>
  );
}
