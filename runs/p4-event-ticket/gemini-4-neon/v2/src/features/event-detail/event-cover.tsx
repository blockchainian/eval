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
    <div className="relative isolate mx-auto w-full max-w-[360px] lg:max-w-none">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-5 -z-10 rounded-[28px] blur-2xl"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${themeColor}2e 0%, ${themeColor}14 45%, transparent 74%)`,
        }}
      />
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
        <Image
          src={coverImageUrl}
          alt={title}
          fill
          priority
          sizes="(min-width: 1024px) 330px, (min-width: 640px) 360px, calc(100vw - 32px)"
          className="object-cover"
        />
      </div>
    </div>
  );
}
