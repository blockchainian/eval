import { Section } from '@/components/ui/section';
import type { EventAboutBlock, EventDetail, EventRichTextSegment } from '@/types/event';

function RichTextSegment({ segment }: { segment: EventRichTextSegment }) {
  const text = segment.bold ? <strong className="font-semibold">{segment.text}</strong> : segment.text;

  if (!segment.href) {
    return text;
  }

  return (
    <a
      href={segment.href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline decoration-neutral-400 underline-offset-2 transition-colors hover:decoration-neutral-900 max-md:py-3"
    >
      {text}
    </a>
  );
}

function AboutBlock({ block }: { block: EventAboutBlock }) {
  const segments = block.segments.map((segment, segmentIndex) => (
    <RichTextSegment key={segmentIndex} segment={segment} />
  ));

  if (block.type === 'subheading') {
    return <h3 className="text-lg font-semibold tracking-tight">{segments}</h3>;
  }

  return <p>{segments}</p>;
}

export function AboutEvent({ heading, blocks }: EventDetail['about']) {
  return (
    <Section id="about-event" heading={heading}>
      <div className="flex max-w-[66ch] flex-col gap-4 text-base leading-relaxed">
        {blocks.map((block) => (
          <AboutBlock key={block.id} block={block} />
        ))}
      </div>
    </Section>
  );
}
