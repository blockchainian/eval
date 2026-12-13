import Image from 'next/image';
import type { EventDetail } from '@/types/event';

export function EventCover({ title, coverImageUrl, themeColor }: Pick<EventDetail, 'title' | 'coverImageUrl' | 'themeColor'>) {
  return (
    <div className="event-cover" style={{ '--cover-theme': themeColor } as React.CSSProperties}>
      <Image
        src={coverImageUrl}
        alt={`${title} event artwork`}
        width={658}
        height={658}
        preload
        sizes="(min-width: 1024px) 328px, (min-width: 768px) 280px, (min-width: 600px) 552px, calc(100vw - 40px)"
      />
    </div>
  );
}
