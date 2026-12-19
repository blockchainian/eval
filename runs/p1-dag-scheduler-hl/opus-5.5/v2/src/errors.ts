export type ConfigurationSetting = 'id' | 'concurrency' | 'failureMode' | 'retry';

/** Base class for every error raised while validating a task graph or its configuration. */
export class ValidationError extends Error {
  override name = 'ValidationError';
}

/** An invalid setting: task ID, concurrency, failure mode or retry policy. */
export class ConfigurationError extends ValidationError {
  override name = 'ConfigurationError';
  readonly setting: ConfigurationSetting;
  /** The offending task, for task-level settings (`id`, `retry`) when it has a usable ID. */
  readonly taskId: string | undefined;

  constructor(setting: ConfigurationSetting, detail: string, taskId?: string) {
    super(`Invalid ${setting}: ${detail}`);
    this.setting = setting;
    this.taskId = taskId;
  }
}

export class DuplicateTaskError extends ValidationError {
  override name = 'DuplicateTaskError';
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task ID "${taskId}"`);
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends ValidationError {
  override name = 'UnknownDependencyError';
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task "${taskId}" depends on unknown task "${dependencyId}"`);
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class CycleError extends ValidationError {
  override name = 'CycleError';
  /** Task IDs forming the cycle along dependency edges; starts and ends with the same ID. */
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(`Dependency cycle: ${cycle.join(' -> ')}`);
    this.cycle = cycle;
  }
}
