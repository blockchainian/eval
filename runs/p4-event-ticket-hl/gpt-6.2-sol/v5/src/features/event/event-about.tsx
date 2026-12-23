import { Fragment } from 'react';
import type { EventDetail } from '@/types/event';

export function EventAbout({ about }: { about: EventDetail['about'] }) {
  return (
    <section aria-labelledby="event-about">
      <h2 id="event-about" className="mb-4 border-b border-black/8 pb-2 text-sm font-semibold text-[var(--text-secondary)]">{about.heading}</h2>
      <div className="leading-6">
        {about.blocks.map((block, index) => {
          const segments = block.segments.map((segment, segmentIndex) => {
            const content = segment.bold ? <strong>{segment.text}</strong> : segment.text;
            return (
              <Fragment key={segmentIndex}>
                {segment.href
                  ? <a href={segment.href} className="text-[var(--text-secondary)] underline decoration-black/20 underline-offset-4 max-md:inline-flex max-md:min-h-11 max-md:items-center">{content}</a>
                  : content}
              </Fragment>
            );
          });

          if (block.type === 'subheading') {
            return <h3 key={block.id} className="mt-5 font-semibold">{segments}</h3>;
          }

          const followsHeading = about.blocks[index - 1]?.type === 'subheading';
          return <p key={block.id} className={index > 0 && !followsHeading ? 'mt-5' : undefined}>{segments}</p>;
        })}
      </div>
    </section>
  );
}
