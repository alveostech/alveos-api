type AssertNotUndefinedFn = <T>(value: T, field?: string) => asserts value is NonNullable<T>
export const assertNotUndefined: AssertNotUndefinedFn = (value, field) => {
  if (value === undefined) {
    throw new Error(`${field || "value"} is undefined`)
  }
}
