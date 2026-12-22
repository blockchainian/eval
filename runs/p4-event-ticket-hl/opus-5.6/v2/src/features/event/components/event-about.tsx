import { SectionHeading } from '@/components/ui/section-heading';
import type { EventDetail, EventRichTextSegment } from '@/types/event';

export function EventAbout({ about }: { about: EventDetail['about'] }) {
  return (
    <section className="mt-6">
      <SectionHeading>{about.heading}</SectionHeading>

      <div className="mt-4 leading-6 tracking-[-0.026em]">
        {about.blocks.map((block) => {
          const segments = block.segments.map((segment, segmentIndex) => (
            <RichTextSegment key={segmentIndex} segment={segment} />
          ));

          // A subheading sits directly on top of the paragraph it introduces.
          return block.type === 'subheading' ? (
            <h3 key={block.id} className="font-semibold tracking-[-0.01em]">
              {segments}
            </h3>
          ) : (
            <p key={block.id} className="mb-5">
              {segments}
            </p>
          );
        })}
      </div>
    </section>
  );
}

function RichTextSegment({ segment }: { segment: EventRichTextSegment }) {
  if (segment.href) {
    return (
      <a
        href={segment.href}
        target="_blank"
        rel="noreferrer"
        className="rounded text-secondary underline decoration-primary/20 decoration-1 underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/70 max-md:py-3.5"
      >
        {segment.text}
      </a>
    );
  }

  if (segment.bold) {
    return <strong className="font-semibold">{segment.text}</strong>;
  }

  return segment.text;
}
