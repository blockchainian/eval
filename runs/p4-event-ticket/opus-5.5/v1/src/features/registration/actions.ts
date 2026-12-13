'use server';

import { revalidatePath } from 'next/cache';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import { toErrorState, type FormState } from '@/lib/form-state';
import { inviteSchema, reminderChannelSchema } from '@/features/registration/schemas';

type MutationResult = { ok: true } | { ok: false; message: string };

export async function cancelRegistration(): Promise<MutationResult> {
  try {
    await cancelEventRegistration();
  } catch {
    return { ok: false, message: 'Your registration could not be canceled. Try again.' };
  }

  revalidatePath('/');
  return { ok: true };
}

export async function restoreRegistration(): Promise<MutationResult> {
  try {
    await restoreEventRegistration();
  } catch {
    return { ok: false, message: 'We could not register you again. Try again.' };
  }

  revalidatePath('/');
  return { ok: true };
}

export async function setReminderChannel(channel: unknown): Promise<MutationResult> {
  const parsed = reminderChannelSchema.safeParse(channel);
  if (!parsed.success) {
    return { ok: false, message: 'Choose Email, SMS or None.' };
  }

  try {
    await updateReminderPreference(parsed.data);
  } catch {
    return { ok: false, message: 'Your reminder could not be updated. Try again.' };
  }

  revalidatePath('/');
  return { ok: true };
}

export async function inviteFriend(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = inviteSchema.safeParse({ email: formData.get('email') });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0].message };
  }

  try {
    const result = await inviteFriendToEvent(parsed.data.email);
    revalidatePath('/');
    return {
      status: 'success',
      message: `Invitation sent to ${result.invitedEmail}.`,
      items: result.invitedEmails,
    };
  } catch (error) {
    return toErrorState(error, 'The invitation could not be sent. Try again.');
  }
}
