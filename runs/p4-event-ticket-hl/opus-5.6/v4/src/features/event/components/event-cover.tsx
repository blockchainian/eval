import Image from 'next/image';

interface EventCoverProps {
  title: string;
  imageUrl: string;
  themeColor: string;
}

export function EventCover({ title, imageUrl, themeColor }: EventCoverProps) {
  return (
    <div
      className="relative aspect-square w-full overflow-hidden rounded-xl md:col-start-1 md:row-start-1"
      style={{ boxShadow: `0 14px 50px color-mix(in srgb, ${themeColor} 32%, transparent)` }}
    >
      <Image
        src={imageUrl}
        alt={`${title} cover`}
        fill
        preload
        fetchPriority="high"
        sizes="(min-width: 1024px) 330px, (min-width: 768px) 280px, calc(100vw - 32px)"
        className="object-cover"
      />
    </div>
  );
}
