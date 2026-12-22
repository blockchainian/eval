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
    <div className="relative mx-auto w-full max-w-[330px] md:mx-0">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 rounded-3xl opacity-25 blur-2xl"
        style={{ backgroundColor: themeColor }}
      />
      <div className="relative aspect-square w-full overflow-hidden rounded-xl shadow-[0_8px_28px_rgba(19,21,23,0.12)]">
        <Image
          src={coverImageUrl}
          alt={`${title} event cover`}
          width={330}
          height={330}
          priority
          sizes="(max-width: 767px) calc(100vw - 2rem), 330px"
          className="size-full object-cover"
        />
      </div>
    </div>
  );
}
