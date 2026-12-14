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
        className="text-[var(--text-secondary)] underline decoration-black/25 underline-offset-4 transition-colors hover:text-[var(--text-primary)] hover:decoration-black/60"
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
    <section aria-labelledby="about-event-heading" className="mt-8">
      <h2
        id="about-event-heading"
        className="border-b border-[var(--border-subtle)] pb-2.5 text-[13.5px] font-medium text-[var(--text-secondary)]"
      >
        {heading}
      </h2>

      <div className="mt-4 space-y-4 text-[15px] leading-[1.6] text-[var(--text-primary)]">
        {blocks.map((block) => {
          if (block.type === 'subheading') {
            return (
              <h3
                key={block.id}
                className="pt-1 text-[15px] leading-snug font-semibold text-[var(--text-primary)]"
              >
                {block.segments.map((segment, index) =>
                  renderSegment(segment, index),
                )}
              </h3>
            );
          }

          return (
            <p key={block.id}>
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
