import Image from 'next/image';

export function EventCover({ coverImageUrl, eventTitle }: { coverImageUrl: string; eventTitle: string }) {
  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-xl shadow-[0_8px_48px_rgba(217,19,45,0.28)]">
      <Image
        src={coverImageUrl}
        alt={`${eventTitle} cover`}
        fill
        preload
        fetchPriority="high"
        sizes="(min-width: 768px) 330px, calc(100vw - 2rem)"
        className="object-cover"
      />
    </div>
  );
}
