import Image from 'next/image';

interface EventCoverProps {
  coverImageUrl: string;
  themeColor: string;
  title: string;
}

export function EventCover({ coverImageUrl, themeColor, title }: EventCoverProps) {
  return (
    <div className="relative isolate">
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-4 -z-10 rounded-full opacity-30 blur-2xl"
        style={{
          backgroundImage: `radial-gradient(closest-side, ${themeColor}, transparent)`,
        }}
      />
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-line bg-card">
        <Image
          src={coverImageUrl}
          alt={`Cover image for ${title}`}
          fill
          loading="eager"
          fetchPriority="high"
          sizes="(min-width: 1024px) 330px, (min-width: 768px) 260px, calc(100vw - 2rem)"
          className="object-cover"
        />
      </div>
    </div>
  );
}
