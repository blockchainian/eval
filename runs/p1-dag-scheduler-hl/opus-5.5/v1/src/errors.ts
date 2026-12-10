/** Base class of every error raised while validating a scheduler configuration. */
export class ValidationError extends Error {
  override name = 'ValidationError';
}

/**
 * An invalid setting. `setting` names it: 'tasks', 'concurrency', 'failureMode',
 * 'id', 'dependencies', 'run', 'retry', 'retry.maxRetries' or 'retry.delayMs'.
 * `taskId` is set when the setting belongs to a task whose ID is valid.
 */
export class InvalidConfigError extends ValidationError {
  override name = 'InvalidConfigError';
  readonly setting: string;
  readonly taskId: string | undefined;

  constructor(setting: string, message: string, taskId?: string) {
    super(message);
    this.setting = setting;
    this.taskId = taskId;
  }
}

export class DuplicateTaskError extends ValidationError {
  override name = 'DuplicateTaskError';
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task ID ${JSON.stringify(taskId)}`);
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends ValidationError {
  override name = 'UnknownDependencyError';
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task ${JSON.stringify(taskId)} depends on unknown task ${JSON.stringify(dependencyId)}`);
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class CycleError extends ValidationError {
  override name = 'CycleError';
  /** Follows dependency edges and starts and ends with the same ID, e.g. ['a', 'b', 'a']. */
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(`Dependency cycle: ${cycle.join(' -> ')}`);
    this.cycle = cycle;
  }
}
