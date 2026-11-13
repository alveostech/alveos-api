import { pgEnum } from "drizzle-orm/pg-core"
import { ISSUE_ORIGIN } from "$types/issues"

// in its own file: the tables using it (IssueEvents, IssueMessages) import each other through IssueSources
export const issueOriginEnum = pgEnum("ISSUE_ORIGIN", [
  ISSUE_ORIGIN.UI,
  ISSUE_ORIGIN.ALVY,
  ISSUE_ORIGIN.MCP,
  ISSUE_ORIGIN.PUBLIC_PAGE,
  ISSUE_ORIGIN.EMAIL,
])
