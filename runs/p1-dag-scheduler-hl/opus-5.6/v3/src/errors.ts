export type ConfigurationSetting =
  | 'id'
  | 'dependencies'
  | 'run'
  | 'retry'
  | 'retry.maxRetries'
  | 'retry.delayMs'
  | 'concurrency'
  | 'failureMode';

/** Base class of every error raised for an invalid scheduler configuration or task graph. */
export abstract class SchedulerValidationError extends Error {}

export class InvalidConfigurationError extends SchedulerValidationError {
  override readonly name = 'InvalidConfigurationError';
  readonly setting: ConfigurationSetting;
  /** The task the setting belongs to; undefined for scheduler-level settings. */
  readonly taskId: string | undefined;

  constructor(setting: ConfigurationSetting, requirement: string, taskId?: string) {
    const owner = taskId === undefined ? '' : ` of task ${JSON.stringify(taskId)}`;
    super(`Invalid "${setting}"${owner}: ${requirement}`);
    this.setting = setting;
    this.taskId = taskId;
  }
}

export class DuplicateTaskError extends SchedulerValidationError {
  override readonly name = 'DuplicateTaskError';
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task ID ${JSON.stringify(taskId)}`);
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends SchedulerValidationError {
  override readonly name = 'UnknownDependencyError';
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task ${JSON.stringify(taskId)} depends on unknown task ${JSON.stringify(dependencyId)}`);
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class DependencyCycleError extends SchedulerValidationError {
  override readonly name = 'DependencyCycleError';
  /** Each task depends on the next one; the first and last IDs are the same. */
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(`Dependency cycle: ${cycle.map((taskId) => JSON.stringify(taskId)).join(' -> ')}`);
    this.cycle = cycle;
  }
}
