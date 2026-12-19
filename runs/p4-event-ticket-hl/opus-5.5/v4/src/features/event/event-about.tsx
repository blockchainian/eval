import { SectionHeading } from '@/features/event/section-heading';
import type { EventAboutBlock, EventDetail, EventRichTextSegment } from '@/types/event';

interface EventAboutProps {
  about: EventDetail['about'];
}

export function EventAbout({ about }: EventAboutProps) {
  return (
    <section aria-labelledby="about-heading">
      <SectionHeading id="about-heading">{about.heading}</SectionHeading>
      <div data-prose className="mt-4 text-base leading-6 text-[var(--text-primary)]">
        {groupBlocks(about.blocks).map((group) => (
          <div key={group[0].id} className="mb-5 last:mb-0">
            {group.map((block) => {
              const Tag = block.type === 'subheading' ? 'h3' : 'p';

              return (
                <Tag key={block.id} className={block.type === 'subheading' ? 'font-semibold' : undefined}>
                  {block.segments.map((segment, index) => (
                    <Segment key={index} segment={segment} />
                  ))}
                </Tag>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

/** A subheading joins the paragraph that follows it, as in the reference layout. */
function groupBlocks(blocks: EventAboutBlock[]): EventAboutBlock[][] {
  const groups: EventAboutBlock[][] = [];

  for (const block of blocks) {
    const previous = groups.at(-1);
    if (previous && previous.at(-1)?.type === 'subheading') {
      previous.push(block);
    } else {
      groups.push([block]);
    }
  }

  return groups;
}

function Segment({ segment }: { segment: EventRichTextSegment }) {
  const content = segment.bold ? <strong className="font-semibold">{segment.text}</strong> : segment.text;

  if (!segment.href) {
    return content;
  }

  return (
    <a
      href={segment.href}
      target="_blank"
      rel="noreferrer"
      className="text-[var(--text-secondary)] underline decoration-[var(--border-strong)] decoration-1 underline-offset-[5px] transition-colors hover:text-[var(--text-primary)] hover:decoration-current"
    >
      {content}
    </a>
  );
}
