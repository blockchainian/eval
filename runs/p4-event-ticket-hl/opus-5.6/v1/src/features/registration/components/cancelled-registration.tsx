import { RegisterAgainButton } from '@/features/registration/components/register-again-button';

interface CancelledRegistrationProps {
  eventSlug: string;
}

export function CancelledRegistration({ eventSlug }: CancelledRegistrationProps) {
  return (
    <>
      <p className="mt-1 text-base/6 text-secondary">
        You are no longer registered for this event. Changed your mind?
      </p>
      <RegisterAgainButton eventSlug={eventSlug} />
    </>
  );
}
