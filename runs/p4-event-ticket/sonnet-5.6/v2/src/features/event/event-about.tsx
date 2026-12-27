import type { EventAboutBlock, EventDetail } from '@/types/event';

export function EventAbout({ about }: { about: EventDetail['about'] }) {
  return (
    <section aria-labelledby="event-about-heading">
      <h2
        id="event-about-heading"
        className="border-b border-hairline pb-2.5 text-sm font-semibold text-secondary"
      >
        {about.heading}
      </h2>

      <div className="mt-4 text-base leading-6 break-words">
        {about.blocks.map((block) => (
          <EventAboutParagraph key={block.id} block={block} />
        ))}
      </div>
    </section>
  );
}

function EventAboutParagraph({ block }: { block: EventAboutBlock }) {
  // A subheading sits directly on top of the paragraph it introduces.
  const BlockTag = block.type === 'subheading' ? 'h3' : 'p';

  return (
    <BlockTag className={block.type === 'subheading' ? 'font-semibold' : 'mb-5'}>
      {block.segments.map((segment, idx) => {
        const segmentClassName = segment.bold ? 'font-semibold' : undefined;
        if (segment.href) {
          return (
            <a
              key={idx}
              href={segment.href}
              target="_blank"
              rel="noreferrer"
              className="border-b border-hairline text-secondary hover:text-primary"
            >
              {segment.text}
            </a>
          );
        }
        return (
          <span key={idx} className={segmentClassName}>
            {segment.text}
          </span>
        );
      })}
    </BlockTag>
  );
}
