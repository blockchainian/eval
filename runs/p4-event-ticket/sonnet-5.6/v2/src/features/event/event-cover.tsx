import Image from 'next/image';

export function EventCover({ coverImageUrl, title }: { coverImageUrl: string; title: string }) {
  return (
    <div className="relative aspect-square w-full">
      {/* Soft glow that picks up the cover colors. */}
      <Image
        src={coverImageUrl}
        alt=""
        aria-hidden
        width={330}
        height={330}
        className="absolute inset-0 size-full scale-95 opacity-35 blur-3xl"
      />
      <Image
        src={coverImageUrl}
        alt={`${title} cover`}
        width={660}
        height={660}
        sizes="(min-width: 1024px) 330px, (min-width: 768px) 260px, 100vw"
        preload
        fetchPriority="high"
        className="relative size-full rounded-xl object-cover"
      />
    </div>
  );
}
