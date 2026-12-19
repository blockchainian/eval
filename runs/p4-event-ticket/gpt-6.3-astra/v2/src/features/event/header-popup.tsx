'use client';

import { useState, type ReactNode } from 'react';
import { Bell, Menu, Search } from 'lucide-react';
import Link from 'next/link';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import { Popup } from './popup';

const icons = { Search, Menu, Notifications: Bell };

export function HeaderPopup({
  title,
  eventTitle,
  children,
}: {
  title: keyof typeof icons;
  eventTitle?: string;
  children?: ReactNode;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const Icon = icons[title];

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        setQuery('');
      }}
    >
      <DialogTrigger aria-label={title} className={title === 'Menu' ? 'md:hidden!' : ''}>
        <Icon size={19} />
      </DialogTrigger>
      <Popup title={title}>
        {eventTitle && (
          <div className="grid gap-3">
            <input
              type="search"
              aria-label="Search events"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {eventTitle.toLowerCase().includes(query.trim().toLowerCase()) ? (
              <Link
                href="/"
                onClick={() => setOpen(false)}
                className="flex items-center font-medium"
              >
                {eventTitle}
              </Link>
            ) : (
              <p role="status">No matching events</p>
            )}
          </div>
        )}
        {children && (
          <div
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest('a')) {
                setOpen(false);
              }
            }}
          >
            {children}
          </div>
        )}
      </Popup>
    </Dialog>
  );
}
