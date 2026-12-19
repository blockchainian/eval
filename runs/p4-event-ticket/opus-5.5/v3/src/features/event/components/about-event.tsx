import type { EventAboutBlock, EventRichTextSegment } from '@/types/event';
import { cn } from '@/utils/cn';

type AboutEventProps = {
  heading: string;
  blocks: EventAboutBlock[];
  className?: string;
};

export function AboutEvent({ heading, blocks, className }: AboutEventProps) {
  return (
    <section aria-labelledby="about-heading" className={cn('border-t border-hairline pt-4', className)}>
      <h2 id="about-heading" className="text-sm font-semibold text-ink">
        {heading}
      </h2>
      <div className="mt-3 flex max-w-[66ch] flex-col gap-3 text-[15px] leading-relaxed text-ink">
        {blocks.map((block) =>
          block.type === 'subheading' ? (
            <h3 key={block.id} className="pt-1 font-semibold text-ink">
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
    const content = segment.bold ? <strong className="font-semibold">{segment.text}</strong> : segment.text;
    if (!segment.href) {
      return <span key={index}>{content}</span>;
    }

    return (
      <a
        key={index}
        href={segment.href}
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-ink-tertiary underline-offset-2 transition-colors hover:decoration-ink"
      >
        {content}
      </a>
    );
  });
}
