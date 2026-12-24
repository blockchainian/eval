import type { EventDetail } from '@/types/event';

export function AboutEvent({ about }: { about: EventDetail['about'] }) {
  return (
    <section id="about" aria-labelledby="about-title" className="border-t border-(--border-subtle) pt-4">
      <h2 id="about-title" className="mb-3 text-sm font-semibold">{about.heading}</h2>
      <div className="grid max-w-[66ch] gap-3 text-sm leading-relaxed text-(--text-secondary)">
        {about.blocks.map((block) => {
          const Block = block.type === 'subheading' ? 'h3' : 'p';

          return (
            <Block key={block.id} className={block.type === 'subheading' ? 'font-semibold text-(--text-primary)' : undefined}>
              {block.segments.map((segment, index) => {
                const content = segment.bold ? <strong>{segment.text}</strong> : segment.text;

                return segment.href ? (
                  <a key={index} href={segment.href} target="_blank" rel="noopener noreferrer" className="font-medium text-(--text-primary) underline underline-offset-2 max-md:relative max-md:after:absolute max-md:after:inset-x-0 max-md:after:top-1/2 max-md:after:h-11 max-md:after:-translate-y-1/2">
                    {content}
                  </a>
                ) : <span key={index}>{content}</span>;
              })}
            </Block>
          );
        })}
      </div>
    </section>
  );
}
