import type { EventAboutBlock, EventRichTextSegment } from '@/types/event';

interface AboutEventProps {
  heading: string;
  blocks: EventAboutBlock[];
}

export function AboutEvent({ heading, blocks }: AboutEventProps) {
  return (
    <section aria-labelledby="about-event-heading" className="border-t border-hairline pt-5">
      <h2 id="about-event-heading" className="mb-4 text-sm font-semibold text-ink-secondary">
        {heading}
      </h2>
      <div className="max-w-[66ch] space-y-4 text-[15px] leading-relaxed text-ink">
        {blocks.map((block) =>
          block.type === 'subheading' ? (
            <h3 key={block.id} className="pt-1 font-semibold text-ink">
              {block.segments.map((segment, index) => (
                <RichText key={index} segment={segment} />
              ))}
            </h3>
          ) : (
            <p key={block.id}>
              {block.segments.map((segment, index) => (
                <RichText key={index} segment={segment} />
              ))}
            </p>
          ),
        )}
      </div>
    </section>
  );
}

function RichText({ segment }: { segment: EventRichTextSegment }) {
  const content = segment.bold ? <strong className="font-semibold">{segment.text}</strong> : segment.text;

  if (!segment.href) {
    return content;
  }

  return (
    <a
      href={segment.href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline decoration-neutral-400 max-md:py-[13px] underline-offset-[3px] transition-colors hover:decoration-ink"
    >
      {content}
    </a>
  );
}
