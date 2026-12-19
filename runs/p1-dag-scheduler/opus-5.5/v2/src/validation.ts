import { InvalidConfigError } from './errors.ts';
import type { TaskDefinition } from './types.ts';

/** Checks the per-task fields that need no knowledge of other tasks. */
export function validateTaskFields(task: TaskDefinition): void {
  if (typeof task.id !== 'string' || task.id.trim() === '') {
    throw new InvalidConfigError('id', 'Task id must be a non-empty string');
  }

  const retry: unknown = task.retry;
  if (retry === undefined) {
    return;
  }

  if (typeof retry !== 'object' || retry === null) {
    throw new InvalidConfigError('retry', `Task "${task.id}": retry must be an object`);
  }

  const { maxRetries, delayMs } = retry as { maxRetries?: unknown; delayMs?: unknown };
  if (!Number.isInteger(maxRetries) || (maxRetries as number) < 0) {
    throw new InvalidConfigError('retry', `Task "${task.id}": retry.maxRetries must be an integer >= 0`);
  }

  if (delayMs !== undefined && !(typeof delayMs === 'number' && Number.isFinite(delayMs) && delayMs >= 0)) {
    throw new InvalidConfigError('retry', `Task "${task.id}": retry.delayMs must be a finite number >= 0`);
  }
}
