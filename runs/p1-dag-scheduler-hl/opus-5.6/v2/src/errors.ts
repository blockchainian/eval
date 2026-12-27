/** Base class of every error raised for an invalid scheduler or task graph. */
export class TaskValidationError extends Error {
  override name = 'TaskValidationError';
}

export class InvalidConfigurationError extends TaskValidationError {
  override name = 'InvalidConfigurationError';
  /** Path of the invalid setting, such as `concurrencyLimit` or `retryPolicy.delayMs`. */
  readonly settingName: string;
  /** Task owning the setting; undefined for scheduler-level settings. */
  readonly taskId: string | undefined;

  constructor(settingName: string, requirement: string, taskId?: string) {
    const settingOwner = taskId === undefined ? '' : ` of task ${JSON.stringify(taskId)}`;
    super(`Invalid ${settingName}${settingOwner}: ${requirement}`);
    this.settingName = settingName;
    this.taskId = taskId;
  }
}

export class DuplicateTaskError extends TaskValidationError {
  override name = 'DuplicateTaskError';
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task ID: ${JSON.stringify(taskId)}`);
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends TaskValidationError {
  override name = 'UnknownDependencyError';
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task ${JSON.stringify(taskId)} has an unknown dependency: ${JSON.stringify(dependencyId)}`);
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class DependencyCycleError extends TaskValidationError {
  override name = 'DependencyCycleError';
  /** Each task depends on the next one; the first and last IDs are the same. */
  readonly cycleTaskIds: readonly string[];

  constructor(cycleTaskIds: readonly string[]) {
    super(`Dependency cycle: ${cycleTaskIds.map((taskId) => JSON.stringify(taskId)).join(' -> ')}`);
    this.cycleTaskIds = cycleTaskIds;
  }
}
