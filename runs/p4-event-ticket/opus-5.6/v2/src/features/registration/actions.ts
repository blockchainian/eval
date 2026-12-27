'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { DEFAULT_EVENT_SLUG } from '@/config/env';
import {
  cancelEventRegistration,
  getApiErrorMessage,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import type { MutationResult, SubmissionState } from '@/types/action';
import type { ReminderChannel } from '@/types/event';

const eventSlugSchema = z.literal(DEFAULT_EVENT_SLUG);
const reminderChannelSchema = z.enum(['Email', 'SMS', 'None']);
const friendEmailSchema = z.string().trim().pipe(z.email('Please provide a valid email address.'));

export async function cancelRegistrationAction(eventSlug: string): Promise<MutationResult> {
  const parsedEventSlug = eventSlugSchema.safeParse(eventSlug);

  if (!parsedEventSlug.success) {
    return { errorMessage: 'Unknown event.' };
  }

  try {
    await cancelEventRegistration(parsedEventSlug.data);
  } catch (error) {
    return { errorMessage: getApiErrorMessage(error) };
  }

  revalidatePath('/');
  return {};
}

export async function restoreRegistrationAction(eventSlug: string): Promise<MutationResult> {
  const parsedEventSlug = eventSlugSchema.safeParse(eventSlug);

  if (!parsedEventSlug.success) {
    return { errorMessage: 'Unknown event.' };
  }

  try {
    await restoreEventRegistration(parsedEventSlug.data);
  } catch (error) {
    return { errorMessage: getApiErrorMessage(error) };
  }

  revalidatePath('/');
  return {};
}

export async function updateReminderAction(
  reminderChannel: ReminderChannel,
): Promise<MutationResult> {
  const parsedReminderChannel = reminderChannelSchema.safeParse(reminderChannel);

  if (!parsedReminderChannel.success) {
    return { errorMessage: 'Choose Email, SMS, or None.' };
  }

  try {
    await updateReminderPreference(parsedReminderChannel.data);
  } catch (error) {
    return { errorMessage: getApiErrorMessage(error) };
  }

  revalidatePath('/');
  return {};
}

export async function inviteFriendAction(
  _previousState: SubmissionState,
  formData: FormData,
): Promise<SubmissionState> {
  const submittedText = String(formData.get('email') ?? '');
  const parsedFriendEmail = friendEmailSchema.safeParse(submittedText);

  if (!parsedFriendEmail.success) {
    return { status: 'error', message: parsedFriendEmail.error.issues[0].message, submittedText };
  }

  try {
    await inviteFriendToEvent(parsedFriendEmail.data);
  } catch (error) {
    return { status: 'error', message: getApiErrorMessage(error), submittedText };
  }

  revalidatePath('/');
  return { status: 'success', message: `Invitation sent to ${parsedFriendEmail.data}.` };
}
