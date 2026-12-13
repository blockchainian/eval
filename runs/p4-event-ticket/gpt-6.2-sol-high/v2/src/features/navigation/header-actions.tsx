'use client';

import Image from 'next/image';
import { ArrowUpRight, Bell, Plus, Search } from 'lucide-react';
import { useRef, useState } from 'react';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { DialogHeading } from '@/components/ui/dialog-heading';
import type { ViewerProfile } from '@/types/event';

export function HeaderActions({
  avatarUrl,
  name,
  email,
  unreadNotifications,
  eventTitle,
}: Pick<ViewerProfile, 'avatarUrl' | 'name' | 'email' | 'unreadNotifications'> & {
  eventTitle: string;
}) {
  const [query, setQuery] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const matches = eventTitle.toLowerCase().includes(query.trim().toLowerCase());
  const notifications = unreadNotifications === 0
    ? 'You’re all caught up.'
    : `${unreadNotifications} unread ${unreadNotifications === 1 ? 'notification' : 'notifications'}.`;

  return (
    <>
      <Dialog>
        <DialogTrigger className="create-event-control" aria-label="Create Event">
          <Plus size={17} aria-hidden="true" />
          <span>Create Event</span>
        </DialogTrigger>
        <DialogContent>
          <DialogHeading title="Create Event" description="Event creation is unavailable here." />
        </DialogContent>
      </Dialog>

      <Dialog onOpenChange={(open) => {
        if (open) {
          setQuery('');
        }
      }}>
        <DialogTrigger className="icon-control header-icon" aria-label="Search">
          <Search size={20} strokeWidth={1.8} aria-hidden="true" />
        </DialogTrigger>
        <DialogContent initialFocus={searchInput}>
          <DialogHeading title="Search" />
          <div className="dialog-form">
            <input
              type="search"
              ref={searchInput}
              aria-label="Search events"
              placeholder="Search events"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {matches ? (
              <DialogClose
                render={<a href="#event-title" />}
                nativeButton={false}
                className="search-result"
              >
                {eventTitle}<ArrowUpRight size={16} aria-hidden="true" />
              </DialogClose>
            ) : <p className="header-dialog-copy" role="status">No events found.</p>}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog>
        <DialogTrigger className="icon-control header-icon notification-control" aria-label="Notifications">
          <Bell size={20} strokeWidth={1.8} aria-hidden="true" />
          {unreadNotifications > 0 && <span aria-hidden="true" />}
        </DialogTrigger>
        <DialogContent>
          <DialogHeading title="Notifications" description={notifications} />
        </DialogContent>
      </Dialog>

      <Dialog>
        <DialogTrigger className="icon-control viewer-control" aria-label={`Profile for ${name}`}>
          <Image className="avatar" src={avatarUrl} alt="" width={32} height={32} />
        </DialogTrigger>
        <DialogContent>
          <DialogHeading title={name} description={email} />
        </DialogContent>
      </Dialog>
    </>
  );
}
