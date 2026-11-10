import { failureOf, reviewSource } from "$domains/issues/sources"
import { UnreadableFileError } from "$utils/fileForModel"
import { ISSUE_SOURCE_FAILURE, ISSUE_SOURCE_STATUS } from "$types/issueSources"
import { LlmUnavailableError } from "$utils/llm"
import service from "$utils/service"
import type { QueueJob } from "./boss"

const issueSourcesService = service("issueSources")
const issuesService = service("issues")
const departmentsService = service("departments")

/**
 * Has the language model review a source still PROCESSING: TO_REVIEW with its review, or FAILED.
 * The model not answering is retried; on the last attempt, or for a file it can't read, it fails.
 */
export const reviewIssueSource = async({ sourceId }: { sourceId: number }, { last }: { last: boolean }) => {
  const source = await issueSourcesService.get(sourceId)
  if (source?.status !== ISSUE_SOURCE_STATUS.PROCESSING) {
    return
  }
  const issue = await issuesService.get(source.issueId)
  if (!issue) {
    return
  }

  try {
    const review = await reviewSource(source, issue.departmentId)
    if (review) {
      await issueSourcesService.update(sourceId, { status: ISSUE_SOURCE_STATUS.TO_REVIEW, review })
    }
  } catch (error) {
    if (error instanceof LlmUnavailableError && !last) {
      // pg-boss tries again later
      throw error
    }
    if (!(error instanceof UnreadableFileError) && !(error instanceof LlmUnavailableError)) {
      console.error(`Review of issue source ${sourceId} failed`, error)
    }
    const failure = error instanceof LlmUnavailableError ? ISSUE_SOURCE_FAILURE.UNAVAILABLE : failureOf(error)
    await issueSourcesService.update(sourceId, { status: ISSUE_SOURCE_STATUS.FAILED, failure })
  }
}

export const issueSourceReviewsQueue: QueueJob<{ sourceId: number }> = {
  name: "issue-source-reviews",
  retryLimit: 3,
  run: reviewIssueSource,
  organizationOf: async({ sourceId }) => {
    const source = await issueSourcesService.get(sourceId)
    const issue = source && await issuesService.get(source.issueId)
    return issue ? (await departmentsService.get(issue.departmentId))?.organizationId : undefined
  },
}
