import Image from 'next/image';

interface EventCoverProps {
  src: string;
  title: string;
  themeColor: string;
}

export function EventCover({ src, title, themeColor }: EventCoverProps) {
  return (
    <div
      className="relative aspect-square w-full overflow-hidden rounded-2xl"
      style={{ boxShadow: `0 12px 48px -6px ${themeColor}59` }}
    >
      <Image
        src={src}
        alt={`${title} cover`}
        fill
        priority
        sizes="(min-width: 1024px) 330px, (min-width: 768px) 280px, 100vw"
        className="object-cover"
      />
    </div>
  );
}
