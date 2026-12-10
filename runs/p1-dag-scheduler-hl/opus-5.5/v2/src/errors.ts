/** Base class for every graph or configuration validation failure. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/**
 * An invalid setting. `setting` is one of `'id'`, `'concurrency'`,
 * `'failureMode'`, `'retry.maxRetries'` or `'retry.delayMs'`; `taskId` is set
 * for task-level settings when the task has a usable ID.
 */
export class InvalidConfigError extends ValidationError {
  readonly setting: string;
  readonly value: unknown;
  readonly taskId: string | undefined;

  constructor(setting: string, value: unknown, taskId?: string) {
    const where = taskId === undefined ? '' : ` on task "${taskId}"`;
    super(`Invalid ${setting}${where}: ${String(value)}`);
    this.setting = setting;
    this.value = value;
    this.taskId = taskId;
  }
}

export class DuplicateTaskError extends ValidationError {
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task ID "${taskId}"`);
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends ValidationError {
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task "${taskId}" depends on unknown task "${dependencyId}"`);
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

/** `cycle` starts and ends with the same task ID, e.g. `['a', 'b', 'a']`. */
export class CycleError extends ValidationError {
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(`Dependency cycle: ${cycle.join(' -> ')}`);
    this.cycle = cycle;
  }
}
