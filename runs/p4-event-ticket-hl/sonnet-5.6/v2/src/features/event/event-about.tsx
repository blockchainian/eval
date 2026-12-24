import type { EventAboutBlock, EventDetail } from '@/types/event';

export function EventAbout({ heading, blocks }: EventDetail['about']) {
  return (
    <section aria-labelledby="about-event-heading">
      <h2 id="about-event-heading" className="border-b border-line pb-3 text-base font-semibold text-muted">
        {heading}
      </h2>

      <div className="mt-4 text-base leading-6">
        {blocks.map((block, blockIndex) => {
          // A subheading sits directly on top of the paragraph it introduces
          const followsSubheading = blocks[blockIndex - 1]?.type === 'subheading';
          return <AboutBlock key={block.id} block={block} spacingClassName={followsSubheading ? '' : 'mt-5 first:mt-0'} />;
        })}
      </div>
    </section>
  );
}

function AboutBlock({ block, spacingClassName }: { block: EventAboutBlock; spacingClassName: string }) {
  const BlockTag = block.type === 'subheading' ? 'h3' : 'p';

  return (
    <BlockTag className={spacingClassName}>
      {block.segments.map((segment, segmentIndex) => {
        if (segment.href) {
          return (
            <a key={segmentIndex} href={segment.href} className="text-muted underline decoration-line underline-offset-4">
              {segment.text}
            </a>
          );
        }
        return (
          <span key={segmentIndex} className={segment.bold ? 'font-semibold' : undefined}>
            {segment.text}
          </span>
        );
      })}
    </BlockTag>
  );
}
