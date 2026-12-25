import type { EventAboutBlock, EventDetail, EventRichTextSegment } from '@/types/event';

export function AboutEvent({ about }: { about: EventDetail['about'] }) {
  return (
    <section aria-labelledby="about-event-heading" className="border-t border-hairline pt-4">
      <h2 id="about-event-heading" className="text-sm font-medium text-ink-secondary">
        {about.heading}
      </h2>

      <div className="mt-3 max-w-[66ch] space-y-4 text-base leading-relaxed text-ink">
        {about.blocks.map((block) => (
          <AboutBlock key={block.id} block={block} />
        ))}
      </div>
    </section>
  );
}

function AboutBlock({ block }: { block: EventAboutBlock }) {
  const segments = block.segments.map((segment, segmentIndex) => (
    <AboutSegment key={segmentIndex} segment={segment} />
  ));

  if (block.type === 'subheading') {
    return <h3 className="text-lg leading-snug font-bold tracking-tight">{segments}</h3>;
  }

  return <p>{segments}</p>;
}

function AboutSegment({ segment }: { segment: EventRichTextSegment }) {
  const segmentText = segment.bold ? <strong className="font-bold">{segment.text}</strong> : segment.text;

  if (!segment.href) {
    return segmentText;
  }

  return (
    <a
      href={segment.href}
      target="_blank"
      rel="noopener noreferrer"
      className="rounded-sm underline decoration-neutral-400 underline-offset-2 transition-colors outline-none hover:decoration-neutral-900 focus-visible:ring-2 focus-visible:ring-neutral-900/70 max-md:py-3.5"
    >
      {segmentText}
    </a>
  );
}
