import { InvalidConfigError } from './errors.ts';
import type { RetryPolicy, TaskDefinition } from './types.ts';

export function validateTaskId(taskId: string): void {
  if (typeof taskId !== 'string' || taskId.trim() === '') {
    throw new InvalidConfigError('id', 'Task id must be a non-empty string');
  }
}

export function validateRetryPolicy(task: Pick<TaskDefinition, 'id' | 'retry'>): void {
  if (task.retry === undefined) {
    return;
  }

  const { maxRetries, delayMs }: RetryPolicy = task.retry;

  if (!Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidConfigError('retry', `Task "${task.id}": maxRetries must be an integer >= 0`);
  }

  if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
    throw new InvalidConfigError('retry', `Task "${task.id}": delayMs must be a finite number >= 0`);
  }
}
