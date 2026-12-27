import { EventSection } from '@/features/event/components/event-section';
import type { EventDetail, EventRichTextSegment } from '@/types/event';
import { cn } from '@/utils/cn';

export function EventAbout({ about }: Pick<EventDetail, 'about'>) {
  return (
    <EventSection heading={about.heading}>
      {about.blocks.map((block) => {
        const isSubheading = block.type === 'subheading';
        const BlockTag = isSubheading ? 'h3' : 'p';

        return (
          <BlockTag
            key={block.id}
            className={cn('leading-6 break-words', !isSubheading && 'mb-5 last:mb-0')}
          >
            {block.segments.map((segment, idx) => (
              <RichTextSegment key={idx} segment={segment} />
            ))}
          </BlockTag>
        );
      })}
    </EventSection>
  );
}

function RichTextSegment({ segment }: { segment: EventRichTextSegment }) {
  const segmentText = segment.bold ? (
    <strong className="font-semibold">{segment.text}</strong>
  ) : (
    segment.text
  );

  if (!segment.href) {
    return segmentText;
  }

  return (
    <a
      href={segment.href}
      target="_blank"
      rel="noreferrer"
      className="rounded-xs text-secondary underline decoration-neutral-300 underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-neutral-900/60"
    >
      {segmentText}
    </a>
  );
}
