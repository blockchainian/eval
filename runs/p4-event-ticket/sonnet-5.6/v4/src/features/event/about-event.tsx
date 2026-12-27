import type { EventAboutBlock, EventDetail, EventRichTextSegment } from '@/types/event';
import { cn } from '@/utils/cn';

export function AboutEvent({ about }: { about: EventDetail['about'] }) {
  return (
    <section>
      <h2 className="border-b border-subtle pb-2.5 text-sm font-medium text-secondary">
        {about.heading}
      </h2>

      <div className="mt-4 text-base leading-6 break-words">
        {about.blocks.map((block, idx) => (
          <AboutBlock
            key={block.id}
            aboutBlock={block}
            // A paragraph sits directly under its subheading.
            isSpaced={idx > 0 && about.blocks[idx - 1].type !== 'subheading'}
          />
        ))}
      </div>
    </section>
  );
}

function AboutBlock({ aboutBlock, isSpaced }: { aboutBlock: EventAboutBlock; isSpaced: boolean }) {
  const BlockTag = aboutBlock.type === 'subheading' ? 'h3' : 'p';

  return (
    <BlockTag className={cn(isSpaced && 'mt-5', aboutBlock.type === 'subheading' && 'font-semibold')}>
      {aboutBlock.segments.map((segment, idx) => (
        <AboutSegment key={idx} richTextSegment={segment} />
      ))}
    </BlockTag>
  );
}

function AboutSegment({ richTextSegment }: { richTextSegment: EventRichTextSegment }) {
  const { text, href, bold } = richTextSegment;
  const segmentText = bold ? <strong className="font-semibold">{text}</strong> : text;

  if (!href) {
    return segmentText;
  }

  // Vertical padding enlarges the inline tap area on touch layouts without moving the text.
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-secondary underline decoration-subtle decoration-2 underline-offset-4 hover:text-primary max-md:py-3.5"
    >
      {segmentText}
    </a>
  );
}
