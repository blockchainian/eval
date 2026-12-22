'use server';

import { z } from 'zod';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import { eventSlugSchema } from '@/lib/api/event-slug-schema';
import { mutateEventPage } from '@/lib/api/mutate-event-page';
import type { MutationResult } from '@/types/mutation-result';

const reminderPreferenceSchema = z.object({
  eventSlug: eventSlugSchema,
  reminderChannel: z.enum(['Email', 'SMS', 'None'], 'Choose Email, SMS, or None.'),
});

const friendInvitationSchema = z.object({
  eventSlug: eventSlugSchema,
  email: z.string().trim().pipe(z.email('Please provide a valid email address.')),
});

export async function cancelRegistrationAction(eventSlug: string): Promise<MutationResult> {
  const parsedEventSlug = eventSlugSchema.safeParse(eventSlug);
  if (!parsedEventSlug.success) {
    return { status: 'error', errorMessage: parsedEventSlug.error.issues[0].message };
  }

  return mutateEventPage(() => cancelEventRegistration(parsedEventSlug.data));
}

export async function restoreRegistrationAction(eventSlug: string): Promise<MutationResult> {
  const parsedEventSlug = eventSlugSchema.safeParse(eventSlug);
  if (!parsedEventSlug.success) {
    return { status: 'error', errorMessage: parsedEventSlug.error.issues[0].message };
  }

  return mutateEventPage(() => restoreEventRegistration(parsedEventSlug.data));
}

export async function updateReminderChannelAction(
  reminderPreference: z.input<typeof reminderPreferenceSchema>,
): Promise<MutationResult> {
  const parsedPreference = reminderPreferenceSchema.safeParse(reminderPreference);
  if (!parsedPreference.success) {
    return { status: 'error', errorMessage: parsedPreference.error.issues[0].message };
  }

  const { eventSlug, reminderChannel } = parsedPreference.data;
  return mutateEventPage(() => updateReminderPreference(reminderChannel, eventSlug));
}

export async function inviteFriendAction(
  _previousResult: MutationResult,
  formData: FormData,
): Promise<MutationResult> {
  const submittedText = String(formData.get('email') ?? '');
  const parsedInvitation = friendInvitationSchema.safeParse({
    eventSlug: formData.get('eventSlug'),
    email: submittedText,
  });
  if (!parsedInvitation.success) {
    return {
      status: 'error',
      errorMessage: parsedInvitation.error.issues[0].message,
      submittedText,
    };
  }

  const { eventSlug, email } = parsedInvitation.data;
  const result = await mutateEventPage(() => inviteFriendToEvent(email, eventSlug));
  return result.status === 'error' ? { ...result, submittedText } : result;
}
