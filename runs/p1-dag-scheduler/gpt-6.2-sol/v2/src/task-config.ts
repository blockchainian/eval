import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import type { TaskDefinition } from './types.ts';

export function validateTask(task: TaskDefinition, registered: ReadonlyMap<string, TaskDefinition>): void {
  if (typeof task.id !== 'string' || task.id.trim() === '') {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }
  if (registered.has(task.id)) {
    throw new DuplicateTaskError(task.id);
  }

  if (task.retry !== undefined) {
    const { maxRetries, delayMs } = task.retry ?? {};
    if (maxRetries === undefined || !Number.isInteger(maxRetries) || maxRetries < 0) {
      throw new InvalidConfigError('retry', 'maxRetries must be a non-negative integer');
    }
    if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
      throw new InvalidConfigError('retry', 'delayMs must be a finite non-negative number');
    }
  }
}
