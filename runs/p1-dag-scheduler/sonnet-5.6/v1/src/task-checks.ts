import { InvalidConfigError } from './errors.ts';
import type { TaskDefinition } from './types.ts';

export function checkTaskId(taskId: string): void {
  if (typeof taskId !== 'string' || taskId.trim() === '') {
    throw new InvalidConfigError('id', 'Task id must be a non-empty string');
  }
}

export function checkRetryPolicy(task: TaskDefinition): void {
  const retry = task.retry;
  if (retry === undefined) {
    return;
  }

  if (!Number.isInteger(retry.maxRetries) || retry.maxRetries < 0) {
    throw new InvalidConfigError('retry', `Task "${task.id}": maxRetries must be an integer >= 0`);
  }

  if (retry.delayMs !== undefined && (!Number.isFinite(retry.delayMs) || retry.delayMs < 0)) {
    throw new InvalidConfigError('retry', `Task "${task.id}": delayMs must be a finite number >= 0`);
  }
}
