import type { EventDetail } from '@/types/event';

export function AboutEvent({ about }: { about: EventDetail['about'] }) {
  return (
    <section className="border-t border-(--border-subtle) pt-4">
      <h2 className="mb-4 text-sm font-semibold text-(--text-secondary)">{about.heading}</h2>
      <div className="max-w-[66ch] space-y-4 text-[15px] leading-relaxed tracking-[-0.01em]">
        {about.blocks.map(({ id, type, segments }) => {
          const Block = type === 'subheading' ? 'h3' : 'p';
          return (
            <Block key={id} className={type === 'subheading' ? 'font-bold' : undefined}>
              {segments.map(({ href, bold, text }, index) => {
                const content = bold ? <strong>{text}</strong> : text;
                if (!href) {
                  return <span key={index}>{content}</span>;
                }

                return (
                  <a key={index} href={href} target="_blank" rel="noopener noreferrer"
                    className="underline underline-offset-2 hover:decoration-2 max-md:py-3">
                    {content}
                  </a>
                );
              })}
            </Block>
          );
        })}
      </div>
    </section>
  );
}
