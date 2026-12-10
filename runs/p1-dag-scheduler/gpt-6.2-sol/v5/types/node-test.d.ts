declare module 'node:test' {
  export function describe(name: string, suite: () => void): void;
  export function it(name: string, test: () => void | Promise<void>): void;
  export function it(
    name: string,
    options: { timeout: number },
    test: () => void | Promise<void>,
  ): void;
}

declare module 'node:assert/strict' {
  type ExpectedError =
    | { new (...args: never[]): Error }
    | { readonly [key: string]: unknown }
    | ((error: unknown) => boolean);

  export function equal(actual: unknown, expected: unknown, message?: string): void;
  export function deepEqual(actual: unknown, expected: unknown, message?: string): void;
  export function ok(value: unknown, message?: string): asserts value;
  export function throws(fn: () => unknown, expected: ExpectedError): void;
  export function rejects(promise: Promise<unknown>, expected: ExpectedError): Promise<void>;
}
