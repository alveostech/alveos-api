/* eslint-disable @typescript-eslint/no-explicit-any */

export type BucketConfigEntry = {
  bucketName: string
  key: (...args: any[]) => string
  prefix?: string
}
