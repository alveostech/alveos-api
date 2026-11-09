import { assertNotUndefined } from "$utils/common"
import {
  CopyObjectCommand,
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3"
import { Upload } from "@aws-sdk/lib-storage"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { createReadStream, existsSync } from "fs"

type PresignOptions = Parameters<typeof getSignedUrl>[2]

export default class S3BucketClient {
  bucketName: string
  s3Client: S3Client

  constructor(options: {
    bucketName: string
    s3Client?: S3Client
  }) {
    this.bucketName = options.bucketName
    this.s3Client = options.s3Client || new S3Client()
  }

  getObject = async(key: string, options?: {
    command?: Partial<GetObjectCommand["input"]>
  }) => {
    const { command: commandOptions = {} } = options || {}

    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      ...commandOptions,
    })

    return this.s3Client.send(command)
  }

  tryBucketCreation = async() => {
    try {
      const command = new CreateBucketCommand({
        Bucket: this.bucketName,
      })

      await this.s3Client.send(command)
      return true
    } catch {
      return false
    }
  }

  checkBucketExists = async() => {
    try {
      const command = new HeadBucketCommand({
        Bucket: this.bucketName,
      })

      await this.s3Client.send(command)
      return true
    } catch {
      return false
    }
  }

  // Size in Bytes
  headObject = async(key: string): Promise<
        | {
          exists: true
          size: number
        }
        | {
          exists: false
          size: null
        }
  > => {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      })

      const response = await this.s3Client.send(command)

      assertNotUndefined(response.ContentLength, "response.contentLength")

      return {
        exists: true,
        size: response.ContentLength ?? 0,
      }
    } catch {
      return {
        exists: false,
        size: null,
      }
    }
  }

  checkObjectExists = async(key: string) => {
    const { exists } = await this.headObject(key)
    return exists
  }

  getObjectSignedUrl = async(key: string, options?: {
    command?: Partial<GetObjectCommand["input"]>
    presign?: PresignOptions
  }) => {
    const { command: commandOptions = {}, presign } = options || {}

    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      ...commandOptions,
    })

    return {
      url: await getSignedUrl(this.s3Client, command, presign),
      key,
    }
  }

  putObjectSignedUrl = async(key: string, options?: {
    command?: Partial<PutObjectCommand["input"]>
    presign?: PresignOptions
  }) => {
    const { command: commandOptions = {}, presign } = options || {}

    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      ...commandOptions,
    })

    return {
      url: await getSignedUrl(this.s3Client, command, presign),
      key,
    }
  }

  put = async(key: string, options?: {
    command?: Partial<PutObjectCommand["input"]>
  }) => {
    const { command: commandOptions = {} } = options || {}

    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      ...commandOptions,
    })

    return this.s3Client.send(command)
  }

  /** Copies an object of another bucket (same S3) to `key` here, server side: nothing goes through the API. */
  copyFrom = async(source: S3BucketClient, sourceKey: string, key: string) => {
    const command = new CopyObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      CopySource: `${source.bucketName}/${encodeURIComponent(sourceKey)}`,
    })

    return this.s3Client.send(command)
  }

  deleteObject = async(key: string) => {
    const command = new DeleteObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    })

    return this.s3Client.send(command)
  }

  uploadLargeFile = async(key: string, options: {
    filePath: string
  }) => {
    const { filePath } = options
    const fileExists = existsSync(filePath)

    if (!fileExists) {
      throw new Error(`File does not exist: ${filePath}`)
    }

    const fileStream = createReadStream(filePath)

    const parallelUpload = new Upload({
      client: this.s3Client,
      params: {
        Bucket: this.bucketName,
        Key: key,
        Body: fileStream,
      },
      queueSize: 1,
      partSize: 5 * 1024 * 1024, // 5MB (minimum)
    })

    return parallelUpload.done()
  }
}
