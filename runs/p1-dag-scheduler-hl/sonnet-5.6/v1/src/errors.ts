export type InvalidSetting = 'taskId' | 'concurrency' | 'failureMode' | 'retry.maxRetries' | 'retry.delayMs';

export class ConfigurationError extends Error {
  readonly setting: InvalidSetting;

  constructor(setting: InvalidSetting, detail: string) {
    super(`Invalid ${setting}: ${detail}`);
    this.name = 'ConfigurationError';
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
    super(`Task "${taskId}" depends on unknown task "${dependencyId}"`);
    this.name = 'UnknownDependencyError';
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class CycleError extends Error {
  readonly cycle: string[];

  constructor(cycle: string[]) {
    super(`Dependency cycle: ${cycle.join(' -> ')}`);
    this.name = 'CycleError';
    this.cycle = cycle;
  }
}
