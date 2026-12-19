import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import type { EventDetail } from '@/types/event';
import { MessageDialog } from './message-dialog';
import { Subscription } from './subscription';

const section = 'border-t border-(--border-subtle) pt-4';
const external = { target: '_blank', rel: 'noopener noreferrer' };

export function Community({ event }: { event: EventDetail }) {
  const { presentedBy, hostedBy, going } = event;

  return (
    <aside className="space-y-5 text-sm text-(--text-secondary)">
      <section>
        <div className="flex flex-wrap items-center gap-2.5">
          <Image src={presentedBy.logoUrl} alt="" width={42} height={42} className="rounded-xl" />
          <a href={presentedBy.websiteUrl} {...external} className="flex flex-col justify-center hover:underline">
            <span className="text-xs">Presented by</span>
            <h2 className="flex items-center gap-1 font-semibold text-(--text-primary)">
              {presentedBy.name}<ChevronRight size={14} />
            </h2>
          </a>
          <Subscription subscribed={presentedBy.isSubscribed} />
        </div>
        <p className="mt-3 leading-[1.55]">{presentedBy.description}</p>
        <a href={presentedBy.websiteUrl} {...external} aria-label={presentedBy.name + ' website'}
          className="mt-2 flex w-fit items-center hover:text-black"><Globe size={17} /></a>
      </section>
      <section className={section}>
        <h2 className="mb-3 font-semibold">Hosted By</h2>
        <ul className="space-y-2.5">
          {hostedBy.map(host => (
            <li key={host.id} className="flex items-center gap-2.5 font-medium text-(--text-primary)">
              <Image src={host.avatarUrl} alt="" width={28} height={28} className="rounded-full" />
              {host.name}
              {host.socialLinks.x && (
                <a href={host.socialLinks.x} {...external} aria-label={host.name + ' on X'}
                  className="ml-auto grid size-7 place-items-center rounded-full hover:bg-black/5">
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
                    <path d="M1.5 1.5h3.6l9.4 13h-3.6zM1.5 14.5 6.9 8.3M9 6.8l5-5.3" />
                  </svg>
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className={section}>
        <h2 className="font-semibold">{going.totalCount} Going</h2>
        <ul className="my-3 flex -space-x-2">
          {going.featured.map(person => (
            <li key={person.id}>
              <Image src={person.avatarUrl} alt={person.name} width={34} height={34}
                className="rounded-full ring-2 ring-(--surface-canvas)" />
            </li>
          ))}
        </ul>
        <p>{going.summaryText}</p>
      </section>
      <div className="flex flex-col items-start gap-2 font-medium">
        <MessageDialog kind="contact" />
        <MessageDialog kind="report" />
      </div>
    </aside>
  );
}
