import Image from 'next/image';

interface EventCoverProps {
  title: string;
  coverImageUrl: string;
  themeColor: string;
}

export function EventCover({ title, coverImageUrl, themeColor }: EventCoverProps) {
  return (
    <div className="relative isolate mx-auto aspect-square w-full max-w-[400px] self-start md:max-w-none">
      <div
        aria-hidden="true"
        className="absolute -inset-4 -z-10 opacity-35 blur-2xl"
        style={{ background: `radial-gradient(closest-side, ${themeColor} 55%, transparent)` }}
      />

      <Image
        src={coverImageUrl}
        alt={`${title} cover`}
        fill
        loading="eager"
        fetchPriority="high"
        sizes="(min-width: 1024px) 330px, (min-width: 768px) 260px, min(100vw, 400px)"
        className="rounded-2xl border border-subtle object-cover"
      />
    </div>
  );
}
