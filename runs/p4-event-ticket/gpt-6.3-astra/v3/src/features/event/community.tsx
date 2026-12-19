import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';
import { ActionDialog, Subscribe } from './controls';

const section = 'border-t border-(--border-subtle) pt-4';
const iconLink = 'grid size-8 place-items-center rounded-full hover:bg-black/5 active:bg-black/10';
const utility = 'w-fit font-medium hover:text-black hover:underline';

export function Community({ event }: { event: EventDetail }) {
  const { presentedBy: community, hostedBy, going } = event;

  return (
    <aside id="community" className="min-w-0 space-y-6 text-sm text-(--text-secondary)">
      <section>
        <div className="flex items-center justify-between gap-2">
          <a href={community.websiteUrl} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3">
            <Image src={community.logoUrl} alt="" width={44} height={44} className="rounded-xl" />
            <div>
              <p className="text-xs">Presented by</p>
              <h2 className="flex items-center gap-1 text-base font-semibold text-(--text-primary) group-hover:underline">
                {community.name}<ChevronRight size={15} />
              </h2>
            </div>
          </a>
          <Subscribe subscribed={community.isSubscribed} />
        </div>
        <p className="mt-3 leading-relaxed">{community.description}</p>
        <a className={`mt-2 -ml-2 ${iconLink}`} aria-label={`${community.name} website`}
          href={community.websiteUrl} target="_blank" rel="noopener noreferrer">
          <Globe size={17} />
        </a>
      </section>
      <section className={section}>
        <h2 className="mb-3 font-semibold">Hosted By</h2>
        <ul className="space-y-2">
          {hostedBy.map(host => (
            <li key={host.id} className="flex items-center gap-2.5">
              <Image src={host.avatarUrl} alt="" width={28} height={28} className="rounded-full" />
              <span className="font-medium text-(--text-primary)">{host.name}</span>
              {host.socialLinks.x && (
                <a href={host.socialLinks.x} target="_blank" rel="noopener noreferrer"
                  aria-label={`${host.name} on X`} className={`ml-auto ${iconLink}`}>
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
                    <path d="M1.5 1.5h3.8l9.2 13h-3.8zM14 1.5 8.8 7.4M7 9.1l-5 5.4" />
                  </svg>
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className={section}>
        <h2 className="font-semibold">{going.totalCount} Going</h2>
        <div className="mt-4 mb-3 flex -space-x-2">
          {going.featured.map(person => (
            <Image key={person.id} src={person.avatarUrl} alt={person.name} width={32} height={32}
              className="rounded-full ring-2 ring-(--surface-canvas)" />
          ))}
        </div>
        <p>{going.summaryText}</p>
      </section>
      <div className="flex flex-col items-start gap-3">
        <ActionDialog kind="contact" className={utility}>Contact the Host</ActionDialog>
        <ActionDialog kind="report" className={utility}>Report Event</ActionDialog>
      </div>
    </aside>
  );
}
