import type { EventDetail, EventRichTextSegment } from '@/types/event';

interface AboutEventSectionProps {
  about: EventDetail['about'];
}

function renderSegments(segments: EventRichTextSegment[]) {
  return segments.map((segment, index) => {
    if (segment.href) {
      return (
        <a
          key={`${segment.text}-${index}`}
          href={segment.href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-neutral-400 underline-offset-4 transition-colors hover:text-neutral-700 hover:decoration-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 motion-reduce:transition-none"
        >
          {segment.text}
        </a>
      );
    }

    if (segment.bold) {
      return (
        <strong
          key={`${segment.text}-${index}`}
          className="font-semibold text-[var(--text-primary)]"
        >
          {segment.text}
        </strong>
      );
    }

    return <span key={`${segment.text}-${index}`}>{segment.text}</span>;
  });
}

export function AboutEventSection({ about }: AboutEventSectionProps) {
  return (
    <section
      className="border-t border-[var(--border-subtle)] pt-6"
      aria-labelledby="about-event-heading"
    >
      <h2
        id="about-event-heading"
        className="text-sm font-semibold text-[var(--text-secondary)]"
      >
        {about.heading}
      </h2>

      <div className="mt-4 max-w-[66ch] space-y-4 text-[15px] leading-relaxed text-[var(--text-primary)]">
        {about.blocks.map((block) => {
          if (block.type === 'subheading') {
            return (
              <h3
                key={block.id}
                className="text-base font-semibold text-[var(--text-primary)]"
              >
                {renderSegments(block.segments)}
              </h3>
            );
          }

          return <p key={block.id}>{renderSegments(block.segments)}</p>;
        })}
      </div>
    </section>
  );
}
