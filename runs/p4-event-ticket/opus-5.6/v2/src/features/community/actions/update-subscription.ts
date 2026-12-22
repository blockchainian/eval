'use server';

import { z } from 'zod';
import { toggleCommunitySubscription } from '@/lib/api/client';
import { runEventMutation } from '@/lib/api/run-event-mutation';
import type { MutationResult } from '@/types/mutation';

const subscribedSchema = z.boolean();

export async function updateSubscription(subscribed: boolean): Promise<MutationResult> {
  const parsedSubscribed = subscribedSchema.safeParse(subscribed);

  if (!parsedSubscribed.success) {
    return { status: 'error', message: 'Please choose whether to subscribe.' };
  }

  return runEventMutation(() => toggleCommunitySubscription(undefined, parsedSubscribed.data));
}
