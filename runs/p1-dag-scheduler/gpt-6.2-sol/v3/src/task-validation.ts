import { InvalidConfigError } from './errors.ts';
import type { RetryPolicy } from './types.ts';

export function validateTaskId(taskId: string): void {
  if (typeof taskId !== 'string' || taskId.trim().length === 0) {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }
}

export function validateRetry(retry: RetryPolicy | undefined): void {
  if (retry === undefined) {
    return;
  }

  if (retry === null || !Number.isInteger(retry.maxRetries) || retry.maxRetries < 0) {
    throw new InvalidConfigError('retry', 'maxRetries must be a non-negative integer');
  }

  const { delayMs } = retry;
  if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
    throw new InvalidConfigError('retry', 'delayMs must be a non-negative finite number');
  }
}
