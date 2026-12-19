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
        className="pointer-events-none absolute -inset-3 rounded-[28px] opacity-25 blur-2xl"
        style={{ backgroundColor: themeColor }}
      />
      <div className="relative aspect-square w-full overflow-hidden rounded-[16px] bg-[#d9132d] shadow-[0_14px_40px_-10px_rgba(217,19,45,0.28)] ring-1 ring-black/[0.06]">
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
