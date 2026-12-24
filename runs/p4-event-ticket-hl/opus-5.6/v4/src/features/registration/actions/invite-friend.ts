'use server';

import { z } from 'zod';
import { inviteFriendToEvent } from '@/lib/api/client';
import { runMutation } from '@/lib/api/run-mutation';
import type { ActionResult } from '@/types/action-result';

const INVALID_EMAIL_MESSAGE = 'Please provide a valid email address.';

const friendEmailSchema = z
  .string(INVALID_EMAIL_MESSAGE)
  .trim()
  .pipe(z.email(INVALID_EMAIL_MESSAGE));

export async function inviteFriend(email: string): Promise<ActionResult> {
  const parsedEmail = friendEmailSchema.safeParse(email);

  if (!parsedEmail.success) {
    return { status: 'error', message: INVALID_EMAIL_MESSAGE };
  }

  return runMutation(
    () => inviteFriendToEvent(parsedEmail.data),
    `Invitation sent to ${parsedEmail.data}.`,
  );
}
