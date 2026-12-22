'use server';

import { z } from 'zod';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import { eventSlugSchema } from '@/lib/api/event-slug-schema';
import { runMutation, toTextFormState } from '@/lib/api/run-mutation';
import type { MutationResult, TextFormState } from '@/types/mutation';

const reminderPreferenceSchema = z.object({
  eventSlug: eventSlugSchema,
  reminderChannel: z.enum(['Email', 'SMS', 'None'], 'Choose Email, SMS, or None.'),
});

const friendInvitationSchema = z.object({
  eventSlug: eventSlugSchema,
  email: z
    .string('Please provide a valid email address.')
    .trim()
    .pipe(z.email('Please provide a valid email address.')),
});

export async function cancelRegistrationAction(eventSlug: string): Promise<MutationResult> {
  return runMutation(eventSlugSchema, eventSlug, cancelEventRegistration);
}

export async function restoreRegistrationAction(eventSlug: string): Promise<MutationResult> {
  return runMutation(eventSlugSchema, eventSlug, restoreEventRegistration);
}

export async function updateReminderChannelAction(
  reminderPreference: z.infer<typeof reminderPreferenceSchema>,
): Promise<MutationResult> {
  return runMutation(
    reminderPreferenceSchema,
    reminderPreference,
    ({ eventSlug, reminderChannel }) => updateReminderPreference(reminderChannel, eventSlug),
  );
}

export async function inviteFriendAction(
  _previousState: TextFormState,
  formData: FormData,
): Promise<TextFormState> {
  const result = await runMutation(
    friendInvitationSchema,
    Object.fromEntries(formData),
    ({ eventSlug, email }) => inviteFriendToEvent(email, eventSlug),
  );

  return toTextFormState(result, formData.get('email'));
}
