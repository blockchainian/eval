'use server';

import { z } from 'zod';
import type { ActionState } from '@/lib/actions/action-state';
import { runMutation } from '@/lib/actions/run-mutation';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';

const noInputSchema = z.undefined();

const reminderSchema = z.enum(['Email', 'SMS', 'None'], {
  error: 'Choose Email, SMS, or None.',
});

const inviteSchema = z.object({
  email: z
    .string({ error: 'Please enter a valid email address.' })
    .trim()
    .pipe(z.email({ error: 'Please enter a valid email address.' })),
});

export async function cancelRegistration(): Promise<ActionState> {
  return runMutation(noInputSchema, undefined, async () => {
    await cancelEventRegistration();
    return 'Your registration has been cancelled.';
  });
}

export async function restoreRegistration(): Promise<ActionState> {
  return runMutation(noInputSchema, undefined, async () => {
    await restoreEventRegistration();
    return 'You are registered again.';
  });
}

export async function updateReminderChannel(channel: unknown): Promise<ActionState> {
  return runMutation(reminderSchema, channel, async (reminderChannel) => {
    const { readiness } = await updateReminderPreference(reminderChannel);
    return `Reminder set to ${readiness.reminderChannel}.`;
  });
}

export async function inviteFriend(formData: FormData): Promise<ActionState> {
  return runMutation(
    inviteSchema,
    { email: formData.get('email') ?? undefined },
    async ({ email }) => {
      const { invitedEmail } = await inviteFriendToEvent(email);
      return `Invitation sent to ${invitedEmail}.`;
    },
  );
}
