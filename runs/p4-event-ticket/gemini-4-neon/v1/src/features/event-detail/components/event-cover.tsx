import Image from 'next/image';

interface EventCoverProps {
  title: string;
  coverImageUrl: string;
  themeColor: string;
}

export function EventCover({
  title,
  coverImageUrl,
  themeColor,
}: EventCoverProps) {
  return (
    <div className="relative mx-auto w-full max-w-[360px] md:mx-0 md:max-w-none">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 -z-10 rounded-[28px] opacity-20 blur-2xl"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${themeColor} 0%, transparent 72%)`,
        }}
      />

      <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-white ring-1 ring-[rgba(19,21,23,0.08)]">
        <Image
          src={coverImageUrl}
          alt={title}
          width={658}
          height={658}
          priority
          sizes="(max-width: 767px) min(calc(100vw - 2rem), 360px), (max-width: 1023px) 280px, 330px"
          className="size-full object-cover"
        />
      </div>
    </div>
  );
}
