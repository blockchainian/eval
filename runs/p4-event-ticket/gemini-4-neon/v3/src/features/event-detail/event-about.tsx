import type { EventAboutBlock, EventDetail } from '@/types/event';

interface EventAboutProps {
  about: EventDetail['about'];
}

export function EventAbout({ about }: EventAboutProps) {
  return (
    <section aria-labelledby="about-event-heading" className="pt-2">
      <h2
        id="about-event-heading"
        className="border-b border-[rgba(19,21,23,0.08)] pb-2.5 text-[13px] font-semibold text-[#5c6168]"
      >
        {about.heading}
      </h2>

      <div className="mt-4 space-y-4 text-[15px] leading-[1.6] text-[#131517]">
        {about.blocks.map((block) => (
          <EventAboutBlockItem key={block.id} block={block} />
        ))}
      </div>
    </section>
  );
}

function EventAboutBlockItem({ block }: { block: EventAboutBlock }) {
  if (block.type === 'subheading') {
    return (
      <h3 className="pt-1 text-[15px] leading-[1.45] font-bold text-[#131517]">
        {block.segments.map((segment, idx) => (
          <span key={idx}>{segment.text}</span>
        ))}
      </h3>
    );
  }

  return (
    <p className="text-[15px] leading-[1.6] text-[#131517]">
      {block.segments.map((segment, idx) => {
        if (segment.href) {
          return (
            <a
              key={idx}
              href={segment.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#5c6168] underline decoration-[rgba(19,21,23,0.28)] underline-offset-[3px] transition-colors hover:text-[#131517] hover:decoration-[#131517]"
            >
              {segment.text}
            </a>
          );
        }

        if (segment.bold) {
          return (
            <strong key={idx} className="font-semibold text-[#131517]">
              {segment.text}
            </strong>
          );
        }

        return <span key={idx}>{segment.text}</span>;
      })}
    </p>
  );
}
