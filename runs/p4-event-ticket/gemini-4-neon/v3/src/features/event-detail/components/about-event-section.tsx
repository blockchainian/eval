import type { EventAboutBlock } from '@/types/event';

interface AboutEventSectionProps {
  heading: string;
  blocks: EventAboutBlock[];
}

export function AboutEventSection({ heading, blocks }: AboutEventSectionProps) {
  return (
    <section
      aria-labelledby="about-event-heading"
      className="border-t border-[var(--border-subtle)] pt-6"
    >
      <h2
        id="about-event-heading"
        className="text-xs font-medium text-[var(--text-secondary)]"
      >
        {heading}
      </h2>

      <div className="mt-4 max-w-[66ch] space-y-4 text-[15px] leading-relaxed text-[var(--text-primary)]">
        {blocks.map((block) => {
          const content = block.segments.map((segment, index) => {
            if (segment.href) {
              return (
                <a
                  key={`${block.id}-${index}`}
                  href={segment.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-neutral-400 underline-offset-4 transition-colors hover:decoration-neutral-900 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
                >
                  {segment.text}
                </a>
              );
            }

            if (segment.bold) {
              return (
                <strong key={`${block.id}-${index}`} className="font-semibold">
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
                className="pt-1 text-base font-semibold tracking-tight text-[var(--text-primary)]"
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
