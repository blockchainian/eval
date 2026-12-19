'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import { describeApiError } from '@/lib/api/describe-error';
import type { ActionState } from '@/types/action-state';

const registrationChangeSchema = z.enum(['cancel', 'restore']);

const reminderChannelSchema = z.enum(['Email', 'SMS', 'None']);

const inviteSchema = z.object({
  email: z.email('Please enter a valid email address.'),
});

export async function changeRegistrationAction(change: 'cancel' | 'restore'): Promise<ActionState> {
  const parsed = registrationChangeSchema.safeParse(change);
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid registration change.' };
  }

  try {
    if (parsed.data === 'cancel') {
      await cancelEventRegistration();
    } else {
      await restoreEventRegistration();
    }
  } catch (error) {
    return { status: 'error', message: describeApiError(error) };
  }

  revalidatePath('/');
  return {
    status: 'success',
    message: parsed.data === 'cancel' ? 'Registration cancelled.' : 'You are registered again.',
  };
}

export async function updateReminderAction(channel: string): Promise<ActionState> {
  const parsed = reminderChannelSchema.safeParse(channel);
  if (!parsed.success) {
    return { status: 'error', message: 'Choose Email, SMS, or None.' };
  }

  try {
    await updateReminderPreference(parsed.data);
  } catch (error) {
    return { status: 'error', message: describeApiError(error) };
  }

  revalidatePath('/');
  return { status: 'success', message: 'Reminder updated.' };
}

export async function inviteFriendAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = inviteSchema.safeParse({
    email: String(formData.get('email') ?? '').trim(),
  });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid email.' };
  }

  try {
    const result = await inviteFriendToEvent(parsed.data.email);
    revalidatePath('/');
    return { status: 'success', message: `Invitation sent to ${result.invitedEmail}.` };
  } catch (error) {
    return { status: 'error', message: describeApiError(error) };
  }
}
