export type ValidationErrorCode =
  | 'INVALID_CONFIG'
  | 'DUPLICATE_TASK'
  | 'UNKNOWN_DEPENDENCY'
  | 'CYCLIC_DEPENDENCY';

export class ValidationError extends Error {
  readonly code: ValidationErrorCode;

  constructor(code: ValidationErrorCode, message: string) {
    super(message);
    this.name = 'ValidationError';
    this.code = code;
  }
}

export class InvalidConfigError extends ValidationError {
  readonly setting: string;

  constructor(setting: string, message: string) {
    super('INVALID_CONFIG', message);
    this.name = 'InvalidConfigError';
    this.setting = setting;
  }
}

export class DuplicateTaskError extends ValidationError {
  readonly taskId: string;

  constructor(taskId: string) {
    super('DUPLICATE_TASK', `Duplicate task ID: "${taskId}"`);
    this.name = 'DuplicateTaskError';
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends ValidationError {
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(
      'UNKNOWN_DEPENDENCY',
      `Task "${taskId}" depends on unknown task "${dependencyId}"`
    );
    this.name = 'UnknownDependencyError';
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class CyclicDependencyError extends ValidationError {
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(
      'CYCLIC_DEPENDENCY',
      `Dependency cycle detected: ${cycle.join(' -> ')}`
    );
    this.name = 'CyclicDependencyError';
    this.cycle = Object.freeze([...cycle]);
  }
}
