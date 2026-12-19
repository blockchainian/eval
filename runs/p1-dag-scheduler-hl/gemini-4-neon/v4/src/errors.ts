import type { ValidationErrorCode } from './types.ts';

export class SchedulerValidationError extends Error {
  readonly code: ValidationErrorCode;

  constructor(code: ValidationErrorCode, message: string) {
    super(message);
    this.name = new.target.name;
    this.code = code;
  }
}

export class InvalidConfigError extends SchedulerValidationError {
  readonly setting: string;
  readonly taskId?: string;

  constructor(setting: string, message: string, taskId?: string) {
    super('INVALID_CONFIG', message);
    this.setting = setting;
    if (taskId !== undefined) {
      this.taskId = taskId;
    }
  }
}

export class DuplicateTaskError extends SchedulerValidationError {
  readonly taskId: string;

  constructor(taskId: string) {
    super('DUPLICATE_TASK', `Duplicate task ID: "${taskId}"`);
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends SchedulerValidationError {
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(
      'UNKNOWN_DEPENDENCY',
      `Task "${taskId}" depends on unknown task "${dependencyId}"`
    );
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class CyclicDependencyError extends SchedulerValidationError {
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(
      'CYCLIC_DEPENDENCY',
      `Dependency cycle detected: ${cycle.join(' -> ')}`
    );
    this.cycle = Object.freeze([...cycle]);
  }
}
