import { EventSectionHeading } from '@/features/event/components/event-section-heading';
import type { EventDetail, EventRichTextSegment } from '@/types/event';
import { cn } from '@/utils/cn';

interface EventAboutProps {
  about: EventDetail['about'];
}

export function EventAbout({ about }: EventAboutProps) {
  return (
    <section className="mt-[25px]">
      <EventSectionHeading className="pb-2">{about.heading}</EventSectionHeading>

      <div className="mt-4 text-base break-words text-primary">
        {about.blocks.map((block, idx) => {
          const BlockTag = block.type === 'subheading' ? 'h3' : 'p';
          const followsSubheading = about.blocks[idx - 1]?.type === 'subheading';

          return (
            <BlockTag
              key={block.id}
              className={cn(
                block.type === 'subheading' && 'font-semibold',
                idx > 0 && !followsSubheading && 'mt-5',
              )}
            >
              {block.segments.map((segment, segmentIdx) => (
                <EventRichText key={segmentIdx} segment={segment} />
              ))}
            </BlockTag>
          );
        })}
      </div>
    </section>
  );
}

function EventRichText({ segment }: { segment: EventRichTextSegment }) {
  const segmentText = segment.bold ? (
    <strong className="font-semibold">{segment.text}</strong>
  ) : (
    segment.text
  );

  if (!segment.href) {
    return segmentText;
  }

  const isExternal = /^https?:\/\//i.test(segment.href);

  // Inline padding enlarges the mobile touch target without changing line spacing.
  return (
    <a
      href={segment.href}
      {...(isExternal && { target: '_blank', rel: 'noopener noreferrer' })}
      className="rounded-sm py-[13px] text-secondary underline decoration-subtle decoration-1 underline-offset-4 transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-primary md:py-0"
    >
      {segmentText}
    </a>
  );
}
