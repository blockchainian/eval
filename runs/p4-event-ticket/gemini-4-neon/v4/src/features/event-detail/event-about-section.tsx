import type { EventAboutBlock } from '@/types/event';

interface EventAboutSectionProps {
  heading: string;
  blocks: EventAboutBlock[];
}

export function EventAboutSection({ heading, blocks }: EventAboutSectionProps) {
  return (
    <section
      aria-labelledby="about-event-heading"
      className="border-t border-[var(--border-subtle)] pt-6"
    >
      <h2
        id="about-event-heading"
        className="text-[13px] font-medium text-[var(--text-secondary)]"
      >
        {heading}
      </h2>

      <div className="mt-4 max-w-[66ch] space-y-4 text-[15px] leading-relaxed text-[var(--text-primary)]">
        {blocks.map((block) => {
          const content = block.segments.map((segment, index) => {
            const key = `${block.id}-seg-${index}`;

            if (segment.href) {
              return (
                <a
                  key={key}
                  href={segment.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-neutral-400 underline-offset-[3px] transition-colors hover:decoration-neutral-900"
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
                className="pt-1 text-[16px] leading-snug font-semibold text-[var(--text-primary)]"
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
