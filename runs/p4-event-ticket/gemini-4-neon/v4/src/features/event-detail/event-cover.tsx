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
    <div className="relative isolate mx-auto w-full max-w-[360px] lg:mx-0 lg:max-w-none">
      {/* Diffused radial ambient glow behind the cover */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 -z-10 rounded-[28px] opacity-22 blur-2xl"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${themeColor} 0%, transparent 72%)`,
        }}
      />

      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
        <Image
          src={coverImageUrl}
          alt={title}
          width={658}
          height={658}
          priority
          sizes="(max-width: 767px) calc(100vw - 32px), (max-width: 1023px) 360px, 330px"
          className="size-full object-cover"
        />
      </div>
    </div>
  );
}
