import type { EventAboutBlock, EventRichTextSegment } from '@/types/event';

interface AboutEventSectionProps {
  heading: string;
  blocks: EventAboutBlock[];
}

function renderSegment(segment: EventRichTextSegment, key: string) {
  if (segment.href) {
    return (
      <a
        key={key}
        href={segment.href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-[var(--text-primary)] underline decoration-neutral-400 underline-offset-4 transition-colors hover:decoration-[var(--text-primary)]"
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
}

export function AboutEventSection({ heading, blocks }: AboutEventSectionProps) {
  return (
    <section
      aria-labelledby="about-event-heading"
      className="flex flex-col gap-4 border-t border-[var(--border-subtle)] pt-5"
    >
      <h2
        id="about-event-heading"
        className="text-xs font-semibold tracking-tight text-[var(--text-secondary)]"
      >
        {heading}
      </h2>

      <div className="flex max-w-[66ch] flex-col gap-3.5 text-[15px] leading-[1.65] text-[var(--text-primary)]">
        {blocks.map((block) => {
          if (block.type === 'subheading') {
            return (
              <h3
                key={block.id}
                className="pt-1 text-base font-bold tracking-tight text-[var(--text-primary)]"
              >
                {block.segments.map((segment, index) =>
                  renderSegment(segment, `${block.id}-${index}`),
                )}
              </h3>
            );
          }

          return (
            <p key={block.id} className="text-[var(--text-primary)]">
              {block.segments.map((segment, index) =>
                renderSegment(segment, `${block.id}-${index}`),
              )}
            </p>
          );
        })}
      </div>
    </section>
  );
}
