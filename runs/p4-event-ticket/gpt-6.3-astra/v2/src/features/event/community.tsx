import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import type { EventDetail } from '@/types/event';
import { Subscribe } from './subscribe';
import { MessageDialog } from './message-dialog';

export function Community({ event }: { event: EventDetail }) {
  const { presentedBy: group, hostedBy, going } = event;

  return (
    <aside id={event.featuredIn.href.slice(1)}>
      <div className="organizer">
        <a href={group.websiteUrl} target="_blank" rel="noopener noreferrer">
          <Image src={group.logoUrl} width={42} height={42} className="rounded-xl" alt="" />
          <div>
            <span>Presented by</span>
            <h2>{group.name} <ChevronRight size={16} /></h2>
          </div>
        </a>
        <Subscribe subscribed={group.isSubscribed} />
      </div>
      <p>{group.description}</p>
      <a className="website" href={group.websiteUrl} target="_blank" rel="noopener noreferrer"
        aria-label={group.name + ' website'}><Globe size={18} /></a>
      <section>
        <h2>Hosted By</h2>
        {hostedBy.map(({ id, name, avatarUrl, socialLinks }) => (
          <div key={id} className="host">
            <Image src={avatarUrl} width={28} height={28} alt="" />
            {name}
            {socialLinks.x && (
              <a href={socialLinks.x} target="_blank" rel="noopener noreferrer" aria-label={name + ' on X'}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18.9 2h3.4l-7.5 8.6L23.6 22h-6.9l-5.4-7.1L5.1 22H1.7l8-9.2L1.2 2h7.1l4.9 6.5zM17.7 20h1.9L7.3 3.9H5.2z" fillRule="evenodd" />
                </svg>
              </a>
            )}
          </div>
        ))}
      </section>
      <section>
        <h2 aria-live="polite">{going.totalCount} Going</h2>
        <div className="faces">
          {going.featured.map(person => (
            <Image key={person.id} src={person.avatarUrl} alt={person.name} width={36} height={36} />
          ))}
        </div>
        <p>{going.summaryText}</p>
      </section>
      <section className="utilities">
        <MessageDialog kind="contact" />
        <MessageDialog kind="report" />
      </section>
    </aside>
  );
}
