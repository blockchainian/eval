export type ValidationErrorCode = "INVALID_CONFIG" | "DUPLICATE_ID" | "UNKNOWN_DEPENDENCY" | "CYCLE";

interface ValidationDetails {
  setting?: "id" | "concurrency" | "failureMode" | "retry" | "run" | "dependencies";
  taskId?: string;
  dependencyId?: string;
  cycle?: string[];
}

export class ValidationError extends Error {
  readonly code: ValidationErrorCode;
  readonly setting?: ValidationDetails["setting"];
  readonly taskId?: string;
  readonly dependencyId?: string;
  readonly cycle?: string[];

  constructor(code: ValidationErrorCode, message: string, details: ValidationDetails) {
    super(message);
    this.name = "ValidationError";
    this.code = code;
    Object.assign(this, details);
  }
}
