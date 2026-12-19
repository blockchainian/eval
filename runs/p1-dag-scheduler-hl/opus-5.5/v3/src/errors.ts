/** Base class of every error raised while validating a task graph. */
export class GraphValidationError extends Error {
  override name = 'GraphValidationError';
}

/** A scheduler option or task setting has an invalid value. */
export class InvalidConfigurationError extends GraphValidationError {
  override name = 'InvalidConfigurationError';
  readonly setting: string;
  readonly taskId: string | undefined;

  constructor(setting: string, message: string, taskId?: string) {
    super(message);
    this.setting = setting;
    this.taskId = taskId;
  }
}

export class DuplicateTaskError extends GraphValidationError {
  override name = 'DuplicateTaskError';
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task ID "${taskId}"`);
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends GraphValidationError {
  override name = 'UnknownDependencyError';
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task "${taskId}" depends on unknown task "${dependencyId}"`);
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class CycleError extends GraphValidationError {
  override name = 'CycleError';
  /** Task IDs along the cycle; the first and last entries are the same task. */
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(`Dependency cycle: ${cycle.join(' -> ')}`);
    this.cycle = cycle;
  }
}
