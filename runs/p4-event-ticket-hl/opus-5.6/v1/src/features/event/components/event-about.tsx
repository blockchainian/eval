import { SectionHeading } from '@/features/event/components/section-heading';
import type { EventDetail, EventRichTextSegment } from '@/types/event';

interface EventAboutProps {
  about: EventDetail['about'];
}

export function EventAbout({ about }: EventAboutProps) {
  return (
    <section aria-labelledby="about-event-heading">
      <SectionHeading id="about-event-heading">{about.heading}</SectionHeading>

      <div className="mt-[17px] text-base/6 break-words">
        {about.blocks.map((block) => {
          const segments = block.segments.map((segment, segmentIndex) => (
            <RichTextSegment key={segmentIndex} segment={segment} />
          ));

          // A subheading sits directly on top of the paragraph it introduces.
          if (block.type === 'subheading') {
            return <h3 key={block.id}>{segments}</h3>;
          }

          return (
            <p key={block.id} className="mb-5 last:mb-0">
              {segments}
            </p>
          );
        })}
      </div>
    </section>
  );
}

function RichTextSegment({ segment }: { segment: EventRichTextSegment }) {
  const segmentClassName = segment.bold ? 'font-semibold' : undefined;

  if (segment.href) {
    return (
      // Vertical padding on inline text enlarges the tap target without moving the lines.
      <a
        href={segment.href}
        target="_blank"
        rel="noreferrer"
        className="py-3 text-secondary underline decoration-black/20 decoration-1 underline-offset-4 hover:text-primary"
      >
        <span className={segmentClassName}>{segment.text}</span>
      </a>
    );
  }

  return <span className={segmentClassName}>{segment.text}</span>;
}
