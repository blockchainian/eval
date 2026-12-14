import type { SchedulerOptions, Task } from './types.ts';

type ErrorCode = 'INVALID_CONFIG' | 'DUPLICATE_ID' | 'UNKNOWN_DEPENDENCY' | 'CYCLE';

interface ErrorDetails {
  setting?: string;
  taskId?: string;
  dependencyId?: string;
  cycle?: string[];
}

export class ValidationError extends Error {
  readonly code: ErrorCode;
  readonly setting?: string;
  readonly taskId?: string;
  readonly dependencyId?: string;
  readonly cycle?: string[];

  constructor(code: ErrorCode, message: string, details: ErrorDetails) {
    super(message);
    this.name = 'ValidationError';
    this.code = code;
    Object.assign(this, details);
  }
}

function invalid(setting: string, taskId?: string): never {
  const suffix = taskId === undefined ? '' : ` on task "${taskId}"`;
  throw new ValidationError('INVALID_CONFIG', `Invalid ${setting}${suffix}`, { setting, taskId });
}

export function checkOptions({ concurrency = Infinity, failureMode = 'fail-fast' }: SchedulerOptions): void {
  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    invalid('concurrency');
  }

  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    invalid('failureMode');
  }
}

export function checkTask({ id, dependencies, retry, run }: Task): void {
  if (typeof id !== 'string' || !id.trim()) {
    invalid('id');
  }
  if (typeof run !== 'function') {
    invalid('run', id);
  }
  if (dependencies !== undefined && !Array.isArray(dependencies)) {
    invalid('dependencies', id);
  }

  if (retry === undefined) {
    return;
  }
  if (!retry || !Number.isInteger(retry.maxRetries) || retry.maxRetries < 0) {
    invalid('retry.maxRetries', id);
  }

  const { delayMs = 0 } = retry;
  if (!Number.isFinite(delayMs) || delayMs < 0) {
    invalid('retry.delayMs', id);
  }
}
