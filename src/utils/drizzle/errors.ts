// Postgres' SQLSTATE for a violated unique constraint or index
const UNIQUE_VIOLATION = "23505"

/** Whether a failed query broke a unique constraint. Drizzle wraps the driver's error in `cause`. */
export const isUniqueViolation = (error: unknown): boolean => {
  const codeOf = (value: unknown) =>
    typeof value === "object" && value !== null && "code" in value ? value.code : undefined
  const cause = typeof error === "object" && error !== null && "cause" in error ? error.cause : undefined
  return codeOf(error) === UNIQUE_VIOLATION || codeOf(cause) === UNIQUE_VIOLATION
}
