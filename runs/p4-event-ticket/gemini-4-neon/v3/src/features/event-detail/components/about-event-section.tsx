import type { EventAboutBlock, EventRichTextSegment } from '@/types/event';

interface AboutEventSectionProps {
  heading: string;
  blocks: EventAboutBlock[];
}

function renderSegment(segment: EventRichTextSegment, index: number) {
  if (segment.href) {
    return (
      <a
        key={index}
        href={segment.href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-[var(--text-primary)] underline decoration-neutral-400 underline-offset-2 transition-colors hover:text-[var(--accent-event)] hover:decoration-[var(--accent-event)]"
      >
        {segment.text}
      </a>
    );
  }

  if (segment.bold) {
    return (
      <strong key={index} className="font-semibold text-[var(--text-primary)]">
        {segment.text}
      </strong>
    );
  }

  return <span key={index}>{segment.text}</span>;
}

export function AboutEventSection({ heading, blocks }: AboutEventSectionProps) {
  return (
    <section
      aria-labelledby="about-event-heading"
      className="border-t border-[var(--border-subtle)] pt-5"
    >
      <h2
        id="about-event-heading"
        className="text-xs font-semibold tracking-wide text-[var(--text-secondary)]"
      >
        {heading}
      </h2>

      <div className="mt-3.5 max-w-[66ch] space-y-3.5">
        {blocks.map((block) => {
          if (block.type === 'subheading') {
            return (
              <h3
                key={block.id}
                className="text-[15px] font-semibold leading-snug text-[var(--text-primary)]"
              >
                {block.segments.map((segment, index) =>
                  renderSegment(segment, index),
                )}
              </h3>
            );
          }

          return (
            <p
              key={block.id}
              className="text-[15px] leading-relaxed text-[var(--text-secondary)]"
            >
              {block.segments.map((segment, index) =>
                renderSegment(segment, index),
              )}
            </p>
          );
        })}
      </div>
    </section>
  );
}
