import type { EventDetail } from '@/types/event';

export function AboutEvent({ about }: { about: EventDetail['about'] }) {
  return (
    <section className="event-about">
      <h2>{about.heading}</h2>
      {about.blocks.map((block) => {
        const Tag = block.type === 'subheading' ? 'h3' : 'p';

        return <Tag key={block.id}>{block.segments.map((segment, index) => {
          const content = segment.bold ? <strong>{segment.text}</strong> : segment.text;

          if (segment.href) {
            return <a key={index} href={segment.href} target="_blank" rel="noopener noreferrer">{content}</a>;
          }

          return <span key={index}>{content}</span>;
        })}</Tag>;
      })}
    </section>
  );
}
