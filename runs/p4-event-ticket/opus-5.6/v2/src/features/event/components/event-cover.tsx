import Image from 'next/image';

interface EventCoverProps {
  title: string;
  coverImageUrl: string;
  themeColor: string;
}

export function EventCover({ title, coverImageUrl, themeColor }: EventCoverProps) {
  return (
    <div className="relative aspect-square self-start">
      {/* Colored glow behind the cover */}
      <div
        aria-hidden="true"
        className="absolute inset-0 translate-y-3 rounded-xl opacity-30 blur-[28px]"
        style={{ backgroundColor: themeColor }}
      />

      <Image
        src={coverImageUrl}
        alt={`${title} cover`}
        fill
        preload
        sizes="(min-width: 960px) 330px, (min-width: 768px) 35vw, calc(100vw - 32px)"
        className="rounded-xl object-cover"
      />
    </div>
  );
}
