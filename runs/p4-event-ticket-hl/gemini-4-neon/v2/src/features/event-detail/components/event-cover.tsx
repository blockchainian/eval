import Image from 'next/image';

interface EventCoverProps {
  src: string;
  alt: string;
}

export function EventCover({ src, alt }: EventCoverProps) {
  return (
    <div className="relative w-full">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-3 -z-10 rounded-[28px] bg-[radial-gradient(circle_at_center,rgba(217,19,45,0.28)_0%,rgba(217,19,45,0.12)_50%,transparent_76%)] blur-3xl md:-inset-6"
      />
      <div className="relative aspect-square w-full overflow-hidden rounded-[14px] bg-[var(--accent-event)] shadow-[0_12px_36px_-10px_rgba(217,19,45,0.28)] ring-1 ring-black/[0.06]">
        <Image
          src={src}
          alt={alt}
          fill
          priority
          sizes="(max-width: 767px) calc(100vw - 32px), 330px"
          className="object-cover"
        />
      </div>
    </div>
  );
}
