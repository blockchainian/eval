import Image from 'next/image';
import { cn } from '@/utils/cn';

type EventCoverProps = {
  title: string;
  coverImageUrl: string;
  themeColor: string;
  className?: string;
};

export function EventCover({ title, coverImageUrl, themeColor, className }: EventCoverProps) {
  return (
    <div className={cn('relative isolate mx-auto w-full max-w-[400px] md:max-w-none', className)}>
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-6 -z-10 rounded-[48px] opacity-30 blur-3xl"
        style={{ background: `radial-gradient(closest-side, ${themeColor}, transparent)` }}
      />
      <div className="relative aspect-square overflow-hidden rounded-2xl border border-hairline bg-card">
        <Image
          src={coverImageUrl}
          alt={`${title} cover`}
          fill
          preload
          sizes="(min-width: 1024px) 330px, (min-width: 768px) 280px, min(400px, 100vw - 2rem)"
          className="object-cover"
        />
      </div>
    </div>
  );
}
