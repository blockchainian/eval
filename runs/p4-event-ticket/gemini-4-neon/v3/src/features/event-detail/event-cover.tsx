import Image from 'next/image';

interface EventCoverProps {
  title: string;
  coverImageUrl: string;
}

export function EventCover({ title, coverImageUrl }: EventCoverProps) {
  return (
    <div className="relative mx-auto w-full max-w-[330px] md:mx-0">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[36px] opacity-25 blur-2xl"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, #d9132d 0%, rgba(217, 19, 45, 0.25) 55%, transparent 78%)',
        }}
      />
      <div className="relative aspect-square w-full overflow-hidden rounded-[16px] bg-[#d9132d] shadow-[0_12px_36px_rgba(217,19,45,0.18)]">
        <Image
          src={coverImageUrl}
          alt={title}
          width={330}
          height={330}
          priority
          sizes="(max-width: 767px) calc(100vw - 32px), 330px"
          className="h-full w-full object-cover"
        />
      </div>
    </div>
  );
}
