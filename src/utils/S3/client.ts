import env from "$env"
import { S3Client } from "@aws-sdk/client-s3"

// Local MinIO authenticates with its root user; on AWS credentials come from the SDK's default chain (IAM role)
const localCredentials = env.S3_ENDPOINT && env.MINIO_ROOT_USER && env.MINIO_ROOT_PASSWORD
  ? { accessKeyId: env.MINIO_ROOT_USER, secretAccessKey: env.MINIO_ROOT_PASSWORD }
  : undefined

/** Shared client. With `S3_ENDPOINT` set (local MinIO) it switches to path-style URLs. */
const s3Client = new S3Client({
  region: env.S3_REGION,
  endpoint: env.S3_ENDPOINT,
  forcePathStyle: !!env.S3_ENDPOINT,
  credentials: localCredentials,
})

export default s3Client
