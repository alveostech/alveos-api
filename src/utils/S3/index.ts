import bucketConfigs from "$config/buckets"
import type { S3Client } from "@aws-sdk/client-s3"
import { join } from "path"
import S3BucketClient from "./S3Bucket"
import defaultS3Client from "./client"
import type { BucketConfigEntry } from "./types"

type BucketConfigs = typeof bucketConfigs
type BucketSlug = keyof BucketConfigs

type KeyArgs<N extends BucketSlug> = Parameters<BucketConfigs[N]["key"]>

function S3<N extends BucketSlug>(
  slug: N,
  s3Client?: S3Client,
) {
  const config = bucketConfigs[slug] as BucketConfigEntry
  const bucket = new S3BucketClient({
    bucketName: config.bucketName,
    s3Client: s3Client ?? defaultS3Client,
  })

  const resolveKey = (...args: KeyArgs<N>) => {
    const partial = config.key(...args)
    return config.prefix
      ? join(config.prefix, partial).replace(/\\/g, "/")
      : partial
  }

  return {
    bucket,

    /** The object key the arguments resolve to, prefix included: what's stored to find the object again. */
    key: resolveKey,

    getObject: async(...args: [...KeyArgs<N>, Parameters<typeof bucket.getObject>[1]?]) => {
      const options = args.length > config.key.length ? args.pop() as Parameters<typeof bucket.getObject>[1] : undefined
      return bucket.getObject(resolveKey(...args as unknown as KeyArgs<N>), options)
    },

    headObject: async(...args: KeyArgs<N>) => {
      return bucket.headObject(resolveKey(...args))
    },

    checkObjectExists: async(...args: KeyArgs<N>) => {
      return bucket.checkObjectExists(resolveKey(...args))
    },

    getObjectSignedUrl: async(...args: [...KeyArgs<N>, Parameters<typeof bucket.getObjectSignedUrl>[1]?]) => {
      const options = args.length > config.key.length ? args.pop() as Parameters<typeof bucket.getObjectSignedUrl>[1] : undefined
      return bucket.getObjectSignedUrl(resolveKey(...args as unknown as KeyArgs<N>), options)
    },

    putObjectSignedUrl: async(...args: [...KeyArgs<N>, Parameters<typeof bucket.putObjectSignedUrl>[1]?]) => {
      const options = args.length > config.key.length ? args.pop() as Parameters<typeof bucket.putObjectSignedUrl>[1] : undefined
      return bucket.putObjectSignedUrl(resolveKey(...args as unknown as KeyArgs<N>), options)
    },

    put: async(...args: [...KeyArgs<N>, Parameters<typeof bucket.put>[1]?]) => {
      const options = args.length > config.key.length ? args.pop() as Parameters<typeof bucket.put>[1] : undefined
      return bucket.put(resolveKey(...args as unknown as KeyArgs<N>), options)
    },

    deleteObject: async(...args: KeyArgs<N>) => {
      return bucket.deleteObject(resolveKey(...args))
    },

    uploadLargeFile: async(...args: [...KeyArgs<N>, Parameters<typeof bucket.uploadLargeFile>[1]]) => {
      const options = args.pop() as Parameters<typeof bucket.uploadLargeFile>[1]
      return bucket.uploadLargeFile(resolveKey(...args as unknown as KeyArgs<N>), options)
    },

    tryBucketCreation: () => bucket.tryBucketCreation(),
    checkBucketExists: () => bucket.checkBucketExists(),
  }
}

export type { BucketConfigEntry } from "./types"
export { bucketConfigs, S3, S3BucketClient }
export default S3
