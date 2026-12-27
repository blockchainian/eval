'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { buildActionErrorState } from '@/lib/api/action-error';
import { toggleCommunitySubscription } from '@/lib/api/client';
import type { ActionState } from '@/types/action';

const subscriptionSchema = z.boolean('Subscription must be on or off.');

export async function updateCommunitySubscription(isSubscribed: boolean): Promise<ActionState> {
  const parsedSubscription = subscriptionSchema.safeParse(isSubscribed);
  if (!parsedSubscription.success) {
    return { status: 'error', message: parsedSubscription.error.issues[0].message };
  }

  try {
    await toggleCommunitySubscription(undefined, parsedSubscription.data);
  } catch (error) {
    return buildActionErrorState(error);
  }

  revalidatePath('/');
  return { status: 'success', message: 'Subscription updated.' };
}
