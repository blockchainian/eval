import Image from 'next/image';

interface EventCoverProps {
  title: string;
  coverImageUrl: string;
}

export function EventCover({ title, coverImageUrl }: EventCoverProps) {
  return (
    <div className="relative aspect-square w-full rounded-xl shadow-[0_8px_48px_color-mix(in_srgb,var(--accent-event)_28%,transparent)]">
      <Image
        src={coverImageUrl}
        alt={`${title} cover`}
        fill
        sizes="(min-width: 768px) 330px, calc(100vw - 2rem)"
        preload
        fetchPriority="high"
        className="rounded-xl object-cover"
      />
    </div>
  );
}
