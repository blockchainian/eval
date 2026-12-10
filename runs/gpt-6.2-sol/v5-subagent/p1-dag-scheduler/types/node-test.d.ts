declare module 'node:test' {
  interface TestContext {
    test: typeof test;
  }

  type TestFunction = (context: TestContext) => void | Promise<void>;
  type SuiteFunction = () => void | Promise<void>;

  export function test(name: string, fn: TestFunction): Promise<void>;
  export const it: typeof test;
  export function describe(name: string, fn: SuiteFunction): Promise<void>;
  export default test;
}

declare module 'node:assert/strict' {
  type ErrorMatcher = RegExp | (new (...args: never[]) => Error)
    | ((error: unknown) => boolean) | object;

  export function ok(value: unknown, message?: string | Error): asserts value;
  export function equal(actual: unknown, expected: unknown, message?: string | Error): void;
  export const strictEqual: typeof equal;
  export const notEqual: typeof equal;
  export const notStrictEqual: typeof equal;
  export const deepEqual: typeof equal;
  export const deepStrictEqual: typeof equal;
  export const notDeepEqual: typeof equal;
  export const notDeepStrictEqual: typeof equal;
  export function fail(message?: string | Error): never;
  export function match(value: string, pattern: RegExp, message?: string | Error): void;
  export function throws(fn: () => unknown, expected?: ErrorMatcher, message?: string | Error): void;
  export function rejects(fn: Promise<unknown> | (() => Promise<unknown>), expected?: ErrorMatcher, message?: string | Error): Promise<void>;

  const assert: typeof ok & {
    ok: typeof ok;
    equal: typeof equal;
    strictEqual: typeof strictEqual;
    notEqual: typeof notEqual;
    notStrictEqual: typeof notStrictEqual;
    deepEqual: typeof deepEqual;
    deepStrictEqual: typeof deepStrictEqual;
    notDeepEqual: typeof notDeepEqual;
    notDeepStrictEqual: typeof notDeepStrictEqual;
    fail: typeof fail;
    match: typeof match;
    throws: typeof throws;
    rejects: typeof rejects;
  };

  export default assert;
}
