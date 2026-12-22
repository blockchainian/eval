'use client';

import { useEffect, useRef } from 'react';
import type { EventRegistration } from '@/types/event';

/**
 * Takes focus when the status changes, because the control that triggered the
 * change is removed from the card along with the previous state.
 */
export function RegistrationStatusHeading({
  status,
}: {
  status: EventRegistration['status'];
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const announcedStatusRef = useRef(status);

  useEffect(() => {
    if (announcedStatusRef.current !== status) {
      announcedStatusRef.current = status;
      headingRef.current?.focus();
    }
  }, [status]);

  return (
    <h2
      ref={headingRef}
      tabIndex={-1}
      className="mb-px mt-[11px] text-[22px] leading-7 font-semibold tracking-tight outline-none"
    >
      {status === 'cancelled' ? 'Registration Cancelled' : 'You’re In'}
    </h2>
  );
}
