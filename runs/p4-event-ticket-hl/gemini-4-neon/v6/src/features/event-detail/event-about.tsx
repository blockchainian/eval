import type { EventAboutBlock } from '@/types/event';

interface EventAboutProps {
  heading: string;
  blocks: EventAboutBlock[];
}

export function EventAbout({ heading, blocks }: EventAboutProps) {
  return (
    <section aria-label={heading} className="mt-7">
      <h2 className="border-b border-[var(--border-subtle)] pb-2.5 text-[13px] font-medium text-[#5c6168]">
        {heading}
      </h2>

      <div className="mt-4 text-[15px] leading-[1.6] text-[#131517]">
        {blocks.map((block, index) => {
          const previousBlock = index > 0 ? blocks[index - 1] : null;
          const spacingClass =
            index === 0
              ? ''
              : previousBlock?.type === 'subheading'
                ? 'mt-1'
                : block.type === 'subheading'
                  ? 'mt-6'
                  : 'mt-4';

          const content = block.segments.map((segment, segIndex) => {
            if (segment.href) {
              return (
                <a
                  key={segIndex}
                  href={segment.href}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#5c6168] underline decoration-[#a2a7ae] underline-offset-2 transition-colors hover:text-[#131517]"
                >
                  {segment.text}
                </a>
              );
            }

            if (segment.bold) {
              return (
                <strong key={segIndex} className="font-semibold text-[#131517]">
                  {segment.text}
                </strong>
              );
            }

            return <span key={segIndex}>{segment.text}</span>;
          });

          if (block.type === 'subheading') {
            return (
              <h3
                key={block.id}
                className={`${spacingClass} text-[15px] font-semibold leading-[1.45] text-[#131517]`}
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
