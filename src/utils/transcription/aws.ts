import { spawn } from "child_process"
import { randomUUID } from "crypto"
import { createWriteStream } from "fs"
import { mkdtemp, rm } from "fs/promises"
import { tmpdir } from "os"
import { join } from "path"
import type { Readable } from "stream"
import { pipeline } from "stream/promises"
import { S3Client } from "@aws-sdk/client-s3"
import {
  BadRequestException,
  DeleteTranscriptionJobCommand,
  GetTranscriptionJobCommand,
  type LanguageCode,
  StartTranscriptionJobCommand,
  TranscribeClient,
} from "@aws-sdk/client-transcribe"
import { Upload } from "@aws-sdk/lib-storage"
import ffmpegPath from "ffmpeg-static"
import { type Transcriber, type TranscriptionMedia, UnreadableMediaError, sourceBucket } from "."
import { type AwsTranscriptOutput, durationFromAwsOutput, linesFromAwsOutput } from "./awsOutput"
import env from "$env"
import { TRANSCRIPTION_PROVIDER } from "$types/transcriptions"
import S3BucketClient from "$utils/S3/S3Bucket"

// the app's languages; Transcribe picks the one spoken among these
const LANGUAGE_OPTIONS: LanguageCode[] = ["it-IT", "en-US", "en-GB", "de-DE", "ro-RO"]
const MAX_SPEAKERS = 4
// QuickTime isn't a format Transcribe reads: its audio track is extracted first
const EXTRACT_AUDIO_MIME_TYPES = ["video/quicktime"]

const mediaKey = (media: TranscriptionMedia) => `transcriptions/media/${media.id}`
const outputKey = (media: TranscriptionMedia) => `transcriptions/output/${media.id}.json`

/** Runs ffmpeg to write `input`'s audio to `output` (mono AAC, plenty for speech); a file with no audio can't be read. */
const extractAudio = (input: string, output: string) => new Promise<void>((resolve, reject) => {
  if (!ffmpegPath) {
    reject(new Error("ffmpeg-static has no binary for this platform"))
    return
  }
  const ffmpeg = spawn(ffmpegPath, ["-nostdin", "-y", "-i", input, "-vn", "-ac", "1", "-c:a", "aac", "-b:a", "64k", output])
  let stderr = ""
  ffmpeg.stderr.on("data", (chunk: Buffer) => {
    // its last lines say why it failed
    stderr = (stderr + chunk.toString()).slice(-2000)
  })
  ffmpeg.on("error", reject)
  ffmpeg.on("close", code => code === 0
    ? resolve()
    : reject(new UnreadableMediaError(`The recording's audio can't be extracted: ${stderr.trim().split("\n").pop() ?? `ffmpeg exited with ${code}`}`)))
})

/**
 * Amazon Transcribe, in AWS_REGION, with the SDK's default credentials (the IAM role; locally AWS_PROFILE).
 * It reads the recording straight from its bucket on AWS. A .mov's audio, or any file kept in the local MinIO
 * (which it can't reach), is first copied to the transcription bucket; that copy and the job's output there
 * are deleted with the job.
 */
const createAwsTranscriber = (): Transcriber => {
  const bucketName = env.TRANSCRIPTION_BUCKET_NAME
  if (!bucketName) {
    throw new Error("TRANSCRIPTION_BUCKET_NAME is required with TRANSCRIBER=aws")
  }
  const transcribe = new TranscribeClient({ region: env.AWS_REGION })
  // always AWS, unlike the app's buckets locally: not one of `bucketConfigs`, which are created in MinIO
  const s3Client = new S3Client({ region: env.AWS_REGION })
  const transcriptionBucket = new S3BucketClient({ bucketName, s3Client })

  /** Where Transcribe reads the recording: its own object on AWS, or a copy in the transcription bucket. */
  const mediaUri = async(media: TranscriptionMedia) => {
    const source = sourceBucket(media.source)
    const extract = EXTRACT_AUDIO_MIME_TYPES.includes(media.mimeType)
    if (!extract && !env.S3_ENDPOINT) {
      return `s3://${source.bucket.bucketName}/${media.s3Key}`
    }

    // streamed, never held in memory: videos can be 2 GB
    const object = await source.bucket.getObject(media.s3Key)
    const body = object.Body as Readable | undefined
    if (!body) {
      throw new UnreadableMediaError("The recording is empty")
    }
    if (extract) {
      const dir = await mkdtemp(join(tmpdir(), "alveos-transcription-"))
      try {
        const input = join(dir, "input")
        const audio = join(dir, "audio.m4a")
        await pipeline(body, createWriteStream(input))
        await extractAudio(input, audio)
        await transcriptionBucket.uploadLargeFile(mediaKey(media), { filePath: audio })
      } finally {
        await rm(dir, { recursive: true, force: true })
      }
    } else {
      await new Upload({ client: s3Client, params: { Bucket: bucketName, Key: mediaKey(media), Body: body } }).done()
    }
    return `s3://${bucketName}/${mediaKey(media)}`
  }

  return {
    provider: TRANSCRIPTION_PROVIDER.AWS_TRANSCRIBE,
    modelId: "amazon-transcribe",
    pollSeconds: 30,

    start: async media => {
      const jobId = `alveos-${media.id}-${randomUUID()}`
      try {
        await transcribe.send(new StartTranscriptionJobCommand({
          TranscriptionJobName: jobId,
          Media: { MediaFileUri: await mediaUri(media) },
          IdentifyLanguage: true,
          LanguageOptions: LANGUAGE_OPTIONS,
          Settings: { ShowSpeakerLabels: true, MaxSpeakerLabels: MAX_SPEAKERS },
          OutputBucketName: bucketName,
          OutputKey: outputKey(media),
        }))
      } catch (error) {
        // e.g. a format or a length it refuses
        throw error instanceof BadRequestException ? new UnreadableMediaError(error.message) : error
      }
      return jobId
    },

    check: async(media, jobId) => {
      const { TranscriptionJob: job } = await transcribe.send(new GetTranscriptionJobCommand({ TranscriptionJobName: jobId }))
      switch (job?.TranscriptionJobStatus) {
        case "COMPLETED": {
          const object = await transcriptionBucket.getObject(outputKey(media))
          const output = JSON.parse(await object.Body?.transformToString() ?? "{}") as AwsTranscriptOutput
          return {
            state: "done",
            result: {
              language: job.LanguageCode ?? null,
              durationSeconds: durationFromAwsOutput(output) || media.durationSeconds,
              lines: linesFromAwsOutput(output),
            },
          }
        }
        case "FAILED":
          return { state: "failed", reason: job.FailureReason ?? "Transcription failed" }
        default:
          return { state: "pending" }
      }
    },

    cleanup: async(media, jobId) => {
      const steps = [
        transcribe.send(new DeleteTranscriptionJobCommand({ TranscriptionJobName: jobId })),
        transcriptionBucket.deleteObject(mediaKey(media)),
        transcriptionBucket.deleteObject(outputKey(media)),
      ]
      for (const result of await Promise.allSettled(steps)) {
        if (result.status === "rejected") {
          console.error(`Cleaning up transcription ${media.id} failed`, result.reason)
        }
      }
    },
  }
}

let instance: Transcriber | undefined

/** The Amazon Transcribe provider, made on first use (only TRANSCRIBER=aws needs its bucket and credentials). */
export const awsTranscriber = () => instance ??= createAwsTranscriber()
