import Image from 'next/image';

interface EventCoverProps {
  title: string;
  coverImageUrl: string;
  themeColor: string;
}

export function EventCover({ title, coverImageUrl, themeColor }: EventCoverProps) {
  return (
    <div className="relative mx-auto w-full max-w-[360px] lg:mx-0 lg:max-w-none">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-3 -z-10 rounded-[28px] opacity-[0.16] blur-2xl"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${themeColor} 0%, transparent 72%)`,
        }}
      />

      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
        <Image
          src={coverImageUrl}
          alt={title}
          fill
          priority
          sizes="(max-width: 1023px) min(100vw - 2rem, 360px), 330px"
          className="object-cover"
        />
      </div>
    </div>
  );
}
