'use client';

import { Search, X } from 'lucide-react';
import { useState } from 'react';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export function EventSearch({ title, className }: { title: string; className: string }) {
  const [query, setQuery] = useState('');
  const matches = title.toLowerCase().includes(query.trim().toLowerCase());

  return (
    <Dialog onOpenChange={() => setQuery('')}>
      <DialogTrigger aria-label="Search" className={className}><Search size={19} /></DialogTrigger>
      <DialogContent>
        <div className="flex items-center justify-between">
          <DialogTitle>Search events</DialogTitle>
          <DialogClose aria-label="Close search" className="grid place-items-center"><X size={18} /></DialogClose>
        </div>
        <input type="search" aria-label="Search events" value={query} onChange={event => setQuery(event.target.value)}
          className="my-3 w-full rounded-lg border border-neutral-400 p-2" />
        {matches ? (
          <DialogClose className="w-full rounded-lg bg-black/5 p-3 text-left text-sm font-medium hover:bg-black/10"
            onClick={() => document.querySelector('h1')?.scrollIntoView()}>
            {title}
          </DialogClose>
        ) : <p role="status" className="text-sm">No matching events</p>}
      </DialogContent>
    </Dialog>
  );
}
