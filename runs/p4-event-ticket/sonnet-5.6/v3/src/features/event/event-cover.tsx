import Image from 'next/image';

const coverSizes = '(min-width: 768px) 330px, calc(100vw - 2rem)';

export function EventCover({ title, coverImageUrl }: { title: string; coverImageUrl: string }) {
  return (
    <div className="relative aspect-square w-full">
      {/* Soft glow: a blurred copy of the cover behind it */}
      <Image
        src={coverImageUrl}
        alt=""
        aria-hidden="true"
        fill
        sizes={coverSizes}
        loading="eager"
        className="pointer-events-none rounded-3xl opacity-35 blur-2xl"
      />
      <Image
        src={coverImageUrl}
        alt={`${title} cover`}
        fill
        sizes={coverSizes}
        loading="eager"
        fetchPriority="high"
        className="rounded-xl object-cover"
      />
    </div>
  );
}
