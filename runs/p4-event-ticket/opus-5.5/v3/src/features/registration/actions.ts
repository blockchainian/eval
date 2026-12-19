'use server';

import { z } from 'zod';
import { executeMutation } from '@/lib/actions/execute-mutation';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import type { ActionState } from '@/types/action-state';
import { REMINDER_CHANNELS } from '@/features/registration/reminder-channels';

const registrationStatusSchema = z.enum(['going', 'cancelled'], {
  error: 'Registration status must be "going" or "cancelled".',
});

const reminderChannelSchema = z.enum(REMINDER_CHANNELS, {
  error: 'Choose Email, SMS, or None.',
});

const inviteSchema = z.object({
  email: z
    .string({ error: 'Enter an email address.' })
    .trim()
    .min(1, 'Enter an email address.')
    .pipe(z.email('Enter a valid email address.')),
});

export async function setRegistrationStatus(
  status: 'going' | 'cancelled',
): Promise<ActionState> {
  return executeMutation(registrationStatusSchema, status, async (value) => {
    if (value === 'cancelled') {
      await cancelEventRegistration();
      return 'Your registration has been canceled.';
    }

    await restoreEventRegistration();
    return "You're registered again.";
  });
}

export async function updateReminderChannel(channel: string): Promise<ActionState> {
  return executeMutation(reminderChannelSchema, channel, async (value) => {
    await updateReminderPreference(value);
    return `Reminders set to ${value}.`;
  });
}

export async function inviteFriend(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return executeMutation(inviteSchema, Object.fromEntries(formData), async ({ email }) => {
    const result = await inviteFriendToEvent(email);
    return `Invitation sent to ${result.invitedEmail}.`;
  });
}
