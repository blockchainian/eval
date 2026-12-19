import { SectionHeading } from '@/features/event-detail/components/section-heading';
import type { EventAboutBlock, EventDetail, EventRichTextSegment } from '@/types/event';
import { cn } from '@/utils/cn';

function renderSegment(segment: EventRichTextSegment, index: number) {
  if (segment.href) {
    return (
      <a
        key={index}
        href={segment.href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-ink-secondary underline decoration-neutral-300 decoration-1 underline-offset-4 hover:decoration-current"
      >
        {segment.text}
      </a>
    );
  }

  return segment.bold ? <strong key={index}>{segment.text}</strong> : <span key={index}>{segment.text}</span>;
}

function renderBlock(block: EventAboutBlock, previous: EventAboutBlock | undefined) {
  const spacing = previous === undefined ? '' : previous.type === 'subheading' ? 'mt-0' : 'mt-5';

  if (block.type === 'subheading') {
    return (
      <h3 key={block.id} className={cn('font-semibold', spacing)}>
        {block.segments.map(renderSegment)}
      </h3>
    );
  }

  return (
    <p key={block.id} className={spacing}>
      {block.segments.map(renderSegment)}
    </p>
  );
}

export function EventAbout({ about }: Pick<EventDetail, 'about'>) {
  return (
    <section aria-labelledby="about-heading">
      <SectionHeading id="about-heading">{about.heading}</SectionHeading>
      <div className="mt-4 text-[15px] leading-6 text-ink">
        {about.blocks.map((block, index) => renderBlock(block, about.blocks[index - 1]))}
      </div>
    </section>
  );
}
