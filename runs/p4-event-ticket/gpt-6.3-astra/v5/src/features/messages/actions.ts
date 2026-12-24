'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { inviteFriendToEvent, reportEvent, sendHostMessage } from '@/lib/api/client';

async function submitMessage(
  field: FormDataEntryValue | null,
  schema: z.ZodType<string>,
  submit: (text: string) => Promise<unknown>,
) {
  const parsed = schema.safeParse(field);
  if (!parsed.success) {
    return parsed.error.issues[0].message;
  }

  try {
    await submit(parsed.data);
  } catch {
    return 'Could not send your request. Please try again.';
  }

  revalidatePath('/');
  return null;
}

export async function inviteFriend(form: FormData) {
  const email = z.string().trim().pipe(z.email('Please provide a valid email address.'));
  return submitMessage(form.get('email'), email, inviteFriendToEvent);
}

export async function contactHost(form: FormData) {
  const message = z.string().trim().min(1, 'Message cannot be empty.');
  return submitMessage(form.get('message'), message, sendHostMessage);
}

export async function submitReport(form: FormData) {
  const reason = z.string().trim().min(1, 'Reason cannot be empty.');
  return submitMessage(form.get('reason'), reason, reportEvent);
}
