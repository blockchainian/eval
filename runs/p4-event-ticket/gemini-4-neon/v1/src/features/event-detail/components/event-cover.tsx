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
        className="pointer-events-none absolute -inset-4 -z-10 rounded-[28px] opacity-25 blur-2xl"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${themeColor}, transparent 72%)`,
        }}
      />

      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
        <Image
          src={coverImageUrl}
          alt={title}
          fill
          priority
          sizes="(min-width: 1024px) 330px, (min-width: 768px) 272px, min(360px, calc(100vw - 2rem))"
          className="object-cover"
        />
      </div>
    </div>
  );
}
