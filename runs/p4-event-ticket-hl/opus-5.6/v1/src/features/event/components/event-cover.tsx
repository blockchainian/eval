import Image from 'next/image';

interface EventCoverProps {
  eventTitle: string;
  coverImageUrl: string;
  themeColor: string;
}

export function EventCover({ eventTitle, coverImageUrl, themeColor }: EventCoverProps) {
  return (
    <div
      className="relative aspect-square w-full rounded-xl"
      style={{
        backgroundColor: themeColor,
        boxShadow: `0 12px 56px color-mix(in srgb, ${themeColor} 34%, transparent)`,
      }}
    >
      <Image
        src={coverImageUrl}
        alt={`${eventTitle} cover`}
        fill
        preload
        fetchPriority="high"
        sizes="(min-width: 976px) 330px, (min-width: 768px) 34vw, calc(100vw - 32px)"
        className="rounded-xl object-cover"
      />
    </div>
  );
}
