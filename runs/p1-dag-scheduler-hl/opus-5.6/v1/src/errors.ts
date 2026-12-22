export type ConfigurationSetting =
  | 'task.id'
  | 'concurrency'
  | 'failureMode'
  | 'retry.maxRetries'
  | 'retry.delayMs';

/** Base class of every error that validating a scheduler can raise. */
export class SchedulerValidationError extends Error {
  override name = 'SchedulerValidationError';
}

export class InvalidConfigurationError extends SchedulerValidationError {
  override name = 'InvalidConfigurationError';
  readonly setting: ConfigurationSetting;
  /** The task that owns the setting; undefined for scheduler-wide settings. */
  readonly taskId: string | undefined;

  constructor(setting: ConfigurationSetting, requirement: string, taskId?: string) {
    const owner = taskId === undefined ? '' : ` for task ${JSON.stringify(taskId)}`;
    super(`Invalid ${setting}${owner}: ${requirement}`);
    this.setting = setting;
    this.taskId = taskId;
  }
}

export class DuplicateTaskError extends SchedulerValidationError {
  override name = 'DuplicateTaskError';
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task ID ${JSON.stringify(taskId)}`);
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends SchedulerValidationError {
  override name = 'UnknownDependencyError';
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task ${JSON.stringify(taskId)} depends on unknown task ${JSON.stringify(dependencyId)}`);
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class DependencyCycleError extends SchedulerValidationError {
  override name = 'DependencyCycleError';
  /** Each task depends on the next one; the first and last IDs are the same. */
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(`Dependency cycle: ${cycle.map((taskId) => JSON.stringify(taskId)).join(' -> ')}`);
    this.cycle = cycle;
  }
}
