/** Base class for every error raised while validating a task graph and its configuration. */
export abstract class GraphValidationError extends Error {}

export type InvalidSetting =
  | 'id'
  | 'run'
  | 'retry'
  | 'retry.maxRetries'
  | 'retry.delayMs'
  | 'concurrency'
  | 'failureMode';

export class InvalidConfigurationError extends GraphValidationError {
  override readonly name = 'InvalidConfigurationError';
  readonly setting: InvalidSetting;
  /** The task that owns the invalid setting; undefined for scheduler-level settings. */
  readonly taskId: string | undefined;

  constructor(setting: InvalidSetting, requirement: string, taskId?: string) {
    const owner = taskId === undefined ? '' : ` for task ${JSON.stringify(taskId)}`;
    super(`Invalid "${setting}"${owner}: ${requirement}`);
    this.setting = setting;
    this.taskId = taskId;
  }
}

export class DuplicateTaskError extends GraphValidationError {
  override readonly name = 'DuplicateTaskError';
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task ID ${JSON.stringify(taskId)}`);
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends GraphValidationError {
  override readonly name = 'UnknownDependencyError';
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task ${JSON.stringify(taskId)} depends on unknown task ${JSON.stringify(dependencyId)}`);
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class DependencyCycleError extends GraphValidationError {
  override readonly name = 'DependencyCycleError';
  /** Each task depends on the one after it; the first and last IDs are the same. */
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(`Dependency cycle: ${cycle.map((taskId) => JSON.stringify(taskId)).join(' -> ')}`);
    this.cycle = cycle;
  }
}
