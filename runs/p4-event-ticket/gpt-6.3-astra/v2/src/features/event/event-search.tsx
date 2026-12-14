'use client';

import { Search, X } from 'lucide-react';
import { useState } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger, DialogClose } from '@/components/ui/dialog';

export function EventSearch({ title, city }: { title: string; city: string }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const matches = [title, city].some(value => value.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="search" aria-label="Search"><Search /></DialogTrigger>
      <DialogContent>
        <DialogTitle>Search Events</DialogTitle>
        <DialogClose aria-label="Close" className="close"><X size={18} /></DialogClose>
        <input type="search" aria-label="Search events" className="my-4 w-full rounded-lg border p-3"
          value={query} onChange={event => setQuery(event.target.value)} />
        {matches ? <a onClick={() => setOpen(false)} className="block py-3 font-medium" href="#event">{title}</a> : <p>No events found.</p>}
      </DialogContent>
    </Dialog>
  );
}
