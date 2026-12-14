import { SectionHeading } from '@/components/section-heading';
import type { EventAboutBlock, EventRichTextSegment } from '@/types/event';

interface EventAboutProps {
  heading: string;
  blocks: EventAboutBlock[];
}

export function EventAbout({ heading, blocks }: EventAboutProps) {
  return (
    <section aria-labelledby="about-event-heading">
      <SectionHeading id="about-event-heading">{heading}</SectionHeading>
      <div className="mt-4 text-[15px] leading-6 text-ink [overflow-wrap:anywhere] [&>*+*]:mt-5 [&>h3+p]:mt-0">
        {blocks.map((block) =>
          block.type === 'subheading' ? (
            <h3 key={block.id} className="font-semibold">
              {renderSegments(block.segments)}
            </h3>
          ) : (
            <p key={block.id}>{renderSegments(block.segments)}</p>
          ),
        )}
      </div>
    </section>
  );
}

function renderSegments(segments: EventRichTextSegment[]) {
  return segments.map((segment, index) => {
    const text = segment.bold ? <strong className="font-semibold">{segment.text}</strong> : segment.text;

    if (!segment.href) {
      return <span key={index}>{text}</span>;
    }

    return (
      <a
        key={index}
        href={segment.href}
        target="_blank"
        rel="noreferrer"
        className="text-ink-secondary underline decoration-ink/25 underline-offset-[5px] outline-none hover:text-ink hover:decoration-ink focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-neutral-900/20 max-md:py-[13px]"
      >
        {text}
      </a>
    );
  });
}
