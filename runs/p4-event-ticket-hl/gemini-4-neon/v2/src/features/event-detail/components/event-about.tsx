import type { EventDetail } from '@/types/event';

interface EventAboutProps {
  about: EventDetail['about'];
}

export function EventAbout({ about }: EventAboutProps) {
  return (
    <section id="about-event" aria-labelledby="about-event-heading" className="mt-7">
      <h2
        id="about-event-heading"
        className="border-b border-[var(--border-subtle)] pb-2.5 text-[13.5px] font-medium text-[var(--text-secondary)]"
      >
        {about.heading}
      </h2>

      <div className="mt-4 text-[15px] leading-[1.6] text-[var(--text-primary)]">
        {about.blocks.map((block, index) => {
          const previousBlock = index > 0 ? about.blocks[index - 1] : null;
          const marginClass =
            index === 0
              ? ''
              : previousBlock?.type === 'subheading'
                ? 'mt-1'
                : 'mt-4';

          const content = block.segments.map((segment, segmentIndex) => {
            const key = `${block.id}-${segmentIndex}`;

            if (segment.href) {
              return (
                <a
                  key={key}
                  href={segment.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--text-secondary)] underline decoration-black/25 underline-offset-2 transition-colors hover:text-[var(--text-primary)]"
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

          if (block.type === 'subheading') {
            return (
              <h3
                key={block.id}
                className={`${marginClass} text-[15px] font-semibold leading-[1.5] text-[var(--text-primary)]`}
              >
                {content}
              </h3>
            );
          }

          return (
            <p key={block.id} className={marginClass}>
              {content}
            </p>
          );
        })}
      </div>
    </section>
  );
}
