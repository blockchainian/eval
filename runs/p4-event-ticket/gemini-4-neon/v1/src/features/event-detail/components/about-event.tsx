import type { EventDetail } from '@/types/event';

interface AboutEventProps {
  about: EventDetail['about'];
}

export function AboutEvent({ about }: AboutEventProps) {
  return (
    <section
      id="about-event"
      aria-labelledby="about-event-heading"
      className="border-t border-[rgba(19,21,23,0.08)] pt-6"
    >
      <h2
        id="about-event-heading"
        className="text-sm font-medium text-[#5c6168]"
      >
        {about.heading}
      </h2>

      <div className="mt-4 max-w-[66ch] space-y-4 text-[15.5px] leading-[1.68] text-[#131517]">
        {about.blocks.map((block) => {
          const content = block.segments.map((segment, index) => {
            if (segment.href) {
              return (
                <a
                  key={`${block.id}-${index}`}
                  href={segment.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#131517] underline decoration-[rgba(19,21,23,0.35)] underline-offset-[3px] transition-colors hover:decoration-[#131517] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none"
                >
                  {segment.text}
                </a>
              );
            }

            if (segment.bold) {
              return (
                <strong
                  key={`${block.id}-${index}`}
                  className="font-semibold text-[#131517]"
                >
                  {segment.text}
                </strong>
              );
            }

            return <span key={`${block.id}-${index}`}>{segment.text}</span>;
          });

          if (block.type === 'subheading') {
            return (
              <h3
                key={block.id}
                className="pt-1 text-[16px] leading-snug font-semibold tracking-[-0.01em] text-[#131517]"
              >
                {content}
              </h3>
            );
          }

          return <p key={block.id}>{content}</p>;
        })}
      </div>
    </section>
  );
}
