import Image from 'next/image';
import type { EventDetail } from '@/types/event';

interface EventCoverProps {
  event: Pick<EventDetail, 'title' | 'coverImageUrl' | 'themeColor'>;
}

export function EventCover({ event }: EventCoverProps) {
  return (
    <Image
      src={event.coverImageUrl}
      alt={`${event.title} cover`}
      width={330}
      height={330}
      sizes="(min-width: 768px) 330px, 100vw"
      preload
      fetchPriority="high"
      className="block aspect-square h-auto w-full rounded-xl object-cover"
      // A shadow paints the glow without adding scrollable overflow.
      style={{
        boxShadow: `0 14px 50px color-mix(in srgb, ${event.themeColor} 32%, transparent)`,
      }}
    />
  );
}
