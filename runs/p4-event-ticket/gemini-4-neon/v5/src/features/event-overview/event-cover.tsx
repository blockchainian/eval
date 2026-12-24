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
    <div className="relative isolate">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 -z-10 rounded-full opacity-20 blur-2xl"
        style={{
          background: `radial-gradient(circle, ${themeColor} 0%, transparent 70%)`,
        }}
      />

      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
        <Image
          src={coverImageUrl}
          alt={title}
          fill
          priority
          sizes="(min-width: 1024px) 330px, (min-width: 768px) 280px, calc(100vw - 32px)"
          className="object-cover"
        />
      </div>
    </div>
  );
}
