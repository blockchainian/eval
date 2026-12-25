import type { EventDetail, EventRichTextSegment } from '@/types/event';

interface EventAboutProps {
  about: EventDetail['about'];
}

function renderRichTextSegments(
  blockId: string,
  segments: EventRichTextSegment[],
) {
  return segments.map((segment, index) => {
    const key = `${blockId}-${index}`;

    if (segment.href) {
      return (
        <a
          key={key}
          href={segment.href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#5c6168] underline decoration-neutral-400 underline-offset-2 hover:text-[#131517]"
        >
          {segment.text}
        </a>
      );
    }

    if (segment.bold) {
      return (
        <strong key={key} className="font-semibold text-[#131517]">
          {segment.text}
        </strong>
      );
    }

    return <span key={key}>{segment.text}</span>;
  });
}

export function EventAbout({ about }: EventAboutProps) {
  return (
    <section aria-labelledby="event-about-heading">
      <h2
        id="event-about-heading"
        className="mb-4 border-b border-black/[0.08] pb-2.5 text-[13px] font-medium text-[#5c6168]"
      >
        {about.heading}
      </h2>

      <div>
        {about.blocks.map((block) => {
          if (block.type === 'subheading') {
            return (
              <h3
                key={block.id}
                className="mt-5 mb-1 text-[15px] font-semibold text-[#131517]"
              >
                {renderRichTextSegments(block.id, block.segments)}
              </h3>
            );
          }

          return (
            <p
              key={block.id}
              className="mb-3.5 text-[15px] leading-[1.6] text-[#1f2328] last:mb-0"
            >
              {renderRichTextSegments(block.id, block.segments)}
            </p>
          );
        })}
      </div>
    </section>
  );
}
