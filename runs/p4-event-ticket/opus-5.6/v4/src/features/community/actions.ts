'use server';

import { z } from 'zod';
import { toggleCommunitySubscription } from '@/lib/api/client';
import { runMutation } from '@/lib/api/mutation';
import type { ActionResult } from '@/types/action';

const subscribedSchema = z.boolean({ error: 'Choose whether to subscribe.' });

export async function updateCommunitySubscription(
  subscribed: boolean,
): Promise<ActionResult> {
  return runMutation(subscribedSchema, subscribed, (validSubscribed) =>
    toggleCommunitySubscription(undefined, validSubscribed),
  );
}
