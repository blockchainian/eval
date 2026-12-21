import type { EventAboutBlock } from '@/types/event';

interface AboutEventProps {
  heading: string;
  blocks: EventAboutBlock[];
}

export function AboutEvent({ heading, blocks }: AboutEventProps) {
  return (
    <section aria-labelledby="about-event-heading" className="mt-[22px]">
      <h2
        id="about-event-heading"
        className="text-[13px] font-medium text-[#5c6168]"
      >
        {heading}
      </h2>

      <hr className="mt-2.5 border-0 border-t border-[#e4e6e9]" />

      <div className="mt-4 text-[15px] leading-[1.58] text-[#131517]">
        {blocks.map((block, index) => {
          const previousBlock = index > 0 ? blocks[index - 1] : undefined;
          const spacingClass =
            index === 0
              ? ''
              : previousBlock?.type === 'subheading'
                ? 'mt-1'
                : 'mt-5';

          const content = block.segments.map((segment, segIndex) => {
            if (segment.href) {
              return (
                <a
                  key={`${block.id}-seg-${segIndex}`}
                  href={segment.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#5c6168] underline decoration-[#c4c7cc] underline-offset-[3px] transition-colors hover:text-[#131517] hover:decoration-[#131517]"
                >
                  {segment.text}
                </a>
              );
            }

            if (segment.bold) {
              return (
                <strong
                  key={`${block.id}-seg-${segIndex}`}
                  className="font-semibold text-[#131517]"
                >
                  {segment.text}
                </strong>
              );
            }

            return (
              <span key={`${block.id}-seg-${segIndex}`}>{segment.text}</span>
            );
          });

          if (block.type === 'subheading') {
            return (
              <h3
                key={block.id}
                className={`${spacingClass} font-semibold text-[#131517]`}
              >
                {content}
              </h3>
            );
          }

          return (
            <p key={block.id} className={spacingClass}>
              {content}
            </p>
          );
        })}
      </div>
    </section>
  );
}
