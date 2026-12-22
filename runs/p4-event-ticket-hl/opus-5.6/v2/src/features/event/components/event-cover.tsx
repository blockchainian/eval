import Image from 'next/image';

interface EventCoverProps {
  title: string;
  coverImageUrl: string;
  themeColor: string;
}

export function EventCover({ title, coverImageUrl, themeColor }: EventCoverProps) {
  return (
    <div
      className="relative aspect-square w-full self-start rounded-xl"
      style={{
        boxShadow: `0 12px 48px color-mix(in srgb, ${themeColor} 30%, transparent)`,
      }}
    >
      <Image
        src={coverImageUrl}
        alt={`${title} cover`}
        fill
        preload
        fetchPriority="high"
        sizes="(min-width: 1024px) 330px, (min-width: 768px) 280px, calc(100vw - 32px)"
        className="rounded-xl object-cover"
      />
    </div>
  );
}
