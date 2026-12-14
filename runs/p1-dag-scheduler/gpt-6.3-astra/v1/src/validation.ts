import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import type { TaskDefinition } from './types.ts';

export function validateTask(task: TaskDefinition, registered: ReadonlyMap<string, TaskDefinition>): void {
  const { id, retry } = task;
  if (typeof id !== 'string' || id.trim() === '') {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string.');
  }
  if (registered.has(id)) {
    throw new DuplicateTaskError(id);
  }

  if (retry === undefined) {
    return;
  }
  if (!Number.isInteger(retry?.maxRetries) || retry.maxRetries < 0) {
    throw new InvalidConfigError('retry', 'maxRetries must be a non-negative integer.');
  }
  if (retry.delayMs !== undefined && (!Number.isFinite(retry.delayMs) || retry.delayMs < 0)) {
    throw new InvalidConfigError('retry', 'delayMs must be a finite non-negative number.');
  }
}
