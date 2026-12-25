import { SectionHeading } from '@/components/ui/section-heading';
import type { EventAboutBlock, EventDetail, EventRichTextSegment } from '@/types/event';
import { cn } from '@/utils/cn';

export function EventAbout({ about }: { about: EventDetail['about'] }) {
  return (
    <section className="mt-6 max-md:mt-8">
      <SectionHeading>{about.heading}</SectionHeading>

      <div className="mt-4 leading-6 [overflow-wrap:anywhere]">
        {about.blocks.map((block, index) => (
          <AboutBlock
            key={block.id}
            block={block}
            className={getBlockSpacing(about.blocks[index - 1])}
          />
        ))}
      </div>
    </section>
  );
}

function getBlockSpacing(previousBlock: EventAboutBlock | undefined): string {
  if (!previousBlock || previousBlock.type === 'subheading') {
    return 'mt-0';
  }

  return 'mt-5';
}

function AboutBlock({ block, className }: { block: EventAboutBlock; className: string }) {
  const segments = block.segments.map((segment, index) => (
    <AboutSegment key={index} segment={segment} />
  ));

  if (block.type === 'subheading') {
    return <h3 className={cn('font-semibold', className)}>{segments}</h3>;
  }

  return <p className={className}>{segments}</p>;
}

function AboutSegment({ segment }: { segment: EventRichTextSegment }) {
  if (segment.href) {
    return (
      <a
        href={segment.href}
        target="_blank"
        rel="noreferrer"
        className="text-[#64686c] underline decoration-[#d3d5d8] underline-offset-[5px] hover:text-[var(--text-primary)] max-md:py-3"
      >
        {segment.text}
      </a>
    );
  }

  if (segment.bold) {
    return <strong className="font-semibold">{segment.text}</strong>;
  }

  return segment.text;
}
