export type ValidationErrorCode =
  | 'INVALID_CONFIGURATION'
  | 'DUPLICATE_TASK'
  | 'UNKNOWN_DEPENDENCY'
  | 'CYCLIC_DEPENDENCY';

export class SchedulerValidationError extends Error {
  readonly code: ValidationErrorCode;

  constructor(code: ValidationErrorCode, message: string) {
    super(message);
    this.name = 'SchedulerValidationError';
    this.code = code;
  }
}

export class InvalidConfigurationError extends SchedulerValidationError {
  readonly setting: string;
  readonly taskId?: string;

  constructor(setting: string, message: string, taskId?: string) {
    super('INVALID_CONFIGURATION', message);
    this.name = 'InvalidConfigurationError';
    this.setting = setting;

    if (taskId !== undefined) {
      this.taskId = taskId;
    }
  }
}

export class DuplicateTaskError extends SchedulerValidationError {
  readonly taskId: string;

  constructor(taskId: string) {
    super('DUPLICATE_TASK', `Duplicate task identifier: "${taskId}".`);
    this.name = 'DuplicateTaskError';
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends SchedulerValidationError {
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(
      'UNKNOWN_DEPENDENCY',
      `Task "${taskId}" depends on unknown task "${dependencyId}".`
    );
    this.name = 'UnknownDependencyError';
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class CyclicDependencyError extends SchedulerValidationError {
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(
      'CYCLIC_DEPENDENCY',
      `Dependency cycle detected: ${cycle.join(' -> ')}.`
    );
    this.name = 'CyclicDependencyError';
    this.cycle = Object.freeze([...cycle]);
  }
}
