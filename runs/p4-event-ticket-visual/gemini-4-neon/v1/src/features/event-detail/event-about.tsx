import type { EventDetail, EventRichTextSegment } from '@/types/event';

interface EventAboutProps {
  about: EventDetail['about'];
}

function renderSegments(segments: EventRichTextSegment[]) {
  return segments.map((segment, index) => {
    const key = `${index}-${segment.text.slice(0, 16)}`;

    if (segment.href) {
      return (
        <a
          key={key}
          href={segment.href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-neutral-400 underline-offset-2 transition-colors hover:decoration-neutral-800"
        >
          {segment.text}
        </a>
      );
    }

    if (segment.bold) {
      return (
        <strong key={key} className="font-semibold text-[var(--text-primary)]">
          {segment.text}
        </strong>
      );
    }

    return <span key={key}>{segment.text}</span>;
  });
}

export function EventAbout({ about }: EventAboutProps) {
  return (
    <section aria-labelledby="about-event-heading" className="pt-1">
      <h2
        id="about-event-heading"
        className="border-b border-[var(--border-subtle)] pb-2.5 text-[13.5px] font-semibold text-[var(--text-secondary)]"
      >
        {about.heading}
      </h2>

      <div className="mt-4 space-y-3.5">
        {about.blocks.map((block) => {
          if (block.type === 'subheading') {
            return (
              <h3
                key={block.id}
                className="pt-1 text-[15px] leading-snug font-semibold text-[var(--text-primary)]"
              >
                {renderSegments(block.segments)}
              </h3>
            );
          }

          return (
            <p
              key={block.id}
              className="text-[15px] leading-[1.6] text-[var(--text-primary)]"
            >
              {renderSegments(block.segments)}
            </p>
          );
        })}
      </div>
    </section>
  );
}
