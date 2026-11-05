import env from "$env"
import type { BucketConfigEntry } from "$utils/S3/types"

const bucketConfigs = {
  knowledgeDocuments: {
    bucketName: env.KNOWLEDGE_BUCKET_NAME,
    // fileId is a fresh UUID per upload; the resolved key is stored in KnowledgeItems.s3Key
    key: (organizationId: number, fileId: string) => `${organizationId}/${fileId}`,
    prefix: "documents",
  },
  issueAttachments: {
    bucketName: env.ISSUE_ATTACHMENTS_BUCKET_NAME,
    // fileId is a fresh UUID per upload; the resolved key is stored in IssueAttachments.s3Key
    key: (issueId: number, fileId: string) => `${issueId}/${fileId}`,
    prefix: "attachments",
  },
  assistantFiles: {
    bucketName: env.ASSISTANT_FILES_BUCKET_NAME,
    // fileId is a fresh UUID per upload; the resolved key is stored in AssistantFiles.s3Key
    key: (organizationId: number, uploaderId: number, fileId: string) => `${organizationId}/${uploaderId}/${fileId}`,
    prefix: "files",
  },
} satisfies Record<string, BucketConfigEntry>

export default bucketConfigs
