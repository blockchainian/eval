declare module 'node:test' {
  export default function test(name: string, run: () => void | Promise<void>): void;
}

declare module 'node:assert/strict' {
  interface StrictAssert {
    equal(actual: unknown, expected: unknown): void;
    deepEqual(actual: unknown, expected: unknown): void;
    ok(value: unknown): asserts value;
    throws(run: () => unknown, expected: (error: unknown) => boolean): void;
    rejects(promise: Promise<unknown>, expected: (error: unknown) => boolean): Promise<void>;
  }

  const assert: StrictAssert;
  export default assert;
}
