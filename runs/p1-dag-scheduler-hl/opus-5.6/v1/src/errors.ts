/** Base class of every error raised for an invalid task graph or configuration. */
export abstract class GraphValidationError extends Error {}

export type ConfigurationSetting =
  | 'concurrency'
  | 'failureMode'
  | 'task.id'
  | 'task.run'
  | 'task.retry.maxRetries'
  | 'task.retry.delayMs';

export class InvalidConfigurationError extends GraphValidationError {
  override readonly name = 'InvalidConfigurationError';
  readonly setting: ConfigurationSetting;

  constructor(setting: ConfigurationSetting, requirement: string) {
    super(`Invalid ${setting}: ${requirement}`);
    this.setting = setting;
  }
}

export class DuplicateTaskError extends GraphValidationError {
  override readonly name = 'DuplicateTaskError';
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task ID "${taskId}"`);
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends GraphValidationError {
  override readonly name = 'UnknownDependencyError';
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task "${taskId}" depends on unknown task "${dependencyId}"`);
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class DependencyCycleError extends GraphValidationError {
  override readonly name = 'DependencyCycleError';
  /** Each task depends on the next one; the first and last IDs are the same. */
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(`Dependency cycle: ${cycle.join(' -> ')}`);
    this.cycle = cycle;
  }
}
