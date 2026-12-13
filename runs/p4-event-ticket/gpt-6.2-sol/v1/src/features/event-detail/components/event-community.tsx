import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { FormDialog } from '@/features/event-detail/components/form-dialog';
import { SubscribeButton } from '@/features/event-detail/components/subscribe-button';
import type { EventDetail } from '@/types/event';

export function EventCommunity({ presentedBy, hostedBy, going }: Pick<EventDetail, 'presentedBy' | 'hostedBy' | 'going'>) {
  return (
    <aside className="community" aria-label="Event community">
      <section className="presenter" aria-labelledby="presented-label">
        <div className="presenter-row">
          <a className="community-link" href={presentedBy.websiteUrl} target="_blank" rel="noopener noreferrer">
            <Image className="community-logo" src={presentedBy.logoUrl} width={42} height={42} alt="" />
            <span>
              <span className="presented-label" id="presented-label">Presented by</span>
              <strong>{presentedBy.name} <ChevronRight size={13} /></strong>
            </span>
          </a>
          <SubscribeButton subscribed={presentedBy.isSubscribed} />
        </div>
        <p>{presentedBy.description}</p>
        <a className="quiet-icon website-link" href={presentedBy.websiteUrl} target="_blank" rel="noopener noreferrer" aria-label="Community website" title="Community website"><Globe size={16} /></a>
      </section>
      <section className="rail-section" aria-labelledby="hosted-title">
        <h2 className="section-label" id="hosted-title">Hosted By</h2>
        <ul className="host-list">
          {hostedBy.map((host) => (
            <li key={host.id}>
              <Image className="avatar" src={host.avatarUrl} width={27} height={27} alt="" />
              <span>{host.name}</span>
              {host.socialLinks.x && (
                <a className="quiet-icon host-social" href={host.socialLinks.x} target="_blank" rel="noopener noreferrer" aria-label={host.name + ' on X'}>
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23 22h-6.2l-4.9-7.4L5.4 22H2.3l7.3-8.4L2 2h6.4l4.5 6.9L18.9 2Zm-1.1 18h1.7L7.4 3.9H5.5L17.8 20Z" /></svg>
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className="rail-section" aria-labelledby="going-title">
        <h2 className="section-label tabular-nums" id="going-title">{going.totalCount} Going</h2>
        <Modal
          title={going.totalCount + ' Going'}
          triggerProps={{ className: 'attendee-stack', 'aria-label': 'View attendees' }}
          trigger={going.featured.map((attendee) => <Image className="avatar" src={attendee.avatarUrl} width={32} height={32} alt={attendee.name} key={attendee.id} />)}
        >
          <ul className="attendee-list">
            {going.featured.map((attendee) => (
              <li key={attendee.id}><Image className="avatar" src={attendee.avatarUrl} width={32} height={32} alt="" />{attendee.name}</li>
            ))}
          </ul>
        </Modal>
        <p className="going-caption">{going.summaryText}</p>
      </section>
      <div className="utility-links"><FormDialog kind="contact" /><FormDialog kind="report" /></div>
    </aside>
  );
}
