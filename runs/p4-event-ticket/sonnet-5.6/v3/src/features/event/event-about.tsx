import type { EventDetail } from '@/types/event';
import { cn } from '@/utils/cn';

export function EventAbout({ about }: { about: EventDetail['about'] }) {
  return (
    <section>
      <h2 className="border-b border-(--border-subtle) pb-2.5 text-sm font-semibold text-(--text-secondary)">
        {about.heading}
      </h2>

      <div className="pt-4 text-base leading-6 text-(--text-primary)">
        {about.blocks.map((block, idx) => {
          const Block = block.type === 'subheading' ? 'h3' : 'p';
          // A paragraph sits flush under its subheading.
          const followsSubheading = about.blocks[idx - 1]?.type === 'subheading';

          return (
            <Block key={block.id} className={cn(idx > 0 && !followsSubheading && 'mt-5')}>
              {block.segments.map((segment, segmentIdx) => {
                const segmentClassName = cn(segment.bold && 'font-semibold');

                if (segment.href) {
                  return (
                    <a
                      key={segmentIdx}
                      href={segment.href}
                      target="_blank"
                      rel="noreferrer"
                      className={cn(
                        'text-(--text-secondary) max-md:py-3 underline decoration-black/15 underline-offset-4',
                        segmentClassName,
                      )}
                    >
                      {segment.text}
                    </a>
                  );
                }

                return (
                  <span key={segmentIdx} className={segmentClassName}>
                    {segment.text}
                  </span>
                );
              })}
            </Block>
          );
        })}
      </div>
    </section>
  );
}
