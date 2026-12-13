import type { EventAboutBlock, EventRichTextSegment } from '@/types/event';

interface AboutEventProps {
  heading: string;
  blocks: EventAboutBlock[];
}

export function AboutEvent({ heading, blocks }: AboutEventProps) {
  return (
    <section aria-labelledby="about-event-heading" className="border-t border-hairline pt-4">
      <h2 id="about-event-heading" className="text-sm font-medium text-ink-secondary">
        {heading}
      </h2>
      <div className="mt-3 flex max-w-[66ch] flex-col gap-3.5 text-[15px] leading-7 text-ink md:text-base md:leading-7">
        {blocks.map((block) =>
          block.type === 'subheading' ? (
            <h3 key={block.id} className="pt-1 font-semibold text-ink">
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
    const content = segment.bold ? <strong className="font-semibold">{segment.text}</strong> : segment.text;

    if (segment.href) {
      return (
        <a
          key={index}
          href={segment.href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium underline decoration-ink/30 underline-offset-[3px] transition-colors outline-none hover:decoration-ink focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ink/30"
        >
          {content}
        </a>
      );
    }

    return <span key={index}>{content}</span>;
  });
}
