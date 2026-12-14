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
    <div className="relative isolate">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 rounded-[36px] opacity-25 blur-3xl md:-inset-6"
        style={{ backgroundColor: themeColor }}
      />

      <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-[var(--accent-event)] shadow-[0_12px_36px_-14px_rgba(217,19,45,0.45)] ring-1 ring-black/[0.06]">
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
