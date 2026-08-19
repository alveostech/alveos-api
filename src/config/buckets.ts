import type { BucketConfigEntry } from "$utils/S3/types"

const bucketConfigs = {
  // example:
  // avatar: {
  //   bucketName: env.AVATAR_BUCKET_NAME,
  //   key: (userId: number) => `${userId}.png`,
  //   prefix: "avatars",
  // },
} satisfies Record<string, BucketConfigEntry>

export default bucketConfigs
