declare module 'node:test' {
  export function describe(name: string, fn: () => void): void;
  export function test(name: string, fn: () => void | Promise<void>): void;
}

declare module 'node:assert/strict' {
  type ErrorExpectation =
    | (new (...args: never[]) => Error)
    | RegExp
    | ((error: unknown) => boolean)
    | object;

  const assert: {
    equal(actual: unknown, expected: unknown, message?: string): void;
    deepEqual(actual: unknown, expected: unknown, message?: string): void;
    ok(value: unknown, message?: string): asserts value;
    throws(fn: () => unknown, expected?: ErrorExpectation, message?: string): void;
    rejects(
      fn: Promise<unknown> | (() => Promise<unknown>),
      expected?: ErrorExpectation,
      message?: string,
    ): Promise<void>;
  };
  export default assert;
}
