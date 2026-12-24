import type { EventDetail } from '@/types/event';

export function AboutEvent({ event }: { event: EventDetail }) {
  const { heading, blocks } = event.about;

  return (
    <section className="border-t border-[var(--border-subtle)] pt-5">
      <h2 className="text-sm font-semibold text-[var(--text-secondary)]">{heading}</h2>

      <div className="mt-3 flex max-w-[66ch] flex-col gap-3 text-base leading-relaxed">
        {blocks.map((block) => {
          const BlockTag = block.type === 'subheading' ? 'h3' : 'p';

          return (
            <BlockTag
              key={block.id}
              className={block.type === 'subheading' ? 'mt-2 font-bold' : undefined}
            >
              {block.segments.map((segment, segmentIndex) => {
                if (segment.href) {
                  return (
                    <a
                      key={segmentIndex}
                      href={segment.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline underline-offset-4 transition-colors hover:text-[var(--text-secondary)] motion-reduce:transition-none max-md:py-3.5"
                    >
                      {segment.text}
                    </a>
                  );
                }

                return (
                  <span key={segmentIndex} className={segment.bold ? 'font-bold' : undefined}>
                    {segment.text}
                  </span>
                );
              })}
            </BlockTag>
          );
        })}
      </div>
    </section>
  );
}
