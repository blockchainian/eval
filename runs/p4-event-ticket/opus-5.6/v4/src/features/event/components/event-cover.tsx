import Image from 'next/image';

interface EventCoverProps {
  title: string;
  coverImageUrl: string;
  themeColor: string;
}

export function EventCover({ title, coverImageUrl, themeColor }: EventCoverProps) {
  return (
    <Image
      src={coverImageUrl}
      alt={`${title} cover`}
      width={658}
      height={658}
      sizes="(min-width: 976px) 330px, (min-width: 768px) 35vw, calc(100vw - 32px)"
      preload
      className="aspect-square h-auto w-full self-start rounded-xl object-cover"
      // A shadow, unlike a blurred element, never adds scrollable overflow.
      style={{
        boxShadow: `0 16px 50px color-mix(in srgb, ${themeColor} 30%, transparent)`,
      }}
    />
  );
}
