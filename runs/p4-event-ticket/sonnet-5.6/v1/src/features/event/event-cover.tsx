import Image from 'next/image';
import type { EventDetail } from '@/types/event';

export function EventCover({ event }: { event: EventDetail }) {
  return (
    <section className="relative isolate">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-3 -z-10 opacity-40 blur-2xl"
        style={{
          background: `radial-gradient(closest-side, ${event.themeColor}, transparent)`,
        }}
      />
      <div className="relative aspect-square overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
        <Image
          src={event.coverImageUrl}
          alt={event.title}
          fill
          preload
          sizes="(min-width: 1024px) 330px, (min-width: 768px) 40vw, 100vw"
          className="object-cover"
        />
      </div>
    </section>
  );
}
