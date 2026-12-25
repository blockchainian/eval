import Image from 'next/image';

interface EventCoverProps {
  title: string;
  coverImageUrl: string;
  themeColor: string;
}

export function EventCover({ title, coverImageUrl, themeColor }: EventCoverProps) {
  return (
    <div className="relative isolate mx-auto aspect-square w-full max-w-80 md:max-w-none">
      <div
        aria-hidden
        className="absolute inset-0 -z-10 translate-y-3 opacity-45 blur-2xl"
        style={{ backgroundImage: `radial-gradient(circle, ${themeColor} 35%, transparent 75%)` }}
      />
      <Image
        src={coverImageUrl}
        alt={`${title} cover`}
        fill
        preload
        fetchPriority="high"
        sizes="(min-width: 1024px) 330px, (min-width: 768px) 260px, 320px"
        className="rounded-2xl object-cover"
      />
    </div>
  );
}
