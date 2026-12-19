import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import type { EventDetail } from '@/types/event';
import { Subscribe } from './preferences';
import { MessageDialog } from './message-dialog';

export function Community({ event }: { event: EventDetail }) {
  const { presentedBy: community, hostedBy, going } = event;

  return (
    <aside className="community min-w-0">
      <section>
        <div className="flex items-center gap-3">
          <Image src={community.logoUrl} alt="" width={42} height={42} className="rounded-xl" />
          <a
            href={community.websiteUrl}
            className="mr-auto grid content-center"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="secondary text-xs">Presented by</span>
            <strong className="flex items-center gap-1 text-base">
              {community.name}
              <ChevronRight size={15} />
            </strong>
          </a>
          <Subscribe subscribed={community.isSubscribed} />
        </div>
        <p className="secondary mt-3">{community.description}</p>
        <a
          className="secondary mt-2 inline-flex items-center"
          aria-label={community.name + ' website'}
          href={community.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Globe size={18} />
        </a>
      </section>
      <section>
        <h2>Hosted By</h2>
        {hostedBy.map((host) => (
          <div key={host.id} className="mt-2 flex min-h-8 items-center gap-2.5 font-medium">
            <Image src={host.avatarUrl} width={28} height={28} alt="" className="rounded-full" />
            {host.name}
            {host.socialLinks.x && (
              <a
                className="secondary ml-auto grid place-items-center"
                href={host.socialLinks.x}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={host.name + ' on X'}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    d="M1 1h4.4l3.5 4.8L13 1h1.7L9.6 6.9 15.5 15h-4.4L7 9.5 2.3 15H.6l5.7-6.6Zm2.4 1.2 8.3 11.6H13L4.8 2.2Z"
                  />
                </svg>
              </a>
            )}
          </div>
        ))}
      </section>
      <section>
        <h2>{going.totalCount} Going</h2>
        <div className="my-3 flex -space-x-2">
          {going.featured.map((person) => (
            <Image
              key={person.id}
              src={person.avatarUrl}
              alt={person.name}
              width={32}
              height={32}
              className="rounded-full ring-2 ring-[var(--surface-canvas)]"
            />
          ))}
        </div>
        <p className="secondary">{going.summaryText}</p>
      </section>
      <div className="secondary flex flex-col items-start gap-2 font-medium">
        <MessageDialog kind="contact" />
        <MessageDialog kind="report" />
      </div>
    </aside>
  );
}
