import { InvalidConfigError } from './errors.ts';
import type { RetryPolicy } from './types.ts';

export function validateTaskId(taskId: string): void {
  if (typeof taskId !== 'string' || taskId.trim() === '') {
    throw new InvalidConfigError('id', 'Task id must be a non-empty string');
  }
}

export function validateRetryPolicy(taskId: string, retry: RetryPolicy | undefined): void {
  if (retry === undefined) {
    return;
  }

  const { maxRetries, delayMs } = retry;

  if (!Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidConfigError('retry', `Task "${taskId}": maxRetries must be an integer >= 0`);
  }

  if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
    throw new InvalidConfigError('retry', `Task "${taskId}": delayMs must be a finite number >= 0`);
  }
}
