import { SectionHeading } from '@/components/section-heading';
import type { EventAboutBlock, EventRichTextSegment } from '@/types/event';

interface AboutEventProps {
  heading: string;
  blocks: EventAboutBlock[];
}

export function AboutEvent({ heading, blocks }: AboutEventProps) {
  return (
    <section aria-labelledby="about-event-heading" className="flex flex-col gap-3">
      <SectionHeading id="about-event-heading">{heading}</SectionHeading>
      <div className="flex max-w-[66ch] flex-col gap-3 text-[15px] leading-relaxed text-fg">
        {blocks.map((block) =>
          block.type === 'subheading' ? (
            <h3 key={block.id} className="pt-1 font-bold text-fg">
              <RichText segments={block.segments} />
            </h3>
          ) : (
            <p key={block.id}>
              <RichText segments={block.segments} />
            </p>
          ),
        )}
      </div>
    </section>
  );
}

function RichText({ segments }: { segments: EventRichTextSegment[] }) {
  return segments.map((segment, index) => {
    const text = segment.bold ? <strong>{segment.text}</strong> : segment.text;

    if (!segment.href) {
      return <span key={index}>{text}</span>;
    }

    return (
      <a
        key={index}
        href={segment.href}
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-fg/40 max-md:py-3 underline-offset-2 transition-colors hover:decoration-fg"
      >
        {text}
      </a>
    );
  });
}
