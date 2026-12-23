import { Fragment } from 'react';
import type { EventAboutBlock, EventRichTextSegment } from '@/types/event';

interface EventAboutProps {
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
        className="text-[var(--text-secondary)] underline decoration-neutral-400 underline-offset-2 transition-colors hover:text-[var(--text-primary)]"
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

  return <Fragment key={key}>{segment.text}</Fragment>;
}

export function EventAbout({ heading, blocks }: EventAboutProps) {
  return (
    <section aria-labelledby="about-event-heading" className="mt-8">
      <h2
        id="about-event-heading"
        className="border-b border-[var(--border-subtle)] pb-2 text-[13px] font-medium text-[var(--text-secondary)]"
      >
        {heading}
      </h2>

      <div className="mt-4 flex flex-col gap-4 text-[15px] leading-[1.6] text-[var(--text-primary)]">
        {blocks.map((block) => {
          if (block.type === 'subheading') {
            return (
              <h3
                key={block.id}
                className="pt-1 text-[15px] leading-[1.5] font-semibold text-[var(--text-primary)]"
              >
                {block.segments.map((segment, idx) =>
                  renderSegment(segment, `${block.id}-${idx}`),
                )}
              </h3>
            );
          }

          return (
            <p key={block.id}>
              {block.segments.map((segment, idx) =>
                renderSegment(segment, `${block.id}-${idx}`),
              )}
            </p>
          );
        })}
      </div>
    </section>
  );
}
