import type { EventDetail } from '@/types/event';

export function EventAbout({ heading, blocks }: EventDetail['about']) {
  return (
    <section id="about" className="event-about" aria-labelledby="about-heading">
      <h2 id="about-heading">{heading}</h2>
      <div className="about-copy">
        {blocks.map(({ id, type, segments }) => {
          const Tag = type === 'subheading' ? 'h3' : 'p';

          return (
            <Tag key={id}>
              {segments.map(({ text, href, bold }, index) => {
                const content = bold && type !== 'subheading' ? <strong>{text}</strong> : text;
                return href
                  ? <a key={index} href={href} target="_blank" rel="noopener noreferrer">{content}</a>
                  : <span key={index}>{content}</span>;
              })}
            </Tag>
          );
        })}
      </div>
    </section>
  );
}
