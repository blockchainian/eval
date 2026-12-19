import { SectionHeading } from '@/features/event/components/section-heading';
import type { EventAboutBlock, EventRichTextSegment } from '@/types/event';

function RichText({ segments }: { segments: EventRichTextSegment[] }) {
  return segments.map((segment, index) => {
    if (segment.href) {
      return (
        <a
          key={index}
          href={segment.href}
          target="_blank"
          rel="noreferrer"
          className="py-3 text-ink-secondary underline decoration-ink/25 md:py-0 underline-offset-[5px] transition-colors hover:text-ink hover:decoration-ink/60"
        >
          {segment.text}
        </a>
      );
    }

    if (segment.bold) {
      return <strong key={index} className="font-semibold">{segment.text}</strong>;
    }

    return <span key={index}>{segment.text}</span>;
  });
}

export interface EventAboutProps {
  heading: string;
  blocks: EventAboutBlock[];
}

export function EventAbout({ heading, blocks }: EventAboutProps) {
  return (
    <section aria-labelledby="about-heading" className="flex flex-col">
      <SectionHeading id="about-heading">{heading}</SectionHeading>
      <div className="mt-4 text-[15.5px] leading-6 text-ink">
        {blocks.map((block, index) => {
          const followsSubheading = blocks[index - 1]?.type === 'subheading';
          const spacing = index === 0 || followsSubheading ? '' : 'mt-5';

          if (block.type === 'subheading') {
            return (
              <h3 key={block.id} className={`${spacing} font-semibold`}>
                <RichText segments={block.segments} />
              </h3>
            );
          }

          return (
            <p key={block.id} className={spacing}>
              <RichText segments={block.segments} />
            </p>
          );
        })}
      </div>
    </section>
  );
}
