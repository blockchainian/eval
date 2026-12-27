'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { buildActionErrorState } from '@/lib/api/action-error';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import type { ActionState } from '@/types/action';
import type { ReminderChannel } from '@/types/event';

const eventSlugSchema = z.string().regex(/^[a-z0-9-]+$/, 'Unknown event.');
const reminderChannelSchema = z.enum(['Email', 'SMS', 'None'], {
  error: 'Please choose Email, SMS, or None.',
});
const friendEmailSchema = z
  .string({ error: 'Please provide a valid email address.' })
  .trim()
  .pipe(z.email('Please provide a valid email address.'));

export async function cancelRegistration(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const eventSlug = eventSlugSchema.safeParse(formData.get('eventSlug'));
  if (!eventSlug.success) {
    return { status: 'error', message: eventSlug.error.issues[0].message };
  }

  try {
    await cancelEventRegistration(eventSlug.data);
  } catch (error) {
    return buildActionErrorState(error);
  }

  revalidatePath('/');
  return { status: 'success', message: 'Your registration has been cancelled.' };
}

export async function restoreRegistration(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const eventSlug = eventSlugSchema.safeParse(formData.get('eventSlug'));
  if (!eventSlug.success) {
    return { status: 'error', message: eventSlug.error.issues[0].message };
  }

  try {
    await restoreEventRegistration(eventSlug.data);
  } catch (error) {
    return buildActionErrorState(error);
  }

  revalidatePath('/');
  return { status: 'success', message: 'You are registered again.' };
}

export async function updateReminderChannel(
  selectedChannel: ReminderChannel,
): Promise<ActionState> {
  const reminderChannel = reminderChannelSchema.safeParse(selectedChannel);
  if (!reminderChannel.success) {
    return { status: 'error', message: reminderChannel.error.issues[0].message };
  }

  try {
    await updateReminderPreference(reminderChannel.data);
  } catch (error) {
    return buildActionErrorState(error);
  }

  revalidatePath('/');
  return { status: 'success', message: 'Reminder updated.' };
}

export async function inviteFriend(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const friendEmail = friendEmailSchema.safeParse(formData.get('email'));
  if (!friendEmail.success) {
    return { status: 'error', message: friendEmail.error.issues[0].message };
  }

  try {
    await inviteFriendToEvent(friendEmail.data);
  } catch (error) {
    return buildActionErrorState(error);
  }

  revalidatePath('/');
  return { status: 'success', message: `Invite sent to ${friendEmail.data}.` };
}
