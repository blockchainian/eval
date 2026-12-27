'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { DEFAULT_EVENT_SLUG } from '@/config/env';
import { getApiErrorMessage, toggleCommunitySubscription } from '@/lib/api/client';
import type { MutationResult } from '@/types/action';

const subscriptionSchema = z.boolean();

export async function updateSubscriptionAction(isSubscribed: boolean): Promise<MutationResult> {
  const parsedSubscription = subscriptionSchema.safeParse(isSubscribed);

  if (!parsedSubscription.success) {
    return { errorMessage: 'Invalid subscription.' };
  }

  try {
    await toggleCommunitySubscription(DEFAULT_EVENT_SLUG, parsedSubscription.data);
  } catch (error) {
    return { errorMessage: getApiErrorMessage(error) };
  }

  revalidatePath('/');
  return {};
}
