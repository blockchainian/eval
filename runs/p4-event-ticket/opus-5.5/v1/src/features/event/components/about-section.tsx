import type { EventAboutBlock, EventDetail, EventRichTextSegment } from '@/types/event';
import { cn } from '@/utils/cn';

function renderSegment(segment: EventRichTextSegment, index: number) {
  const className = cn(segment.bold && 'font-semibold text-ink');

  if (segment.href) {
    return (
      <a
        key={index}
        href={segment.href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          className,
          'text-ink underline decoration-ink/30 underline-offset-2 transition-colors hover:decoration-ink',
        )}
      >
        {segment.text}
      </a>
    );
  }

  if (segment.bold) {
    return (
      <strong key={index} className={className}>
        {segment.text}
      </strong>
    );
  }

  return <span key={index}>{segment.text}</span>;
}

function renderBlock(block: EventAboutBlock) {
  const content = block.segments.map(renderSegment);

  if (block.type === 'subheading') {
    return (
      <h3 key={block.id} className="pt-2 text-base font-semibold text-ink">
        {content}
      </h3>
    );
  }

  return <p key={block.id}>{content}</p>;
}

export function AboutSection({ about }: { about: EventDetail['about'] }) {
  return (
    <section aria-labelledby="about-heading" className="border-t border-line pt-4">
      <h2 id="about-heading" className="text-sm font-semibold text-ink">
        {about.heading}
      </h2>
      <div className="mt-3 flex max-w-[66ch] flex-col gap-3 text-[15px] leading-relaxed text-ink-secondary">
        {about.blocks.map(renderBlock)}
      </div>
    </section>
  );
}
