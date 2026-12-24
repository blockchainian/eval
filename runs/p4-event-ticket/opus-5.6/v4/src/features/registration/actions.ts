'use server';

import { z } from 'zod';
import {
  friendEmailSchema,
  reminderChannelSchema,
} from '@/features/registration/schemas';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import { runMutation, submitTextField } from '@/lib/api/mutation';
import type { ActionResult, SubmissionState } from '@/types/action';
import type { ReminderChannel } from '@/types/event';

const noInputSchema = z.undefined();

export async function cancelRegistration(): Promise<ActionResult> {
  return runMutation(noInputSchema, undefined, () => cancelEventRegistration());
}

export async function restoreRegistration(): Promise<ActionResult> {
  return runMutation(noInputSchema, undefined, () => restoreEventRegistration());
}

export async function changeReminderChannel(
  reminderChannel: ReminderChannel,
): Promise<ActionResult> {
  return runMutation(reminderChannelSchema, reminderChannel, (validChannel) =>
    updateReminderPreference(validChannel),
  );
}

export async function inviteFriend(
  _previous: SubmissionState,
  formData: FormData,
): Promise<SubmissionState> {
  return submitTextField(formData, 'email', friendEmailSchema, (email) =>
    inviteFriendToEvent(email),
  );
}
