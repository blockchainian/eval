import { EventSectionHeading } from '@/features/event/components/event-section-heading';
import type { EventAboutBlock, EventDetail, EventRichTextSegment } from '@/types/event';
import { cn } from '@/utils/cn';

interface EventAboutProps {
  about: EventDetail['about'];
}

export function EventAbout({ about }: EventAboutProps) {
  return (
    <section>
      <EventSectionHeading>{about.heading}</EventSectionHeading>

      <div className="mt-4 text-base/6 tracking-tight text-primary">
        {about.blocks.map((block, idx) => {
          const previousBlock = about.blocks[idx - 1];
          const hasGapAbove = previousBlock && previousBlock.type !== 'subheading';

          return (
            <AboutTextBlock key={block.id} block={block} className={cn(hasGapAbove && 'mt-5')} />
          );
        })}
      </div>
    </section>
  );
}

interface AboutTextBlockProps {
  block: EventAboutBlock;
  className?: string;
}

function AboutTextBlock({ block, className }: AboutTextBlockProps) {
  const segments = block.segments.map((segment, idx) => (
    <AboutTextSegment key={idx} segment={segment} />
  ));

  if (block.type === 'subheading') {
    return <h3 className={cn('font-semibold', className)}>{segments}</h3>;
  }

  return <p className={className}>{segments}</p>;
}

function AboutTextSegment({ segment }: { segment: EventRichTextSegment }) {
  const content = segment.bold ? (
    <strong className="font-semibold">{segment.text}</strong>
  ) : (
    segment.text
  );

  if (!segment.href) {
    return content;
  }

  return (
    <a
      href={segment.href}
      target="_blank"
      rel="noreferrer"
      className="text-secondary underline decoration-neutral-300 decoration-1 underline-offset-4 transition-colors hover:text-primary max-md:py-3"
    >
      {content}
    </a>
  );
}
