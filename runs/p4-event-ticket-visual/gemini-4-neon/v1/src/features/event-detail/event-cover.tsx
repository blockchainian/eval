import Image from 'next/image';

interface EventCoverProps {
  coverImageUrl: string;
  title: string;
  themeColor: string;
}

export function EventCover({
  coverImageUrl,
  title,
  themeColor,
}: EventCoverProps) {
  return (
    <div className="relative mx-auto w-full max-w-[360px] md:mx-0 md:max-w-none">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 -z-10 rounded-[28px] opacity-20 blur-2xl"
        style={{ backgroundColor: themeColor }}
      />

      <div className="relative aspect-square w-full overflow-hidden rounded-[16px] shadow-[0_10px_30px_rgba(217,19,45,0.16)] ring-1 ring-black/[0.06]">
        <Image
          src={coverImageUrl}
          alt={title}
          fill
          priority
          sizes="(min-width: 1024px) 330px, (min-width: 768px) 300px, min(360px, calc(100vw - 2rem))"
          className="object-cover"
        />
      </div>
    </div>
  );
}
