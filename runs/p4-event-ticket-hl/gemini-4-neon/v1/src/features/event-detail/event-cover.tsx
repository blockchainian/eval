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
    <div className="relative isolate aspect-square w-full">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 -z-10 rounded-[32px] opacity-22 blur-3xl"
        style={{ backgroundColor: themeColor }}
      />

      <div className="relative size-full overflow-hidden rounded-xl shadow-[0_8px_24px_rgba(19,21,23,0.12)]">
        <Image
          src={coverImageUrl}
          alt={title}
          fill
          priority
          sizes="(max-width: 767px) calc(100vw - 32px), 330px"
          className="object-cover"
        />
      </div>
    </div>
  );
}
