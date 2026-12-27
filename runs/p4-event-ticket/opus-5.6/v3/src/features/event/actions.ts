'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { buildActionErrorState } from '@/lib/api/action-error';
import { reportEvent, sendHostMessage } from '@/lib/api/client';
import type { ActionState } from '@/types/action';

const hostMessageSchema = z
  .string('Message cannot be empty.')
  .trim()
  .min(1, 'Message cannot be empty.');

const reportReasonSchema = z
  .string('Reason cannot be empty.')
  .trim()
  .min(1, 'Reason cannot be empty.');

export async function submitHostMessage(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsedMessage = hostMessageSchema.safeParse(formData.get('message'));
  if (!parsedMessage.success) {
    return { status: 'error', message: parsedMessage.error.issues[0].message };
  }

  try {
    await sendHostMessage(parsedMessage.data);
  } catch (error) {
    return buildActionErrorState(error);
  }

  revalidatePath('/');
  return { status: 'success', message: 'Message sent to the host.' };
}

export async function submitEventReport(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsedReason = reportReasonSchema.safeParse(formData.get('reason'));
  if (!parsedReason.success) {
    return { status: 'error', message: parsedReason.error.issues[0].message };
  }

  try {
    await reportEvent(parsedReason.data);
  } catch (error) {
    return buildActionErrorState(error);
  }

  revalidatePath('/');
  return { status: 'success', message: 'Report submitted.' };
}
