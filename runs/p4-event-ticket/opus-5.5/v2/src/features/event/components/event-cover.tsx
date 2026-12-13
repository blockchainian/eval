import Image from 'next/image';

interface EventCoverProps {
  title: string;
  coverImageUrl: string;
  themeColor: string;
}

export function EventCover({ title, coverImageUrl, themeColor }: EventCoverProps) {
  return (
    <div className="relative isolate">
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-6 -z-10 opacity-45 blur-3xl"
        style={{
          background: `radial-gradient(closest-side, ${themeColor}, transparent)`,
        }}
      />
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-control ring-1 ring-hairline">
        <Image
          src={coverImageUrl}
          alt={`${title} cover`}
          fill
          preload
          loading="eager"
          fetchPriority="high"
          sizes="(min-width: 1024px) 330px, (min-width: 768px) 260px, calc(100vw - 2rem)"
          className="object-cover"
        />
      </div>
    </div>
  );
}
