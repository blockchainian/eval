import Image from 'next/image';
import { cn } from '@/utils/cn';

interface EventCoverProps {
  title: string;
  coverImageUrl: string;
  themeColor: string;
  className?: string;
}

export function EventCover({ title, coverImageUrl, themeColor, className }: EventCoverProps) {
  return (
    <div
      className={cn('relative aspect-square w-full overflow-hidden rounded-xl', className)}
      style={{ boxShadow: `0 12px 56px -6px color-mix(in srgb, ${themeColor} 42%, transparent)` }}
    >
      <Image
        src={coverImageUrl}
        alt={`${title} cover`}
        fill
        preload
        sizes="(min-width: 1024px) 330px, (min-width: 768px) 280px, calc(100vw - 2rem)"
        className="object-cover"
      />
    </div>
  );
}
