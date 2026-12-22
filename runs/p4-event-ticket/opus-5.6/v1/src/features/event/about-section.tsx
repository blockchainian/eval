import type { EventAboutBlock, EventDetail, EventRichTextSegment } from '@/types/event';
import { cn } from '@/utils/cn';

export function AboutSection({ about }: Pick<EventDetail, 'about'>) {
  return (
    <section aria-labelledby="about-heading" className="border-t border-hairline pt-5">
      <h2 id="about-heading" className="text-sm font-medium text-ink-muted">
        {about.heading}
      </h2>

      <div className="mt-4 flex max-w-[66ch] flex-col gap-4 leading-relaxed">
        {about.blocks.map((block) => (
          <AboutBlock key={block.id} block={block} />
        ))}
      </div>
    </section>
  );
}

function AboutBlock({ block }: { block: EventAboutBlock }) {
  const blockContent = block.segments.map((segment, segmentIndex) => (
    <RichTextSegment key={segmentIndex} segment={segment} />
  ));

  if (block.type === 'subheading') {
    return <h3 className="text-lg leading-snug font-bold tracking-tight">{blockContent}</h3>;
  }

  return <p>{blockContent}</p>;
}

function RichTextSegment({ segment }: { segment: EventRichTextSegment }) {
  if (segment.href) {
    return (
      <a
        href={segment.href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          'rounded-sm underline decoration-neutral-400 underline-offset-3 transition-colors hover:decoration-ink focus-ring inline-tap-target',
          segment.bold && 'font-bold',
        )}
      >
        {segment.text}
      </a>
    );
  }

  if (segment.bold) {
    return <strong className="font-bold">{segment.text}</strong>;
  }

  return segment.text;
}
