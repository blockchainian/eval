import { RegisterAgainButton } from '@/features/registration/components/register-again-button';

export function CancelledRegistration() {
  return (
    <div className="pb-[19px]">
      <h2 className="mt-[11px] text-[22px] leading-7 font-semibold tracking-[-0.03em]">Registration Cancelled</h2>
      <p className="mt-0.5 leading-6 text-[var(--text-secondary)]">
        You are no longer attending this event.
      </p>
      <RegisterAgainButton />
    </div>
  );
}
