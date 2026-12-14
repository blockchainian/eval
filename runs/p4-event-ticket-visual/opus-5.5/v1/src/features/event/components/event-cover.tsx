import Image from 'next/image';

interface EventCoverProps {
  title: string;
  coverImageUrl: string;
  themeColor: string;
  className?: string;
}

export function EventCover({ title, coverImageUrl, themeColor, className }: EventCoverProps) {
  return (
    <div className={className}>
      <div
        className="relative aspect-square w-full overflow-hidden rounded-xl"
        style={{
          boxShadow: `0 12px 56px -6px color-mix(in srgb, ${themeColor} 38%, transparent)`,
        }}
      >
        <Image
          src={coverImageUrl}
          alt={title}
          fill
          preload
          loading="eager"
          fetchPriority="high"
          sizes="(min-width: 960px) 330px, (min-width: 768px) 36vw, calc(100vw - 2rem)"
          className="object-cover"
        />
      </div>
    </div>
  );
}
