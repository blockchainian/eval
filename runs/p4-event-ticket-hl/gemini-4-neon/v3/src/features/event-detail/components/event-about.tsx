import type { EventDetail } from '@/types/event';

interface EventAboutProps {
  about: EventDetail['about'];
}

export function EventAbout({ about }: EventAboutProps) {
  return (
    <section aria-labelledby="about-event-heading" className="mt-8">
      <h2
        id="about-event-heading"
        className="border-b border-black/[0.08] pb-2.5 text-[13.5px] font-semibold text-[#5c6168]"
      >
        {about.heading}
      </h2>

      <div className="mt-4 space-y-3.5 text-[15px] leading-[1.6] text-[#131517]">
        {about.blocks.map((block) => {
          if (block.type === 'subheading') {
            return (
              <h3
                key={block.id}
                className="pt-1.5 text-[15.5px] leading-snug font-bold text-[#131517]"
              >
                {block.segments.map((segment, index) => (
                  <span key={`${block.id}-${index}`}>{segment.text}</span>
                ))}
              </h3>
            );
          }

          return (
            <p key={block.id} className="text-[15px] leading-[1.6] text-[#131517]">
              {block.segments.map((segment, index) => {
                const key = `${block.id}-${index}`;
                if (segment.href) {
                  return (
                    <a
                      key={key}
                      href={segment.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#3f444b] underline decoration-black/30 underline-offset-[3px] transition-colors hover:text-[#131517] hover:decoration-black/70"
                    >
                      {segment.text}
                    </a>
                  );
                }

                if (segment.bold) {
                  return (
                    <strong key={key} className="font-semibold">
                      {segment.text}
                    </strong>
                  );
                }

                return <span key={key}>{segment.text}</span>;
              })}
            </p>
          );
        })}
      </div>
    </section>
  );
}
