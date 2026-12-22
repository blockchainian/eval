'use client';

import { useEffect, useRef } from 'react';
import type { EventRegistration } from '@/types/event';

const STATUS_HEADINGS: Record<EventRegistration['status'], string> = {
  going: 'You’re In',
  cancelled: 'Registration Cancelled',
};

interface RegistrationStatusHeadingProps {
  id: string;
  registrationStatus: EventRegistration['status'];
}

/** Takes focus when the status changes, because the control that changed it is gone. */
export function RegistrationStatusHeading({
  id,
  registrationStatus,
}: RegistrationStatusHeadingProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousStatusRef = useRef(registrationStatus);

  useEffect(() => {
    if (previousStatusRef.current !== registrationStatus) {
      previousStatusRef.current = registrationStatus;
      headingRef.current?.focus();
    }
  }, [registrationStatus]);

  return (
    <h2
      id={id}
      ref={headingRef}
      tabIndex={-1}
      className="mt-3 text-[22px]/7 font-semibold tracking-[-0.01em] outline-none"
    >
      {STATUS_HEADINGS[registrationStatus]}
    </h2>
  );
}
