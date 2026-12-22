import Image from 'next/image';
import type { EventDetail } from '@/types/event';

type EventCoverProps = Pick<EventDetail, 'title' | 'coverImageUrl' | 'themeColor'>;

export function EventCover({ title, coverImageUrl, themeColor }: EventCoverProps) {
  return (
    <div className="relative isolate mx-auto w-full max-w-80 md:col-start-1 md:row-start-1 md:max-w-none">
      <div
        aria-hidden
        data-testid="cover-glow"
        className="absolute -inset-x-[10%] -top-[8%] -bottom-[14%] -z-10 opacity-30 blur-2xl"
        style={{ background: `radial-gradient(closest-side, ${themeColor} 55%, transparent)` }}
      />

      <Image
        src={coverImageUrl}
        alt={`${title} cover`}
        width={658}
        height={658}
        sizes="(min-width: 1024px) 330px, (min-width: 768px) 270px, 320px"
        preload
        fetchPriority="high"
        className="aspect-square w-full rounded-2xl object-cover"
      />
    </div>
  );
}
