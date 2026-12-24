'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { ActionResult } from '@/lib/actions/action-result';
import { ApiRequestError, toggleCommunitySubscription } from '@/lib/api/client';

const subscriptionSchema = z.boolean({ error: 'Choose whether to subscribe.' });

export async function setCommunitySubscription(subscribed: boolean): Promise<ActionResult> {
  const parsed = subscriptionSchema.safeParse(subscribed);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  try {
    await toggleCommunitySubscription(undefined, parsed.data);
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { ok: false, error: error.message };
    }
    throw error;
  }

  revalidatePath('/');
  return { ok: true };
}
