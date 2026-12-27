export class InvalidConfigurationError extends Error {
  readonly setting: string;

  constructor(setting: string, taskId?: string) {
    const location = taskId === undefined ? '' : ` for task "${taskId}"`;
    super(`Invalid ${setting}${location}`);
    this.name = 'InvalidConfigurationError';
    this.setting = setting;
  }
}

export class DuplicateTaskError extends Error {
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task ID "${taskId}"`);
    this.name = 'DuplicateTaskError';
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends Error {
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task "${taskId}" has unknown dependency "${dependencyId}"`);
    this.name = 'UnknownDependencyError';
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class DependencyCycleError extends Error {
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(`Dependency cycle: ${cycle.join(' -> ')}`);
    this.name = 'DependencyCycleError';
    this.cycle = cycle;
  }
}
