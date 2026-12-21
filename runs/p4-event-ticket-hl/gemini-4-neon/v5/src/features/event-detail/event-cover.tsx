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
    <div className="relative isolate w-full md:w-[330px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-3 z-0 rounded-[28px] opacity-[0.14] blur-[24px]"
        style={{ backgroundColor: themeColor }}
      />
      <div className="relative z-10 aspect-square w-full overflow-hidden rounded-[12px] md:size-[330px]">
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
