'use client';

import { useEffect, useRef } from 'react';
import type { EventRegistration } from '@/types/event';

const headingByStatus: Record<EventRegistration['status'], string> = {
  going: "You're In",
  cancelled: 'Registration Canceled',
};

/**
 * Takes focus when the status changes, because the control that changed it is removed
 * from the page. This also announces the new status to screen readers.
 */
export function RegistrationStatusHeading({ status }: Pick<EventRegistration, 'status'>) {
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
      id="registration-heading"
      tabIndex={-1}
      className="mt-3 text-xl font-semibold tracking-tight outline-none"
    >
      {headingByStatus[status]}
    </h2>
  );
}
