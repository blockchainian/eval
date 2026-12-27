'use server';

import { z } from 'zod';
import { runEventMutation } from '@/lib/actions/run-event-mutation';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import type { ActionResult } from '@/types/action-result';
import type { EventRegistration, ReminderChannel } from '@/types/event';

const registrationStatusSchema = z.enum(['going', 'cancelled']);

const reminderChannelSchema = z.enum(['Email', 'SMS', 'None'], {
  error: 'Choose Email, SMS, or None.',
});

const invitationSchema = z.object({
  email: z.string().trim().pipe(z.email('Please provide a valid email address.')),
});

export async function updateRegistrationStatusAction(
  registrationStatus: EventRegistration['status'],
): Promise<ActionResult> {
  return runEventMutation(registrationStatusSchema, registrationStatus, (status) =>
    status === 'cancelled' ? cancelEventRegistration() : restoreEventRegistration(),
  );
}

export async function updateReminderChannelAction(
  reminderChannel: ReminderChannel,
): Promise<ActionResult> {
  return runEventMutation(reminderChannelSchema, reminderChannel, (channel) =>
    updateReminderPreference(channel),
  );
}

export async function inviteFriendAction(formData: FormData): Promise<ActionResult> {
  return runEventMutation(invitationSchema, { email: formData.get('email') }, ({ email }) =>
    inviteFriendToEvent(email),
  );
}
