import type { EventAboutBlock, EventRichTextSegment } from '@/types/event';

interface EventAboutProps {
  heading: string;
  blocks: EventAboutBlock[];
}

function renderSegments(segments: EventRichTextSegment[]) {
  return segments.map((segment, index) => {
    const key = `${index}-${segment.text.slice(0, 16)}`;

    if (segment.href) {
      return (
        <a
          key={key}
          href={segment.href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-[#131517]/35 underline-offset-[3px] transition-colors hover:text-black hover:decoration-[#131517] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
        >
          {segment.text}
        </a>
      );
    }

    if (segment.bold) {
      return (
        <strong key={key} className="font-semibold text-[var(--text-primary)]">
          {segment.text}
        </strong>
      );
    }

    return <span key={key}>{segment.text}</span>;
  });
}

export function EventAbout({ heading, blocks }: EventAboutProps) {
  return (
    <section aria-labelledby="about-event-heading" className="mt-7">
      <h2
        id="about-event-heading"
        className="border-b border-black/[0.08] pb-2.5 text-[13.5px] font-medium text-[var(--text-secondary)]"
      >
        {heading}
      </h2>

      <div className="mt-4 text-[15px] leading-[1.58] text-[var(--text-primary)]">
        {blocks.map((block, index) => {
          const previousBlock = index > 0 ? blocks[index - 1] : null;

          if (block.type === 'subheading') {
            return (
              <h3
                key={block.id}
                className="mt-5 text-[15px] leading-[1.45] font-semibold text-[var(--text-primary)]"
              >
                {renderSegments(block.segments)}
              </h3>
            );
          }

          const marginClass =
            index === 0
              ? 'mt-0'
              : previousBlock?.type === 'subheading'
                ? 'mt-1'
                : 'mt-4';

          return (
            <p key={block.id} className={marginClass}>
              {renderSegments(block.segments)}
            </p>
          );
        })}
      </div>
    </section>
  );
}
