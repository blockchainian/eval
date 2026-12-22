export const REGISTRATION_HEADING_ID = 'registration-status-heading';

/** Keeps keyboard focus in the card when a status change removes the focused control. */
export function focusRegistrationHeading(): void {
  document.getElementById(REGISTRATION_HEADING_ID)?.focus();
}
