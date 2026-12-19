import { SectionHeading } from '@/features/event/components/section-heading';
import type { EventAboutBlock, EventRichTextSegment } from '@/types/event';
import { cn } from '@/utils/cn';

interface AboutEventProps {
  heading: string;
  blocks: EventAboutBlock[];
}

function RichText({ segments }: { segments: EventRichTextSegment[] }) {
  return segments.map((segment, index) => {
    if (segment.href) {
      return (
        <a
          key={index}
          href={segment.href}
          target="_blank"
          rel="noreferrer"
          className="text-ink-secondary underline decoration-neutral-300 underline-offset-4 transition-colors hover:text-ink hover:decoration-neutral-500 max-md:py-3"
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

export function AboutEvent({ heading, blocks }: AboutEventProps) {
  return (
    <section aria-labelledby="about-heading">
      <SectionHeading id="about-heading">{heading}</SectionHeading>
      <div className="mt-4 text-base leading-6 text-ink">
        {blocks.map((block, index) => {
          const followsSubheading = blocks[index - 1]?.type === 'subheading';
          const spacing = index === 0 || followsSubheading ? 'mt-0' : 'mt-5';

          if (block.type === 'subheading') {
            return (
              <h3 key={block.id} className={cn(spacing, 'font-semibold')}>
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
