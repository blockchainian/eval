import { Fragment } from 'react';
import type { EventAboutBlock, EventRichTextSegment } from '@/types/event';

export interface EventAboutSectionProps {
  heading: string;
  blocks: EventAboutBlock[];
}

export function EventAboutSection({ heading, blocks }: EventAboutSectionProps) {
  return (
    <section aria-labelledby="about-event-heading" className="mt-8">
      <h2
        id="about-event-heading"
        className="border-b border-black/[0.08] pb-3 text-[13.5px] font-semibold text-[#5c6168]"
      >
        {heading}
      </h2>

      <div className="mt-4 space-y-4">
        {blocks.map((block) => {
          if (block.type === 'subheading') {
            return (
              <h3
                key={block.id}
                className="text-[15.5px] font-bold leading-snug text-[#131517]"
              >
                {renderRichTextSegments(block.id, block.segments)}
              </h3>
            );
          }

          return (
            <p
              key={block.id}
              className="text-[15px] leading-[1.6] text-[#131517]"
            >
              {renderRichTextSegments(block.id, block.segments)}
            </p>
          );
        })}
      </div>
    </section>
  );
}

function renderRichTextSegments(
  blockId: string,
  segments: EventRichTextSegment[],
) {
  return segments.map((segment, idx) => {
    const segmentContent = segment.bold ? (
      <strong className="font-bold">{segment.text}</strong>
    ) : (
      segment.text
    );

    if (segment.href) {
      return (
        <a
          key={`${blockId}-${idx}`}
          href={segment.href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-black/30 underline-offset-[3px] transition-colors hover:decoration-black/75"
        >
          {segmentContent}
        </a>
      );
    }

    return <Fragment key={`${blockId}-${idx}`}>{segmentContent}</Fragment>;
  });
}
