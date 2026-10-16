import { z } from "zod"

// Input fields shared by several tools. The descriptions are what the model reads to fill them.

export const organizationIdInput = z.number().int().describe("The organization's id (see `whoami` for the user's organizations)")

export const departmentIdInput = z.number().int().describe("The department's id")

export const userIdInput = z.number().int().describe("The user's id")

/** `page`/`nItems` of a paginated listing; `nItems` is capped to keep results readable. */
export const paginationInput = {
  // past the last page, the listing returns the last one (as the frontend's tables expect)
  page: z.number().int().min(1).optional()
    .describe("1-based page number (default 1). A page past the last one returns the last page: check `pagination.page` and `pagination.totalPages`"),
  nItems: z.number().int().min(1).max(100).optional().describe("Items per page, at most 100"),
}

/** The sorters of a paginated listing, as `field` (ascending) or `-field` (descending). */
export const sorterInput = <Sorter extends string>(sorters: Sorter[]) =>
  z.enum(sorters as [Sorter, ...Sorter[]]).optional().describe("Sort order: `field` ascending, `-field` descending")
