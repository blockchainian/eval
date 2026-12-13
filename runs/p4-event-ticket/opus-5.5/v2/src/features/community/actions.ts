'use server';

import { z } from 'zod';
import { toggleCommunitySubscription } from '@/lib/api/client';
import { runMutation } from '@/lib/api/run-mutation';
import type { ActionResult } from '@/types/action-result';

const subscriptionSchema = z.boolean();

export async function setCommunitySubscription(subscribed: boolean): Promise<ActionResult> {
  return runMutation(subscriptionSchema, subscribed, (value) =>
    toggleCommunitySubscription(undefined, value),
  );
}
