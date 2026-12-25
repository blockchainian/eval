'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { toggleCommunitySubscription } from '@/lib/api/client';

export async function setSubscription(subscribed: boolean) {
  const preference = z.boolean().parse(subscribed);
  await toggleCommunitySubscription(undefined, preference);
  revalidatePath('/');
}
