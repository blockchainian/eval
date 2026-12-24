import { RegisterAgainButton } from '@/features/registration/components/register-again-button';

export function CancelledRegistration() {
  return (
    <>
      <h2 className="text-xl font-semibold tracking-tight">Registration Canceled</h2>
      <p className="mt-1 mb-4 text-sm leading-relaxed text-ink-secondary">
        {"You're no longer attending and your ticket is not valid. Changed your mind? You can register again."}
      </p>
      <RegisterAgainButton />
    </>
  );
}
