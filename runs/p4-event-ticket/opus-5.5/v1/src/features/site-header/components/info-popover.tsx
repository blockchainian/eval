'use client';

import type { ReactNode } from 'react';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover';

interface InfoPopoverProps {
  trigger: ReactNode;
  triggerClassName: string;
  triggerLabel?: string;
  title: string;
  description: string;
  align?: 'start' | 'center' | 'end';
}

export function InfoPopover({
  trigger,
  triggerClassName,
  triggerLabel,
  title,
  description,
  align = 'end',
}: InfoPopoverProps) {
  return (
    <Popover>
      <PopoverTrigger aria-label={triggerLabel} className={triggerClassName}>
        {trigger}
      </PopoverTrigger>
      <PopoverContent align={align}>
        <PopoverTitle className="font-semibold text-ink">{title}</PopoverTitle>
        <PopoverDescription className="mt-1 leading-relaxed text-ink-secondary">
          {description}
        </PopoverDescription>
      </PopoverContent>
    </Popover>
  );
}
