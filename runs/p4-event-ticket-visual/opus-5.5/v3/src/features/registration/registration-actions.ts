'use server';

import { z } from 'zod';
import type { ActionResult } from '@/lib/actions/action-result';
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
    .string({ error: 'Enter an email address.' })
    .trim()
    .min(1, { error: 'Enter an email address.' })
    .pipe(z.email({ error: 'Enter a valid email address.' })),
});

export async function cancelRegistration(): Promise<ActionResult> {
  return runMutation(noInputSchema, undefined, async () => {
    await cancelEventRegistration();
    return 'Your registration has been cancelled.';
  });
}

export async function restoreRegistration(): Promise<ActionResult> {
  return runMutation(noInputSchema, undefined, async () => {
    await restoreEventRegistration();
    return 'You are registered again.';
  });
}

export async function changeReminder(channel: unknown): Promise<ActionResult> {
  return runMutation(reminderSchema, channel, async (reminderChannel) => {
    const { readiness } = await updateReminderPreference(reminderChannel);
    return readiness.summary;
  });
}

export async function inviteFriend(
  formData: FormData,
): Promise<ActionResult> {
  return runMutation(inviteSchema, { email: formData.get('email') }, async ({ email }) => {
    const { invitedEmail } = await inviteFriendToEvent(email);
    return `Invitation sent to ${invitedEmail}.`;
  });
}
