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
    <div className="relative w-full">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 -z-10 rounded-[32px] opacity-22 blur-2xl md:-inset-7"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${themeColor}, transparent 72%)`,
        }}
      />
      <div className="relative aspect-square w-full overflow-hidden rounded-[14px] bg-[#d9132d] shadow-[0_8px_28px_rgba(217,19,45,0.16)] ring-1 ring-black/[0.05]">
        <Image
          src={coverImageUrl}
          alt={title}
          width={658}
          height={658}
          priority
          sizes="(max-width: 767px) calc(100vw - 32px), 330px"
          className="size-full object-cover"
        />
      </div>
    </div>
  );
}
