export class TaskGraphValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export type SchedulerSetting = 'taskId' | 'concurrency' | 'failureMode' | 'retryPolicy';

export class InvalidConfigurationError extends TaskGraphValidationError {
  readonly setting: SchedulerSetting;

  constructor(setting: SchedulerSetting, detail: string) {
    super(`Invalid ${setting}: ${detail}`);
    this.setting = setting;
  }
}

export class DuplicateTaskError extends TaskGraphValidationError {
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task ID "${taskId}"`);
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends TaskGraphValidationError {
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task "${taskId}" depends on unknown task "${dependencyId}"`);
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class DependencyCycleError extends TaskGraphValidationError {
  /** Each task depends on the next one; the first and last IDs are the same. */
  readonly cycleTaskIds: readonly string[];

  constructor(cycleTaskIds: readonly string[]) {
    super(`Dependency cycle: ${cycleTaskIds.join(' -> ')}`);
    this.cycleTaskIds = cycleTaskIds;
  }
}
